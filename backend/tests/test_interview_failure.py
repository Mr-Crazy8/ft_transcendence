import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

APP_DIR = Path(__file__).resolve().parents[1] / "app"
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

from fastapi import HTTPException  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402

from databases import Base  # noqa: E402
from modules.auth.models import user as User  # noqa: E402
from modules.posts.model import Post  # noqa: E402, F401
from modules.auth.session import require_not_failed  # noqa: E402
from modules.interview.failure_service import (  # noqa: E402
    assert_can_retake,
    compute_cooldown_hours,
    get_interview_status,
    record_failure,
    record_pass,
)


class InterviewFailureFlowTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(self.engine)
        self.SessionLocal = sessionmaker(bind=self.engine)
        self.db = self.SessionLocal()

        self.user = User(
            username="tester",
            email="tester@verity.dev",
            password="hashed_password",
            expertise="engineering",
        )
        self.db.add(self.user)
        self.db.commit()
        self.db.refresh(self.user)

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def test_cooldown_doubling_formula(self):
        self.assertEqual(compute_cooldown_hours(1), 24)
        self.assertEqual(compute_cooldown_hours(2), 48)
        self.assertEqual(compute_cooldown_hours(3), 96)
        self.assertEqual(compute_cooldown_hours(4), 192)

    def test_default_user_is_passed_and_allowed(self):
        self.assertEqual(self.user.interview_status, "passed")
        self.assertEqual(self.user.interview_fail_count, 0)
        self.assertEqual(require_not_failed(self.user), self.user)
        assert_can_retake(self.user)

    def test_record_failure_doubles_cooldown_each_attempt(self):
        t0 = datetime(2026, 12, 4, 12, 0, 0, tzinfo=timezone.utc)

        # 1st failure -> 24h
        u1 = record_failure(
            self.db,
            self.user.id,
            score=42,
            feedback=["Explain trade-offs clearly", "Add concrete metrics"],
            reason="Below verification threshold",
            now=t0,
        )
        self.assertEqual(u1.interview_status, "failed")
        self.assertEqual(u1.interview_fail_count, 1)
        status1 = get_interview_status(u1, now=t0)
        self.assertFalse(status1["can_interact"])
        self.assertFalse(status1["can_retake"])
        self.assertEqual(status1["remaining_seconds"], 24 * 3600)
        self.assertEqual(status1["current_cooldown_hours"], 24)
        self.assertEqual(status1["next_cooldown_hours"], 48)
        self.assertEqual(status1["score"], 42)
        self.assertEqual(status1["feedback"], ["Explain trade-offs clearly", "Add concrete metrics"])

        # Retake blocked before 24h with RFC Retry-After header
        with self.assertRaises(HTTPException) as ctx:
            assert_can_retake(u1, now=t0 + timedelta(hours=23, minutes=59))
        self.assertEqual(ctx.exception.status_code, 429)
        self.assertEqual(ctx.exception.headers, {"Retry-After": "60"})

        # Interaction guard blocks failed user with 403
        with self.assertRaises(HTTPException) as guard_ctx:
            require_not_failed(u1)
        self.assertEqual(guard_ctx.exception.status_code, 403)

        # Retake allowed at 24h
        t1 = t0 + timedelta(hours=24)
        assert_can_retake(u1, now=t1)

        # 2nd failure -> 48h
        u2 = record_failure(self.db, self.user.id, score=50, now=t1)
        self.assertEqual(u2.interview_fail_count, 2)
        status2 = get_interview_status(u2, now=t1)
        self.assertEqual(status2["remaining_seconds"], 48 * 3600)
        self.assertEqual(status2["current_cooldown_hours"], 48)
        self.assertEqual(status2["next_cooldown_hours"], 96)

        # 3rd failure -> 96h
        t2 = t1 + timedelta(hours=48)
        u3 = record_failure(self.db, self.user.id, score=55, now=t2)
        self.assertEqual(u3.interview_fail_count, 3)
        status3 = get_interview_status(u3, now=t2)
        self.assertEqual(status3["remaining_seconds"], 96 * 3600)
        self.assertEqual(status3["current_cooldown_hours"], 96)
        self.assertEqual(status3["next_cooldown_hours"], 192)

    def test_record_pass_clears_restrictions(self):
        t0 = datetime(2026, 12, 4, 12, 0, 0, tzinfo=timezone.utc)
        record_failure(self.db, self.user.id, score=35, feedback=["Point A"], now=t0)

        passed = record_pass(self.db, self.user.id)
        self.assertEqual(passed.interview_status, "passed")
        self.assertEqual(passed.interview_fail_count, 0)
        self.assertIsNone(passed.interview_retry_after)
        self.assertIsNone(passed.interview_last_score)
        self.assertIsNone(passed.interview_last_feedback)
        self.assertEqual(require_not_failed(passed), passed)


if __name__ == "__main__":
    unittest.main()
