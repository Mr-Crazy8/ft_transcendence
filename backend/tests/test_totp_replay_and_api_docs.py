import os
import sys
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

import pyotp
from cryptography.fernet import Fernet

os.environ.setdefault("DB", "sqlite:///:memory:")
os.environ.setdefault("EMAIL_USER", "test@example.com")
os.environ.setdefault("EMAIL_PASSWORD", "test-password")
os.environ.setdefault("SESSION_SECRET", "test-secret-key-for-unit-tests")
os.environ.setdefault("GOOGLE_CLIENT_ID", "test-google-client-id")
os.environ.setdefault("GOOGLE_CLIENT_SECRET", "test-google-client-secret")
os.environ.setdefault("CLOUDFLARE_ACCOUNT_ID", "test-cf-account")
os.environ.setdefault("CLOUDFLARE_API_TOKEN", "test-cf-token")
os.environ.setdefault("TOTP_ENCRYPTION_KEY", Fernet.generate_key().decode())

_PARENTS = Path(__file__).resolve().parents
APP_DIR = _PARENTS[1] / "app"
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))
PROJECT_ROOT = _PARENTS[2] if len(_PARENTS) > 2 else None

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402

from databases import get_db  # noqa: E402
from main import app  # noqa: E402
from modules.auth.models import InterviewStatus, UserSession, User  # noqa: E402
from modules.auth.tokens import make_2fa_token  # noqa: E402
from modules.auth.totp import (  # noqa: E402
    encrypt_totp_secret,
    generate_totp_secret,
    verify_and_consume_totp_code,
)
from rate_limit import limiter  # noqa: E402


class AtomicTotpReplayTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        db_path = Path(self._tmp.name) / "totp_race.db"
        self.engine = create_engine(
            f"sqlite:///{db_path}",
            connect_args={"check_same_thread": False, "timeout": 30},
        )
        User.__table__.create(bind=self.engine)
        UserSession.__table__.create(bind=self.engine)
        self.SessionLocal = sessionmaker(bind=self.engine, autoflush=False, autocommit=False)
        self.secret = generate_totp_secret()

        with self.SessionLocal() as db:
            u = User(
                username="race_user",
                email="race_user@example.com",
                password="hashed-password",
                expertise="Security",
                interview_status=InterviewStatus.PASSED.value,
                totp_enabled=True,
                totp_secret=encrypt_totp_secret(self.secret),
                totp_last_used_step=None,
            )
            db.add(u)
            db.commit()
            db.refresh(u)
            self.user_id = u.id

    def tearDown(self):
        app.dependency_overrides.clear()
        self.engine.dispose()
        self._tmp.cleanup()

    def test_stale_session_cannot_replay_consumed_totp_code(self):
        """Two sessions read the same user before either writes; only the first atomic UPDATE succeeds."""
        t0 = datetime(2026, 12, 14, 16, 0, 15, tzinfo=timezone.utc)
        code = pyotp.TOTP(self.secret).at(t0)

        s1 = self.SessionLocal()
        s2 = self.SessionLocal()
        try:
            u1 = s1.get(User, self.user_id)
            u2 = s2.get(User, self.user_id)
            self.assertIsNone(u1.totp_last_used_step)
            self.assertIsNone(u2.totp_last_used_step)

            self.assertTrue(verify_and_consume_totp_code(u1, self.secret, code, now=t0, db=s1))
            s1.commit()

            # u2 still has totp_last_used_step=None in memory, but the atomic UPDATE must reject it.
            self.assertFalse(verify_and_consume_totp_code(u2, self.secret, code, now=t0, db=s2))
        finally:
            s1.close()
            s2.close()

    def test_parallel_totp_consumption_allows_only_one_winner(self):
        """5 concurrent attempts with the same TOTP code must result in exactly 1 success."""
        t0 = datetime(2026, 12, 14, 16, 5, 15, tzinfo=timezone.utc)
        code = pyotp.TOTP(self.secret).at(t0)
        barrier = threading.Barrier(5)

        def attempt(_idx: int) -> bool:
            with self.SessionLocal() as db:
                # Start directly with the atomic UPDATE so SQLite serializes writes cleanly
                # without a read-to-write lock upgrade deadlock.
                stub_user = User(id=self.user_id)
                barrier.wait()
                ok = verify_and_consume_totp_code(stub_user, self.secret, code, now=t0, db=db)
                db.commit()
                return ok

        with ThreadPoolExecutor(max_workers=5) as pool:
            results = list(pool.map(attempt, range(5)))

        self.assertEqual(results.count(True), 1, f"Expected exactly 1 winner, got {results}")
        self.assertEqual(results.count(False), 4)

    def test_auth_2fa_login_endpoint_rejects_replay(self):
        """End-to-end /auth/2fa/login accepts a valid code once and rejects a replay with 401."""
        def override_get_db():
            db = self.SessionLocal()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        limiter.reset()

        with self.SessionLocal() as db:
            u = db.get(User, self.user_id)
            temp_token = make_2fa_token(u.id, u.token)

        code = pyotp.TOTP(self.secret).now()
        with TestClient(app) as client:
            r1 = client.post("/auth/2fa/login", json={"temp_token": temp_token, "code": code})
            r2 = client.post("/auth/2fa/login", json={"temp_token": temp_token, "code": code})

        self.assertEqual(r1.status_code, 200, r1.text)
        self.assertEqual(r2.status_code, 401, r2.text)


