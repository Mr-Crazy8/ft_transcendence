import os
from dotenv import load_dotenv
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

load_dotenv()

SECRET_KEY = os.getenv("SESSION_SECRET")
if not SECRET_KEY:
    raise RuntimeError("SESSION_SECRET is not set — add it to backend/.env")

COOKIE_NAME = "session"
MAX_AGE_SECONDS = 60 * 60 * 24 * 7  # 7 days

_serializer = URLSafeTimedSerializer(SECRET_KEY, salt="session-v1")


def make_token(user_id: int) -> str:
    return _serializer.dumps({"uid": user_id})


def read_token(token: str) -> int | None:
    try:
        data = _serializer.loads(token, max_age=MAX_AGE_SECONDS)
    except (BadSignature, SignatureExpired):
        return None
    if not isinstance(data, dict):
        return None
    uid = data.get("uid")
    return uid if isinstance(uid, int) else None