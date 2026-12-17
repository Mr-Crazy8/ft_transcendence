import hashlib
import secrets
from datetime import timedelta
from fastapi import Depends, HTTPException, Request, Security, status
from fastapi.security import APIKeyHeader
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy import select
from sqlalchemy.orm import Session

from databases import get_db
from modules.auth.models import User
from modules.interview.verification import assert_user_verified
from modules.public_api.models import ApiKey
from time_utils import ensure_utc, utc_now


MAX_API_KEYS_PER_USER = 5
LAST_USED_UPDATE_INTERVAL = timedelta(minutes=1)

# Declared as a security scheme so /docs shows an "Authorize" button: the key is entered once
# and sent with every request. auto_error=False keeps our own 401 for a missing key.
api_key_header = APIKeyHeader(
    name="X-API-Key",
    scheme_name="ApiKey",
    description="Your API key (starts with `fdt_`). Create one in Settings → API Keys.",
    auto_error=False,
)


def hash_api_key(raw_key: str) -> str:
    """Return the hex SHA-256 digest of a raw API key."""
    return hashlib.sha256(raw_key.encode("utf-8")).hexdigest()


def generate_api_key() -> tuple[str, str, str]:
    """Generate a new API key tuple: (raw_key, key_prefix, key_hash)."""
    raw_key = f"fdt_{secrets.token_urlsafe(32)}"
    return raw_key, raw_key[:12], hash_api_key(raw_key)


def rate_limit_by_api_key(request: Request) -> str:
    """Rate limit per API key owner, so several keys cannot multiply the quota.

    FastAPI resolves dependencies before slowapi's wrapper runs, so by the time this is
    called get_api_key_user() has already checked the key and stored its owner on
    request.state. Without one (no key reached that point), limit by client IP.
    """
    user_id = getattr(request.state, "api_key_user_id", None)
    if user_id is not None:
        return f"apiuser:{user_id}"
    return get_remote_address(request)


public_api_limiter = Limiter(key_func=rate_limit_by_api_key)


def get_api_key_user(
    request: Request,
    x_api_key: str | None = Security(api_key_header),
    db: Session = Depends(get_db),
) -> User:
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

    if api_key_row is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or revoked API key",
        )

    now = utc_now()
    if api_key_row.expires_at is not None and ensure_utc(api_key_row.expires_at) <= now:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="API key has expired",
        )

    owner = db.execute(
        select(User).where(User.id == api_key_row.user_id)
    ).scalar_one_or_none()
    if owner is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="API key owner not found",
        )

    if (
        api_key_row.last_used_at is None
        or now - ensure_utc(api_key_row.last_used_at) >= LAST_USED_UPDATE_INTERVAL
    ):
        api_key_row.last_used_at = now
        db.commit()
    request.state.api_key_user_id = owner.id  # read by rate_limit_by_api_key()
    return owner


def require_api_key_not_failed(
    api_user: User = Depends(get_api_key_user),
) -> User:
    """Require a verified (passed interview) user to mutate posts via API key."""
    return assert_user_verified(api_user)
