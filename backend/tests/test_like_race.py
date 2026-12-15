"""R10-2: a request that loses the like race must not send a second "liked your post"."""
import unittest
from unittest.mock import patch

from sqlalchemy.orm import Session

import test_notifications  # the module, so its own tests are not collected twice
from modules.posts.model import PostLike


class _NoRow:
    """Stands in for the SELECT result: "no like yet"."""
    def scalar_one_or_none(self):
        return None


class LikeRaceTests(test_notifications.NotificationActionTests):
    def test_losing_the_like_race_sends_no_notification(self):
        # The other request (same user, same moment) already saved the like and notified once.
        self.db.add(PostLike(post_id=self.post.id, user_id=self.bob.id))
        self.db.commit()

        # Our request read "no like yet" just before that commit: make its first
        # PostLike SELECT miss the row, so its INSERT hits the unique constraint.
        real_execute = Session.execute
        state = {"missed": False}

        def execute(session, statement, *args, **kwargs):
            sql = str(statement)
            if not state["missed"] and sql.lstrip().upper().startswith("SELECT") \
                    and "POST_LIKES" in sql and "count" not in sql.lower():
                state["missed"] = True
                return _NoRow()
            return real_execute(session, statement, *args, **kwargs)

        with patch.object(Session, "execute", execute):
            r = self.client.post(f"/posts/{self.post.id}/like")

        self.assertTrue(state["missed"], "the SELECT was not intercepted")
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json(), {"liked": True, "like_count": 1})  # still one like in the DB
        # The winner already notified; the loser must not add a second "liked your post".
        self.assertEqual(self._notifications_for(self.alice), [])


if __name__ == "__main__":
    unittest.main()