"""Concurrency tests for atomic attempt caps, API key caps, and race fixes."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import os
from pathlib import Path
import sys
import tempfile
import threading
import unittest
from unittest.mock import patch

from fastapi import BackgroundTasks, HTTPException
from sqlalchemy import create_engine, event, func, select
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import sessionmaker
from starlette.requests import Request

os.environ.setdefault("DB", "sqlite:///:memory:")
os.environ.setdefault("EMAIL_HOST", "localhost")
os.environ.setdefault("EMAIL_PORT", "1025")
os.environ.setdefault("EMAIL_USER", "test@example.com")
os.environ.setdefault("EMAIL_PASSWORD", "test-password")
os.environ.setdefault("SESSION_SECRET", "test-session-secret-0123456789abcdef")
os.environ.setdefault("COOKIE_SECURE", "false")
os.environ.setdefault("GOOGLE_CLIENT_ID", "test-google-id")
os.environ.setdefault("GOOGLE_CLIENT_SECRET", "test-google-secret")
os.environ.setdefault("GOOGLE_REDIRECT_URI", "http://localhost:8000/auth/google/callback")
os.environ.setdefault("FRONTEND_URL", "http://localhost:5173")
os.environ.setdefault("CLOUDFLARE_ACCOUNT_ID", "test-account")
os.environ.setdefault("CLOUDFLARE_API_TOKEN", "test-token")
os.environ.setdefault("CORS_ORIGINS", "https://localhost:8443, https://127.0.0.1:8443")
os.environ.setdefault("TOTP_ENCRYPTION_KEY", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")

BACKEND_APP = Path(__file__).resolve().parents[1] / "app"
if str(BACKEND_APP) not in sys.path:
    sys.path.insert(0, str(BACKEND_APP))

from databases import Base  # noqa: E402
from modules.auth.functions import Checker, RESET_CODE_MAX_ATTEMPTS, hash_pass  # noqa: E402
from modules.auth.models import InterviewStatus, ResetPassword, User  # noqa: E402
from modules.public_api.dependencies import MAX_API_KEYS_PER_USER  # noqa: E402
from modules.public_api.models import ApiKey  # noqa: E402
from modules.public_api.router import create_api_key  # noqa: E402
from modules.public_api.schemas import ApiKeyCreate  # noqa: E402
from rate_limit import limiter  # noqa: E402


def _make_request(path: str) -> Request:
    return Request(
        {
            "type": "http",
            "method": "POST",
            "path": path,
            "headers": [],
            "query_string": b"",
            "client": ("127.0.0.1", 12345),
            "server": ("testserver", 80),
            "scheme": "http",
        }
    )


class ConcurrencyCapsTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
        self._tmp.close()
        self.engine = create_engine(
            f"sqlite:///{self._tmp.name}",
            connect_args={"check_same_thread": False, "timeout": 30},
            isolation_level=None,
        )

        @event.listens_for(self.engine, "connect")
        def _set_sqlite_pragma(dbapi_conn, _conn_record):
            cur = dbapi_conn.cursor()
            cur.execute("PRAGMA journal_mode=WAL")
            cur.execute("PRAGMA busy_timeout=30000")
            cur.close()

        @event.listens_for(self.engine, "begin")
        def _do_begin(conn):
            conn.exec_driver_sql("BEGIN IMMEDIATE")

        Base.metadata.create_all(
            self.engine,
            tables=[User.__table__, ResetPassword.__table__, ApiKey.__table__],
        )
        self.SessionLocal = sessionmaker(bind=self.engine, autocommit=False, autoflush=False)

        with self.SessionLocal() as db:
            user = User(
                username="race_user",
                email="race_user@example.com",
                password=hash_pass("secret123"),
                interview_status=InterviewStatus.PASSED.value,
            )
            db.add(user)
            db.commit()
            db.refresh(user)
            self.user_id = user.id

    def tearDown(self):
        self.engine.dispose()
        try:
            os.unlink(self._tmp.name)
        except OSError:
            pass
        for suffix in ("-wal", "-shm"):
            try:
                os.unlink(self._tmp.name + suffix)
            except OSError:
                pass

    def test_concurrent_reset_code_guesses_never_exceed_max_attempts(self):
        with self.SessionLocal() as db:
            db.add(
                ResetPassword(
                    user_id=self.user_id,
                    hashed=hash_pass("123456"),
                    expires_at=datetime.now(timezone.utc) + timedelta(minutes=10),
                    attempts=0,
                )
            )
            db.commit()

        workers = RESET_CODE_MAX_ATTEMPTS + 8
        barrier = threading.Barrier(workers)
        bcrypt_calls = 0
        lock = threading.Lock()

        def fake_check_pass(_code: str, _hashed: str) -> bool:
            nonlocal bcrypt_calls
            with lock:
                bcrypt_calls += 1
            return False

        def worker(_idx: int) -> int:
            barrier.wait()
            with self.SessionLocal() as db:
                try:
                    Checker(db, "race_user@example.com", "000000")
                    return 200
                except HTTPException as exc:
                    return exc.status_code

        with patch("modules.auth.functions.check_pass", side_effect=fake_check_pass):
            with ThreadPoolExecutor(max_workers=workers) as pool:
                statuses = list(pool.map(worker, range(workers)))

        self.assertEqual(statuses, [400] * workers)
        self.assertEqual(bcrypt_calls, RESET_CODE_MAX_ATTEMPTS)

        with self.SessionLocal() as db:
            row = db.execute(
                select(ResetPassword).where(ResetPassword.user_id == self.user_id)
            ).scalar_one()
            self.assertEqual(row.attempts, RESET_CODE_MAX_ATTEMPTS)

    def test_concurrent_api_key_creation_respects_cap_and_locks_user_row(self):
        workers = MAX_API_KEYS_PER_USER + 6
        barrier = threading.Barrier(workers)
        captured_for_update = []

        # Verify the SQL issued by create_api_key locks USERS with FOR UPDATE on Postgres.
        orig_execute = self.SessionLocal().execute
        pg_dialect = postgresql.dialect()

        def worker(idx: int) -> int:
            barrier.wait()
            with self.SessionLocal() as db:
                user = db.get(User, self.user_id)
                orig = db.execute

                def spy_execute(stmt, *args, **kwargs):
                    try:
                        sql = str(stmt.compile(dialect=pg_dialect))
                        if "FOR UPDATE" in sql and "USERS" in sql:
                            captured_for_update.append(sql)
                    except Exception:
                        pass
                    return orig(stmt, *args, **kwargs)

                db.execute = spy_execute
                try:
                    create_api_key(
                        request=_make_request("/api-keys"),
                        payload=ApiKeyCreate(name=f"key-{idx}"),
                        background=BackgroundTasks(),
                        current_user=user,
                        db=db,
                    )
                    return 201
                except HTTPException as exc:
                    return exc.status_code

        old_enabled = limiter.enabled
        limiter.enabled = False
        try:
            with patch("modules.public_api.router.notify_in_background"):
                with ThreadPoolExecutor(max_workers=workers) as pool:
                    statuses = list(pool.map(worker, range(workers)))
        finally:
            limiter.enabled = old_enabled

        self.assertEqual(statuses.count(201), MAX_API_KEYS_PER_USER)
        self.assertEqual(statuses.count(400), workers - MAX_API_KEYS_PER_USER)
        self.assertGreaterEqual(len(captured_for_update), workers)

        with self.SessionLocal() as db:
            count = db.scalar(
                select(func.count(ApiKey.id)).where(
                    ApiKey.user_id == self.user_id,
                    ApiKey.is_active.is_(True),
                )
            )
            self.assertEqual(count, MAX_API_KEYS_PER_USER)


if __name__ == "__main__":
    unittest.main()
