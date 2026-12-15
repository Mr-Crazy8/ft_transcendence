import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

APP_DIR = Path(__file__).resolve().parents[1] / "app"
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

from fastapi import BackgroundTasks, HTTPException, Request  # noqa: E402
from pydantic import ValidationError  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402

from databases import Base  # noqa: E402
from modules.auth.models import user as User  # noqa: E402
from modules.posts.model import Comment, Post, PostLike  # noqa: E402
from modules.posts.router import edit_post  # noqa: E402
from modules.posts.schemas import post_content, post_response  # noqa: E402
from modules.interview.models import InterviewSession

def _make_request(path: str = "/posts/1") -> Request:
    return Request(
        {
            "type": "http",
            "method": "PATCH",
            "path": path,
            "headers": [],
            "client": ("127.0.0.1", 12345),
        }
    )


class PostEditingTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        tables = [User.__table__, Post.__table__, PostLike.__table__, Comment.__table__
        , InterviewSession.__table__,]
        removed_indexes = []
        for table in tables:
            for idx in list(table.indexes):
                if idx.dialect_options.get("postgresql"):
                    table.indexes.remove(idx)
                    removed_indexes.append((table, idx))
        try:
            Base.metadata.create_all(self.engine, tables=tables)
        finally:
            for table, idx in removed_indexes:
                table.indexes.add(idx)
        self.SessionLocal = sessionmaker(bind=self.engine)
        self.db = self.SessionLocal()

        self.owner = User(
            username="author",
            email="author@verity.dev",
            password="hashed_password",
            expertise="engineering",
        )
        self.other = User(
            username="reader",
            email="reader@verity.dev",
            password="hashed_password",
            expertise="product",
        )
        self.db.add_all([self.owner, self.other])
        self.db.commit()
        self.db.refresh(self.owner)
        self.db.refresh(self.other)

        self.post = Post(
            content="Original Title\n\nOriginal paragraph body.",
            author_id=self.owner.id,
        )
        self.db.add(self.post)
        self.db.commit()
        self.db.refresh(self.post)
        self.background = BackgroundTasks()

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def test_owner_can_edit_post_and_notifies_friends(self):
        with (
            patch("modules.posts.router.accepted_friend_ids", return_value=[self.other.id]),
            patch("modules.posts.router.notify_in_background") as mock_notify,
        ):
            updated = edit_post(
                request=_make_request(f"/posts/{self.post.id}"),
                background=self.background,
                payload=post_content(content="Updated Title\n\n## Section\n\n> Quote line 1\n> Quote line 2"),
                post_id=self.post.id,
                current_user=self.owner,
                db=self.db,
            )

        self.assertEqual(updated.content, "Updated Title\n\n## Section\n\n> Quote line 1\n> Quote line 2")
        self.assertIsNotNone(updated.edited_at)
        # Friends hear about the edit, and the author gets their own "You edited your post".
        self.assertEqual(mock_notify.call_count, 2)
        mock_notify.assert_any_call(
            self.db, self.background, [self.other.id], f"{self.owner.username} updated a post"
        )
        mock_notify.assert_any_call(self.db, self.background, self.owner.id, "You edited your post")

    def test_noop_edit_skips_edited_at_and_notifications(self):
        with (
            patch("modules.posts.router.accepted_friend_ids", return_value=[self.other.id]),
            patch("modules.posts.router.notify_in_background") as mock_notify,
        ):
            updated = edit_post(
                request=_make_request(f"/posts/{self.post.id}"),
                background=self.background,
                payload=post_content(content="  Original Title\n\nOriginal paragraph body.  "),
                post_id=self.post.id,
                current_user=self.owner,
                db=self.db,
            )

        self.assertEqual(updated.content, "Original Title\n\nOriginal paragraph body.")
        self.assertIsNone(updated.edited_at)
        mock_notify.assert_not_called()

    def test_non_owner_cannot_edit_post(self):
        with self.assertRaises(HTTPException) as ctx:
            edit_post(
                request=_make_request(f"/posts/{self.post.id}"),
                background=self.background,
                payload=post_content(content="Hacked content that is long enough"),
                post_id=self.post.id,
                current_user=self.other,
                db=self.db,
            )
        self.assertEqual(ctx.exception.status_code, 403)

    def test_missing_post_returns_404(self):
        with self.assertRaises(HTTPException) as ctx:
            edit_post(
                request=_make_request("/posts/99999"),
                background=self.background,
                payload=post_content(content="Valid content for missing post"),
                post_id=99999,
                current_user=self.owner,
                db=self.db,
            )
        self.assertEqual(ctx.exception.status_code, 404)

    def test_content_schema_enforces_min_and_max_length(self):
        with self.assertRaises(ValidationError):
            post_content(content="short")
        with self.assertRaises(ValidationError):
            post_content(content="   " + "a" * 9 + "   ")
        with self.assertRaises(ValidationError):
            post_content(content="a" * 5001)

    def test_post_response_exposes_author_avatar_url(self):
        self.owner.avatar_url = "/uploads/author.webp"
        self.db.commit()
        self.db.refresh(self.post)
        serialized = post_response.model_validate(self.post)
        self.assertEqual(serialized.author.avatar_url, "/uploads/author.webp")


if __name__ == "__main__":
    unittest.main()