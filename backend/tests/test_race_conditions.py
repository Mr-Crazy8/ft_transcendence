"""Race conditions: each test makes the competing change at the exact moment it used to win."""
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

os.environ.setdefault("DB", "sqlite:///:memory:")
os.environ.setdefault("EMAIL_USER", "test@example.com")
os.environ.setdefault("EMAIL_PASSWORD", "test-password")
os.environ.setdefault("SESSION_SECRET", "test-secret-key-for-unit-tests")
os.environ.setdefault("GOOGLE_CLIENT_ID", "test-google-client-id")
os.environ.setdefault("GOOGLE_CLIENT_SECRET", "test-google-client-secret")

APP_DIR = Path(__file__).resolve().parents[1] / "app"
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

from fastapi import HTTPException  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine, delete, event, func, select  # noqa: E402
from sqlalchemy.exc import IntegrityError  # noqa: E402
from sqlalchemy.orm import Session, sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

import main  # noqa: E402
from databases import Base, get_db  # noqa: E402
from modules.auth import router as auth_module  # noqa: E402
from modules.auth.functions import hash_pass  # noqa: E402
from modules.auth.models import User, UserSession  # noqa: E402
from modules.auth.session import REFRESH_TTL, revoke_all_sessions  # noqa: E402
from modules.auth.tokens import ac_token  # noqa: E402
from modules.chat.service import ConversationService, MessageService  # noqa: E402
from modules.interview import service as interview_service  # noqa: E402
from modules.interview.failure_service import record_failure  # noqa: E402
from modules.interview.models import InterviewSession, Question  # noqa: E402
from modules.posts.model import Comment, Post  # noqa: E402
from rate_limit import limiter  # noqa: E402
from socket_manager import sio  # noqa: E402
from time_utils import utc_now  # noqa: E402

PASSWORD = "old-password-1"


class RaceTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )

        @event.listens_for(self.engine, "connect")
        def _foreign_keys(connection, _record):
            connection.execute("PRAGMA foreign_keys=ON")

        # SQLite cannot build the trigram and least()/greatest() indexes.
        removed = []
        for table in Base.metadata.tables.values():
            for index in list(table.indexes):
                if index.dialect_options["postgresql"]["using"] or index.name == "uq_friendships_user_pair":
                    table.indexes.remove(index)
                    removed.append((table, index))
        try:
            Base.metadata.create_all(self.engine)
        finally:
            for table, index in removed:
                table.indexes.add(index)

        self.SessionLocal = sessionmaker(bind=self.engine)
        self.db = self.SessionLocal()
        self.alice = self._user("alice", interview_status="passed")
        self.bob = self._user("bob", interview_status="passed")
        self.newbie = self._user("newbie", interview_status="unverified")

        def override_get_db():
            db = self.SessionLocal()
            try:
                yield db
            finally:
                db.close()

        limiter.reset()
        main.app.dependency_overrides[get_db] = override_get_db
        self.client = TestClient(main.app, raise_server_exceptions=False)
        patch.object(sio, "emit", new_callable=AsyncMock).start()

    def tearDown(self):
        patch.stopall()
        main.app.dependency_overrides.pop(get_db, None)
        self.db.close()
        self.engine.dispose()

    def _user(self, name, **fields):
        user = User(username=name, email=f"{name}@example.com", password=hash_pass(PASSWORD), **fields)
        self.db.add(user)
        self.db.commit()
        return user.id

    def _run(self, change):
        with self.SessionLocal() as db:
            result = change(db)
            db.commit()
            return result

    def _auth(self, user_id):
        def create(db):
            user = db.get(User, user_id)
            session = UserSession(user_id=user_id, expires_at=utc_now() + REFRESH_TTL)
            db.add(session)
            db.flush()
            return ac_token(user.id, user.token, cr=True, sid=session.id)
        return {"Authorization": f"Bearer {self._run(create)}"}

    def _login_while(self, change):
        """Log in with the old password; `change` commits right after the password check."""
        real = auth_module.check_pass

        def check(password, hashed):
            ok = real(password, hashed)
            self._run(change)
            return ok

        with patch.object(auth_module, "check_pass", check):
            return self.client.post("/auth/login", json={"email": "alice@example.com", "password": PASSWORD})

    def _sessions(self, user_id):
        return self._run(lambda db: db.scalar(
            select(func.count()).select_from(UserSession).where(UserSession.user_id == user_id)
        ))

    # --- sessions ---------------------------------------------------------------

    def test_login_does_not_survive_a_password_reset(self):
        def reset(db):
            user = db.get(User, self.alice)
            user.password = hash_pass("brand-new-password-2")
            user.token += 1
            revoke_all_sessions(db, user.id)

        response = self._login_while(reset)
        self.assertEqual(response.status_code, 401, response.text)
        self.assertEqual(self._sessions(self.alice), 0)

    def test_login_asks_for_2fa_turned_on_meanwhile(self):
        # Even without a token bump, the 2FA flag is read again under the lock.
        def enable(db):
            db.get(User, self.alice).totp_enabled = True

        response = self._login_while(enable)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertTrue(response.json().get("requires_2fa"))
        self.assertEqual(self._sessions(self.alice), 0)

    def test_normal_login_works(self):
        response = self.client.post("/auth/login", json={"email": "alice@example.com", "password": PASSWORD})
        self.assertEqual(response.status_code, 200, response.text)
        headers = {"Authorization": f"Bearer {response.json()['access_token']}"}
        self.assertEqual(self.client.get("/auth/me", headers=headers).status_code, 200)

    def test_change_password_stops_if_the_account_changed_meanwhile(self):
        headers = self._auth(self.alice)
        real = auth_module.check_pass

        def check(password, hashed):
            ok = real(password, hashed)
            self._run(lambda db: setattr(db.get(User, self.alice), "token", 99))
            return ok

        with patch.object(auth_module, "check_pass", check):
            response = self.client.post(
                "/auth/change-password",
                headers=headers,
                json={"c_password": PASSWORD, "n_password": "Another#Password3"},
            )
        self.assertEqual(response.status_code, 401, response.text)

    # --- interview --------------------------------------------------------------

    def _start(self):
        with self.SessionLocal() as db:
            user = db.get(User, self.newbie)
            return interview_service.save_session_questions(db, user, "engineering", ["q1", "q2", "q3"]).id

    def _question_ids(self, session_id):
        return self._run(lambda db: db.scalars(
            select(Question.id).where(Question.session_id == session_id).order_by(Question.order)
        ).all())

    def test_database_allows_one_open_interview(self):
        self._start()
        with self.assertRaises(IntegrityError):
            self._run(lambda db: db.add(InterviewSession(user_id=self.newbie, field="product")))

    def test_start_is_refused_if_a_failure_was_just_recorded(self):
        with self.SessionLocal() as db:
            user = db.get(User, self.newbie)
            self._run(lambda other: record_failure(other, self.newbie))
            with self.assertRaises(HTTPException) as ctx:
                interview_service.save_session_questions(db, user, "engineering", ["q1"])
        self.assertEqual(ctx.exception.status_code, 429)

    def test_open_interview_cannot_be_answered_during_a_cooldown(self):
        session_id = self._start()
        question_id = self._question_ids(session_id)[0]
        self._run(lambda db: record_failure(db, self.newbie))
        with self.SessionLocal() as db, self.assertRaises(HTTPException) as ctx:
            interview_service.submit_answer(db, self.newbie, session_id, question_id, "answer")
        self.assertEqual(ctx.exception.status_code, 429)

    def test_pass_does_not_clear_a_failure_recorded_during_grading(self):
        session_id = self._start()

        def grade(_field, _pairs):
            self._run(lambda db: record_failure(db, self.newbie))
            return True

        with patch.object(interview_service, "evaluate_answers", grade):
            for number, question_id in enumerate(self._question_ids(session_id), start=1):
                with self.SessionLocal() as db:
                    if number < 3:
                        interview_service.submit_answer(db, self.newbie, session_id, question_id, "answer")
                        continue
                    with self.assertRaises(HTTPException) as ctx:
                        interview_service.submit_answer(db, self.newbie, session_id, question_id, "answer")
        self.assertEqual(ctx.exception.status_code, 429)
        self.assertEqual(self._run(lambda db: db.get(User, self.newbie).interview_status), "failed")

    # --- chat -------------------------------------------------------------------

    def test_message_saved_after_the_history_was_read_stays_unread(self):
        conversation_id = self._run(lambda db: ConversationService.create(db, self.alice, self.bob).id)
        self._run(lambda db: MessageService.create(db, conversation_id, self.bob, "first").id)
        real = MessageService.get_history

        def history(*args):
            rows = real(*args)
            self._run(lambda db: MessageService.create(db, conversation_id, self.bob, "late").id)
            return rows

        headers = self._auth(self.alice)
        with patch.object(MessageService, "get_history", staticmethod(history)):
            response = self.client.get(f"/chat/conversations/{conversation_id}/messages", headers=headers)
        self.assertEqual([m["content"] for m in response.json()], ["first"])
        self.assertEqual(self._run(lambda db: MessageService.total_unread(db, self.alice)), 1)

    # --- posts ------------------------------------------------------------------

    def _delete_after_load(self, model, row_id):
        """The row is deleted by someone else right after the endpoint loaded it."""
        real = Session.get
        done = []

        def get(session, entity, ident, *args, **kwargs):
            row = real(session, entity, ident, *args, **kwargs)
            if entity is model and ident == row_id and not done:
                done.append(True)
                self._run(lambda db: db.execute(delete(model).where(model.id == row_id)))
            return row

        return patch.object(Session, "get", get)

    def _post(self):
        def create(db):
            post = Post(content="A post that is long enough", author_id=self.alice)
            db.add(post)
            db.flush()
            return post.id
        return self._run(create)

    def test_editing_a_post_deleted_meanwhile_is_404(self):
        post_id, headers = self._post(), self._auth(self.alice)
        with self._delete_after_load(Post, post_id):
            response = self.client.patch(
                f"/posts/{post_id}", headers=headers, json={"content": "Some edited content here"}
            )
        self.assertEqual(response.status_code, 404, response.text)

    def test_commenting_on_a_post_deleted_meanwhile_is_404(self):
        post_id, headers = self._post(), self._auth(self.alice)
        with self._delete_after_load(Post, post_id):
            response = self.client.post(f"/posts/{post_id}/comments", headers=headers, json={"content": "hello"})
        self.assertEqual(response.status_code, 404, response.text)

    def test_editing_a_comment_deleted_meanwhile_is_404(self):
        post_id, headers = self._post(), self._auth(self.alice)
        created = self.client.post(f"/posts/{post_id}/comments", headers=headers, json={"content": "hello"})
        self.assertEqual(created.status_code, 201, created.text)
        comment_id = created.json()["id"]
        with self._delete_after_load(Comment, comment_id):
            response = self.client.patch(
                f"/posts/{post_id}/comments/{comment_id}", headers=headers, json={"content": "edited"}
            )
        self.assertEqual(response.status_code, 404, response.text)


if __name__ == "__main__":
    unittest.main()
