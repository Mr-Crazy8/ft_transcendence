import os
import re
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

from cryptography.fernet import Fernet

APP_DIR = Path(__file__).resolve().parents[1] / "app"
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

os.environ.setdefault("TOTP_ENCRYPTION_KEY", Fernet.generate_key().decode())

from fastapi import HTTPException  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402

from databases import Base  # noqa: E402
from modules.auth.models import user as User  # noqa: E402
from modules.auth.totp import (  # noqa: E402
    TOTP_LOCKOUT_SECONDS,
    TOTP_MAX_FAILED_ATTEMPTS,
    check_totp_lockout,
    decrypt_totp_secret,
    encrypt_totp_secret,
    generate_totp_secret,
    record_totp_failure,
    reset_totp_failures,
)
from scripts import seed_all  # noqa: E402


class SecurityHardeningTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        tables = [User.__table__]
        removed = []
        for table in tables:
            for idx in list(table.indexes):
                if idx.dialect_options.get("postgresql"):
                    table.indexes.remove(idx)
                    removed.append((table, idx))
        try:
            Base.metadata.create_all(self.engine, tables=tables)
        finally:
            for table, idx in removed:
                table.indexes.add(idx)
        self.SessionLocal = sessionmaker(bind=self.engine)
        self.db = self.SessionLocal()

        self.user = User(
            username="secuser",
            email="secuser@verity.dev",
            password="hashed_password",
            expertise="engineering",
        )
        self.db.add(self.user)
        self.db.commit()
        self.db.refresh(self.user)

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def test_totp_uses_dedicated_encryption_key(self):
        key1 = Fernet.generate_key().decode()
        key2 = Fernet.generate_key().decode()
        secret = generate_totp_secret()

        with patch("modules.auth.totp.TOTP_ENCRYPTION_KEY", key1):
            encrypted = encrypt_totp_secret(secret)
            self.assertEqual(decrypt_totp_secret(encrypted), secret)

        # Different key cannot decrypt
        with patch("modules.auth.totp.TOTP_ENCRYPTION_KEY", key2):
            self.assertIsNone(decrypt_totp_secret(encrypted))

        # Invalid key raises RuntimeError instead of silently falling back to SESSION_SECRET
        with patch("modules.auth.totp.TOTP_ENCRYPTION_KEY", "not-a-valid-fernet-key"):
            with self.assertRaises(RuntimeError):
                encrypt_totp_secret(secret)

    def test_totp_lockout_counter_locks_after_max_attempts_and_resets(self):
        t0 = datetime(2026, 12, 8, 12, 0, 0, tzinfo=timezone.utc)

        for attempt in range(1, TOTP_MAX_FAILED_ATTEMPTS):
            with self.assertRaises(HTTPException) as ctx:
                record_totp_failure(self.db, self.user, now=t0)
            self.assertEqual(ctx.exception.status_code, 401)
            self.assertEqual(self.user.totp_failed_attempts, attempt)
            self.assertIsNone(self.user.totp_locked_until)

        # 5th failure triggers lockout (429 + Retry-After)
        with self.assertRaises(HTTPException) as lock_ctx:
            record_totp_failure(self.db, self.user, now=t0)
        self.assertEqual(lock_ctx.exception.status_code, 429)
        self.assertEqual(lock_ctx.exception.headers, {"Retry-After": str(TOTP_LOCKOUT_SECONDS)})
        self.assertIsNotNone(self.user.totp_locked_until)

        # Still locked during window
        with self.assertRaises(HTTPException) as blocked_ctx:
            check_totp_lockout(self.user, now=t0 + timedelta(seconds=60))
        self.assertEqual(blocked_ctx.exception.status_code, 429)

        # Lockout clears once expired
        check_totp_lockout(self.user, now=t0 + timedelta(seconds=TOTP_LOCKOUT_SECONDS + 1))
        self.assertEqual(self.user.totp_failed_attempts, 0)
        self.assertIsNone(self.user.totp_locked_until)

        # Manual reset after success
        self.user.totp_failed_attempts = 3
        reset_totp_failures(self.user)
        self.assertEqual(self.user.totp_failed_attempts, 0)
        self.assertIsNone(self.user.totp_locked_until)

    def test_seed_all_refuses_without_explicit_password(self):
        with patch.dict(os.environ, {}, clear=False):
            os.environ.pop("SEED_PASSWORD", None)
            self.assertEqual(seed_all.main(), 1)

        with patch.dict(os.environ, {"SEED_PASSWORD": "short"}):
            self.assertEqual(seed_all.main(), 1)

    def test_no_leaked_credentials_in_docs_or_env_example(self):
        parents = Path(__file__).resolve().parents
        root = parents[2] if len(parents) > 2 else None
        if root is None or not (root / ".env.example").exists():
            self.skipTest("Repository root files are not mounted inside the container")
        secret_patterns = [
            re.compile(r"cfut_[A-Za-z0-9]{20,}"),
            re.compile(r"GOCSPX-[A-Za-z0-9_-]{20,}"),
            re.compile(r"SESSION_SECRET=[A-Za-z0-9+/]{40,}={0,2}"),
            re.compile(r'EMAIL_PASSWORD\s*=\s*"[a-z]{16}"'),
            re.compile(r"CLOUDFLARE_ACCOUNT_ID=[0-9a-f]{32}"),
        ]
        targets = list((root / "docs").glob("*.md")) + [root / ".env.example"]
        for path in targets:
            content = path.read_text(errors="ignore")
            for pattern in secret_patterns:
                self.assertIsNone(
                    pattern.search(content),
                    f"Potential live credential ({pattern.pattern}) found in {path.name}",
                )


if __name__ == "__main__":
    unittest.main()
