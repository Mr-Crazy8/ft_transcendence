"""Post and comment notifications for everyone involved, without duplicates, and the
password-reset notification.

Subject: "notification system for all creation, update and deletion actions".
Rules checked here:
- post create/edit/delete: the author's friends + the author ("You ..."), via REST.
- comment/reply create/edit/delete: the person replied to, the post's owner, the author.
- nobody gets two notifications for one action, and nobody gets "<self> did X to you".
"""
import os
import sys
import unittest
from datetime import datetime, timedelta, timezone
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

from fastapi import Depends, FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from slowapi import _rate_limit_exceeded_handler  # noqa: E402
from slowapi.errors import RateLimitExceeded  # noqa: E402
from sqlalchemy import create_engine, event  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from databases import Base, get_db  # noqa: E402
from modules.auth import router as auth_module  # noqa: E402
from modules.auth.functions import hash_pass  # noqa: E402
from modules.auth.models import ResetPassword, UserSession, user as User  # noqa: E402
from modules.auth.session import get_current_user, require_not_failed  # noqa: E402
from modules.chat.models import (  # noqa: E402
    Conversation, ConversationParticipant, Message, MessageRead, Notification,
)
from modules.chat.router import router as chat_router  # noqa: E402
from modules.friends.models import Friendships  # noqa: E402
from modules.interview.models import InterviewSession  # noqa: E402
from modules.posts.model import Comment, CommentLike, Post, PostLike  # noqa: E402
from modules.posts.router import router as posts_router  # noqa: E402
from modules.public_api.models import ApiKey  # noqa: E402
from modules.public_api.router import keys_router  # noqa: E402
from rate_limit import limiter  # noqa: E402


def _create_sqlite_schema(engine):
    @event.listens_for(engine, "connect")
    def _sqlite_least_greatest(dbapi_connection, _record):
        dbapi_connection.create_function("least", 2, min, deterministic=True)
        dbapi_connection.create_function("greatest", 2, max, deterministic=True)

    tables = [
        User.__table__, ResetPassword.__table__, UserSession.__table__, Post.__table__, PostLike.__table__, Comment.__table__, CommentLike.__table__,
        Friendships.__table__, Notification.__table__, InterviewSession.__table__, ApiKey.__table__,
        Conversation.__table__, ConversationParticipant.__table__, Message.__table__, MessageRead.__table__,
    ]
    pg_indexes = []
    for table in tables:
        for idx in list(table.indexes):
            if idx.dialect_options.get("postgresql"):
                pg_indexes.append((table, idx))
                table.indexes.remove(idx)
    try:
        Base.metadata.create_all(engine, tables=tables)
    finally:
        for table, idx in pg_indexes:
            table.indexes.add(idx)


class PostAndCommentNotificationTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        _create_sqlite_schema(self.engine)
        self.SessionLocal = sessionmaker(bind=self.engine, autoflush=False)
        self.db = self.SessionLocal()

        self.alice = User(username="alice", email="alice@example.com", password="x")
        self.bob = User(username="bob", email="bob@example.com", password="x")
        self.carol = User(username="carol", email="carol@example.com", password="x")
        self.db.add_all([self.alice, self.bob, self.carol])
        self.db.commit()
        for u in (self.alice, self.bob, self.carol):
            self.db.refresh(u)
        # Alice and Bob are friends; Carol is a stranger.
        self.db.add(Friendships(requester_id=self.alice.id, receiver_id=self.bob.id, status="accepted"))
        self.db.commit()

        self.actor = self.alice
        app = FastAPI()
        limiter.reset()
        app.state.limiter = limiter
        app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
        app.include_router(auth_module.router)
        app.include_router(posts_router)

        def override_get_db():
            db = self.SessionLocal()
            try:
                yield db
            finally:
                db.close()

        def current(db=Depends(get_db)):
            return db.get(User, self.actor.id)

        app.dependency_overrides[get_db] = override_get_db
        app.dependency_overrides[get_current_user] = current
        app.dependency_overrides[require_not_failed] = current
        self.client = TestClient(app)

        self.emit_patch = patch("modules.chat.service.sio.emit", new_callable=AsyncMock)
        self.emit = self.emit_patch.start()

    def tearDown(self):
        self.emit_patch.stop()
        self.db.close()
        self.engine.dispose()

    def _notifications_for(self, recipient: User) -> list[str]:
        self.db.expire_all()
        return [n.content for n in self.db.query(Notification).filter_by(user_id=recipient.id).order_by(Notification.id)]

    def _post_by(self, author: User) -> int:
        self.actor = author
        res = self.client.post("/posts", json={"content": f"{author.username}'s first post"})
        self.assertEqual(res.status_code, 201, res.text)
        return res.json()["id"]

    def _comment(self, actor: User, post_id: int, parent_id: int | None = None) -> int:
        self.actor = actor
        body = {"content": f"comment by {actor.username}"}
        if parent_id is not None:
            body["parent_id"] = parent_id
        res = self.client.post(f"/posts/{post_id}/comments", json=body)
        self.assertEqual(res.status_code, 201, res.text)
        return res.json()["id"]

    def _clear(self):
        self.db.query(Notification).delete()
        self.db.commit()
        self.emit.reset_mock()

    # --- posts --------------------------------------------------------------

    def test_post_create_edit_delete_notify_friends_and_author(self):
        post_id = self._post_by(self.alice)
        self.assertEqual(self.client.patch(f"/posts/{post_id}", json={"content": "alice's first post"}).status_code, 200)  # no change
        self.assertEqual(self.client.patch(f"/posts/{post_id}", json={"content": "a longer new text for the post"}).status_code, 200)
        self.assertEqual(self.client.delete(f"/posts/{post_id}").status_code, 204)

        self.assertEqual(
            self._notifications_for(self.bob),
            ["alice created a new post", "alice updated a post", "alice deleted a post"],
        )
        # The author gets "You ..." once per action, never the friend text.
        self.assertEqual(
            self._notifications_for(self.alice),
            ["You published a post", "You edited your post", "You deleted your post"],
        )
        self.assertEqual(self._notifications_for(self.carol), [])

    # --- comments -----------------------------------------------------------

    def test_comment_notifies_post_owner_and_author(self):
        post_id = self._post_by(self.alice)
        self._clear()
        self._comment(self.carol, post_id)
        self.assertEqual(self._notifications_for(self.alice), ["carol commented on your post"])
        self.assertEqual(self._notifications_for(self.carol), ["You commented on a post"])
        self.assertEqual(self._notifications_for(self.bob), [])

    def test_reply_notifies_comment_author_post_owner_and_author(self):
        post_id = self._post_by(self.alice)
        parent_id = self._comment(self.bob, post_id)
        self._clear()
        self._comment(self.carol, post_id, parent_id)
        self.assertEqual(self._notifications_for(self.bob), ["carol replied to your comment"])
        self.assertEqual(self._notifications_for(self.alice), ["carol replied to a comment on your post"])
        self.assertEqual(self._notifications_for(self.carol), ["You replied to a comment"])
        self.assertEqual(self.emit.await_count, 3)

    def test_reply_to_post_owner_comment_notifies_owner_once(self):
        # Alice wrote both the post and the comment: one notification, not two.
        post_id = self._post_by(self.alice)
        parent_id = self._comment(self.alice, post_id)
        self._clear()
        self._comment(self.bob, post_id, parent_id)
        self.assertEqual(self._notifications_for(self.alice), ["bob replied to your comment"])

    def test_owner_replying_on_own_post_does_not_notify_themself_as_owner(self):
        post_id = self._post_by(self.alice)
        parent_id = self._comment(self.bob, post_id)
        self._clear()
        self._comment(self.alice, post_id, parent_id)
        self.assertEqual(self._notifications_for(self.bob), ["alice replied to your comment"])
        self.assertEqual(self._notifications_for(self.alice), ["You replied to a comment"])

    def test_own_comment_on_own_post_only_notifies_self(self):
        post_id = self._post_by(self.alice)
        self._clear()
        self._comment(self.alice, post_id)
        self.assertEqual(self._notifications_for(self.alice), ["You commented on a post"])
        self.assertEqual(self._notifications_for(self.bob), [])

    def test_reply_edit_and_delete_notify_everyone_once(self):
        post_id = self._post_by(self.alice)
        parent_id = self._comment(self.bob, post_id)
        reply_id = self._comment(self.carol, post_id, parent_id)
        self._clear()
        url = f"/posts/{post_id}/comments/{reply_id}"
        self.actor = self.carol
        self.assertEqual(self.client.patch(url, json={"content": "edited"}).status_code, 200)
        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertEqual(
            self._notifications_for(self.bob),
            ["carol edited their reply to your comment", "carol deleted their reply to your comment"],
        )
        self.assertEqual(
            self._notifications_for(self.alice),
            ["carol edited their reply on your post", "carol deleted their reply on your post"],
        )
        self.assertEqual(self._notifications_for(self.carol), ["You edited your reply", "You deleted your reply"])

    # --- password reset -----------------------------------------------------

    def test_password_reset_notifies_user(self):
        self.db.add(ResetPassword(
            user_id=self.bob.id, hashed=hash_pass("123456"),
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=10),
        ))
        self.db.commit()
        with patch.object(auth_module, "revoke_user_sockets", new_callable=AsyncMock):
            res = self.client.post(
                "/auth/reset-password",
                json={"email": "bob@example.com", "code": "123456", "password": "newpassword1"},
            )
        self.assertEqual(res.status_code, 200, res.text)
        self.assertEqual(self._notifications_for(self.bob), ["You reset your password"])


if __name__ == "__main__":
    unittest.main()
