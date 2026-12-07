import hashlib
import secrets
from datetime import datetime, timezone
from fastapi import Depends, Header, HTTPException, Request, status
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy import select
from sqlalchemy.orm import Session

from databases import get_db
from modules.auth.models import InterviewStatus, user
from modules.public_api.models import ApiKey


def hash_api_key(raw_key: str) -> str:
    """Return the hex SHA-256 digest of a raw API key."""
    return hashlib.sha256(raw_key.encode("utf-8")).hexdigest()


def generate_api_key() -> tuple[str, str, str]:
    """Generate a new API key tuple: (raw_key, key_prefix, key_hash)."""
    raw_key = f"fdt_{secrets.token_urlsafe(32)}"
    return raw_key, raw_key[:12], hash_api_key(raw_key)


def rate_limit_by_api_key(request: Request) -> str:
    """Rate limit per API key if present, otherwise fall back to client IP."""
    api_key = request.headers.get("X-API-Key")
    if api_key:
        return f"apikey:{hash_api_key(api_key)}"
    return get_remote_address(request)


public_api_limiter = Limiter(key_func=rate_limit_by_api_key)


def _ensure_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


def get_api_key_user(
    x_api_key: str | None = Header(default=None, alias="X-API-Key"),
    db: Session = Depends(get_db),
) -> user:
    """Authenticate a request via the X-API-Key header and return its owner."""
    if not x_api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing X-API-Key header",
        )

    key_hash = hash_api_key(x_api_key)
    api_key_row = db.execute(
        select(ApiKey).where(ApiKey.key_hash == key_hash)
    ).scalar_one_or_none()

    if api_key_row is None or not api_key_row.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or revoked API key",
        )

    now = datetime.now(timezone.utc)
    if api_key_row.expires_at is not None and _ensure_utc(api_key_row.expires_at) <= now:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="API key has expired",
        )

    owner = db.execute(
        select(user).where(user.id == api_key_row.user_id)
    ).scalar_one_or_none()
    if owner is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="API key owner not found",
        )

    api_key_row.last_used_at = now
    db.commit()
    return owner


def require_api_key_not_failed(
    api_user: user = Depends(get_api_key_user),
) -> user:
    """Prevent read-only (failed interview) users from mutating posts via API key."""
    if api_user.interview_status == InterviewStatus.FAILED.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Read-only mode: pass the verification interview to post or interact.",
        )
    return api_user
