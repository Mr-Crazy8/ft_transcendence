"""Account/security self-notifications, unlike notifications and new-conversation notifications.

Subject: "notification system for all creation, update and deletion actions".
"""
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

from fastapi import Depends, FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from slowapi import _rate_limit_exceeded_handler  # noqa: E402
from slowapi.errors import RateLimitExceeded  # noqa: E402
from sqlalchemy import create_engine, event  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from databases import Base, get_db  # noqa: E402
from modules.auth import router as auth_module  # noqa: E402
from modules.auth.models import User  # noqa: E402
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
        User.__table__, Post.__table__, PostLike.__table__, Comment.__table__, CommentLike.__table__,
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


class SelfNotificationTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        _create_sqlite_schema(self.engine)
        self.SessionLocal = sessionmaker(bind=self.engine, autoflush=False)
        self.db = self.SessionLocal()

        self.alice = User(username="alice", email="alice@example.com", password="x")
        self.bob = User(username="bob", email="bob@example.com", password="x")
        self.db.add_all([self.alice, self.bob])
        self.db.commit()
        for u in (self.alice, self.bob):
            self.db.refresh(u)

        self.actor = self.alice
        app = FastAPI()
        limiter.reset()
        app.state.limiter = limiter
        app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
        app.include_router(auth_module.router)
        app.include_router(keys_router)
        app.include_router(posts_router)
        app.include_router(chat_router)

        def override_get_db():
            db = self.SessionLocal()
            try:
                yield db
            finally:
                db.close()

        def current(db=Depends(get_db)):
            # Load the actor in the request's own session (get_db is cached per request),
            # so routes that commit changes to current_user work like in production.
            return db.get(User, self.actor.id)

        app.dependency_overrides[get_db] = override_get_db
        app.dependency_overrides[get_current_user] = current
        app.dependency_overrides[require_not_failed] = current
        self.client = TestClient(app)

        self.emit_patch = patch("modules.chat.service.sio.emit", new_callable=AsyncMock)
        # One shared sio object: this also covers the chat router's conversation:new emit.
        self.emit = self.emit_patch.start()

    def tearDown(self):
        self.emit_patch.stop()
        self.db.close()
        self.engine.dispose()

    def _notifications_for(self, recipient: User) -> list[str]:
        self.db.expire_all()
        return [n.content for n in self.db.query(Notification).filter_by(user_id=recipient.id).order_by(Notification.id)]

    # --- profile ------------------------------------------------------------

    def test_username_change_notifies_self_only_when_changed(self):
        with patch.object(auth_module, "is_user_verified", return_value=True):
            self.assertEqual(self.client.patch("/auth/me", json={"username": "alice"}).status_code, 200)
            self.assertEqual(self.client.patch("/auth/me", json={"username": "alice2"}).status_code, 200)
        self.assertEqual(self._notifications_for(self.alice), ["You changed your username: alice2"])
        self.assertEqual(self._notifications_for(self.bob), [])

    def test_bio_update_notifies_self(self):
        with patch.object(auth_module, "is_user_verified", return_value=True):
            self.assertEqual(self.client.patch("/auth/me/bio", json={"bio": "hello"}).status_code, 200)
        self.assertEqual(self._notifications_for(self.alice), ["You updated your bio"])
        self.assertEqual(self.emit.await_args.kwargs["to"], f"user_{self.alice.id}")

    # --- API keys -----------------------------------------------------------

    def test_api_key_create_and_revoke_notify_self(self):
        created = self.client.post("/api-keys", json={"name": "cli"})
        self.assertEqual(created.status_code, 201)
        self.assertEqual(self.client.delete(f"/api-keys/{created.json()['id']}").status_code, 204)
        self.assertEqual(
            self._notifications_for(self.alice),
            ["You created an API key: cli", "You revoked an API key: cli"],
        )

    # --- likes --------------------------------------------------------------

    def test_unlike_does_not_notify_and_like_loop_does_not_spam(self):
        post = Post(content="Bob's post", author_id=self.bob.id)
        self.db.add(post)
        self.db.commit()
        self.db.refresh(post)
        self.client.post(f"/posts/{post.id}/like")
        self.client.post(f"/posts/{post.id}/like")
        self.client.post(f"/posts/{post.id}/like")
        self.client.post(f"/posts/{post.id}/like")
        self.assertEqual(
            self._notifications_for(self.bob),
            ["alice liked your post"],
        )

    # --- conversations ------------------------------------------------------

    def test_new_conversation_notifies_recipient_once(self):
        self.assertEqual(self.client.post("/chat/conversations", json={"recipient_id": self.bob.id}).status_code, 200)
        self.assertEqual(self.client.post("/chat/conversations", json={"recipient_id": self.bob.id}).status_code, 200)
        self.assertEqual(self._notifications_for(self.bob), ["alice started a conversation with you"])

    # --- registration ---------------------------------------------------------

    def test_register_creates_welcome_notification(self):
        res = self.client.post(
            "/auth/register",
            json={"username": "carol", "email": "carol@example.com", "password": "password123"},
        )
        self.assertEqual(res.status_code, 201, res.text)
        carol = self.db.query(User).filter_by(username="carol").one()
        self.assertEqual(self._notifications_for(carol), ["You created your account"])


if __name__ == "__main__":
    unittest.main()
