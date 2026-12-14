import os
from dotenv import load_dotenv

load_dotenv()

DB_URL = os.getenv("DB")

if not DB_URL:
    raise RuntimeError("DB Isn't Set.")


EMAIL_HOST = os.getenv("EMAIL_HOST")
EMAIL_PORT = int(os.getenv("EMAIL_PORT"))
EMAIL_USER = os.getenv("EMAIL_USER")
EMAIL_PASSWORD = os.getenv("EMAIL_PASSWORD")

if not EMAIL_USER or not EMAIL_PASSWORD or not EMAIL_HOST or not EMAIL_PORT:
    raise RuntimeError("EMAIL_USER and EMAIL_PASSWORD and EMAIL_HOST EMAIL_PORT must be set in .env")


SECRET_KEY = os.getenv("SESSION_SECRET")
if not SECRET_KEY:
    raise RuntimeError("SESSION_SECRET is not set -- check backend/.env")

TOTP_ENCRYPTION_KEY = os.getenv("TOTP_ENCRYPTION_KEY", "").strip()
if not TOTP_ENCRYPTION_KEY:
    raise RuntimeError(
        "TOTP_ENCRYPTION_KEY is not set -- generate one with: "
        "python -c 'from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())'"
    )

cookie = os.getenv("COOKIE_SECURE")
if not cookie:
    raise RuntimeError("COOKIE_SECURE is not set -- check backend/.env")
COOKIE_SECURE = cookie.strip().lower() in ("true", "1", "yes")

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET")
GOOGLE_REDIRECT_URI = os.getenv("GOOGLE_REDIRECT_URI")
FRONTEND_URL = os.getenv("FRONTEND_URL")

if not GOOGLE_CLIENT_ID or not GOOGLE_CLIENT_SECRET or not GOOGLE_REDIRECT_URI or not FRONTEND_URL:
     raise RuntimeError("CHECK GOOGLE CREDENTIEL must be set in .env")

ACCOUNT_ID = os.getenv("CLOUDFLARE_ACCOUNT_ID")

if not ACCOUNT_ID:
    raise RuntimeError("CLOUDFLARE_ACCOUNT_ID must be set in .env")

TOKEN = os.getenv("CLOUDFLARE_API_TOKEN")

if not TOKEN:
    raise RuntimeError("CLOUDFLARE_API_TOKEN must be set in .env")
CORS_ORIGINS = os.getenv("CORS_ORIGINS")

if not CORS_ORIGINS:
    raise RuntimeError("CORS_ORIGINS must be set in .env")