class OpenApiMetadataTests(unittest.TestCase):
    def test_openapi_has_custom_title_version_description_and_v1_paths(self):
        schema = app.openapi()
        info = schema["info"]
        self.assertEqual(info["title"], "Verity API")
        self.assertNotEqual(info["title"], "FastAPI")
        self.assertEqual(info["version"], "1.0.0")
        self.assertTrue(info.get("description"))
        self.assertIn("/api/v1", info["description"])
        self.assertIn("/api/v1/posts", schema["paths"])
        self.assertNotIn("/api/posts", schema["paths"])

    def test_openapi_lists_only_public_api_routes(self):
        paths = app.openapi()["paths"]
        self.assertTrue(paths)
        internal = [p for p in paths if not p.startswith("/api/v1/")]
        self.assertEqual(internal, [], "internal routes must stay out of /docs")

    def test_openapi_declares_api_key_scheme_for_authorize_button(self):
        schema = app.openapi()
        scheme = schema["components"]["securitySchemes"]["ApiKey"]
        self.assertEqual((scheme["type"], scheme["in"], scheme["name"]), ("apiKey", "header", "X-API-Key"))
        for path, ops in schema["paths"].items():
            for method, op in ops.items():
                self.assertIn({"ApiKey": []}, op.get("security", []), f"{method.upper()} {path}")


class FrontendAndPublicApiDocsTests(unittest.TestCase):
    def _require_repo_root(self) -> Path:
        if PROJECT_ROOT is None or not (PROJECT_ROOT / "README.md").exists():
            self.skipTest("Repository root files are not mounted inside the container")
        return PROJECT_ROOT

    def test_aria_labels_translated_and_present_in_i18n(self):
        root = self._require_repo_root()
        toast = (root / "frontend/src/components/ui/ToastProvider.tsx").read_text()
        skeleton = (root / "frontend/src/components/ui/Skeleton.tsx").read_text()
        i18n = (root / "frontend/src/i18n.tsx").read_text()

        self.assertIn("aria-label={t('Dismiss notification')}", toast)
        self.assertNotIn('aria-label="Dismiss notification"', toast)
        self.assertIn("aria-label={t('Loading posts')}", skeleton)
        self.assertNotIn('aria-label="Loading posts"', skeleton)
        self.assertIn("aria-label={t('Loading post')}", skeleton)
        self.assertNotIn('aria-label="Loading post"', skeleton)

        for key in ("'Dismiss notification'", "'Loading posts'", "'Loading post'"):
            self.assertGreaterEqual(i18n.count(key), 2, f"Missing ar/fr translation for {key}")

    def test_api_keys_section_clears_created_key_only_on_unmount(self):
        root = self._require_repo_root()
        src = (root / "frontend/src/components/setting/ApiKeysSection.tsx").read_text()
        self.assertIn("setCreatedKey(null)", src)
        self.assertIn("setCreatedKey(null)\n    }\n  }, [])", src)

    def test_public_api_readme_uses_v1_paths_and_https_origin(self):
        root = self._require_repo_root()
        doc = (root / "docs/PUBLIC_API_README.md").read_text()
        self.assertEqual(doc.count("/api/posts"), 0)
        self.assertGreater(doc.count("/api/v1/posts"), 0)
        self.assertEqual(doc.count("http://localhost:8000"), 0)
        self.assertGreater(doc.count("https://localhost:8443"), 0)


if __name__ == "__main__":
    unittest.main()
