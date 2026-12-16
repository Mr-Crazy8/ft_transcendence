from collections.abc import Iterator
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from fastapi import Depends, Header, HTTPException, Request, Response, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session
from databases import get_db, session as SessionLocal
from l_env import COOKIE_SECURE
from modules.auth.models import UserSession, User
from modules.auth.tokens import REFRESH_MAX_AGE, REFRESH_TTL, ac_token, decode_token
from modules.interview.verification import assert_user_verified

def read_token_with_session(token: str) -> tuple[int, str | None] | None:
    payload = decode_token(token, "access")
    if payload is None:
        return None
    uid = int(payload["sub"])
    tv = payload["tv"]
    sid = payload.get("sid")
    db = SessionLocal()
    try:
        db_user = db.get(User, uid)
        if db_user is None or db_user.token != tv or not _session_ok(db, uid, sid):
            return None
        return uid, sid
    finally:
        db.close()


def read_token(token: str) -> int | None:
    res = read_token_with_session(token)
    return res[0] if res is not None else None

def get_current_user(
    request: Request,
    authorization: str | None = Header(None),
    db: Session = Depends(get_db),
) -> User:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    payload = decode_token(authorization.removeprefix("Bearer "), "access")
    if payload is None:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    uid = int(payload["sub"])
    db_user = db.get(User, uid)
    if db_user is None:
        raise HTTPException(status_code=401, detail="User no longer exists")
    if db_user.token != payload["tv"] or not _session_ok(db, uid, payload.get("sid")):
        raise HTTPException(status_code=401, detail="Session revoked")
    request.state.authenticated_user_id = db_user.id
    return db_user



def get_optional_user(authorization: str | None = Header(None), db: Session = Depends(get_db)) -> User | None:
    if authorization is None:
        return None  # real guest
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Invalid authorization header")
    payload = decode_token(authorization.removeprefix("Bearer "), "access")
    if payload is None:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    db_user = db.get(User, int(payload["sub"]))
    if db_user is None or db_user.token != payload["tv"] or not _session_ok(db, db_user.id, payload.get("sid")):
        raise HTTPException(status_code=401, detail="Session revoked")
    return db_user


def require_not_failed(current_user: User = Depends(get_current_user)) -> User:
    return assert_user_verified(current_user)

def delete_session(response: Response) -> None:
    response.delete_cookie("refresh", path="/auth", secure=COOKIE_SECURE, httponly=True, samesite="lax")
   
def set_refresh_cookie_simple(resp, user_id: int, token_v: int) -> None:
    resp.set_cookie("refresh", ac_token(user_id, token_v, cr=False), max_age=60 * 60 * 12, httponly=True, secure=COOKIE_SECURE, samesite="lax", path="/auth")


GRACE = timedelta(seconds=10)  # how long the previous refresh version stays valid


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _aware(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def set_refresh_cookie(resp, db_user: User, sess: UserSession) -> None:
    token = ac_token(db_user.id, db_user.token, cr=False, sid=sess.id, rv=sess.refresh_ver)
    resp.set_cookie("refresh", token, max_age=REFRESH_MAX_AGE, httponly=True,
                    secure=COOKIE_SECURE, samesite="lax", path="/auth")


@contextmanager
def lock_user(
    db: Session, user_id: int, token_version: int | None = None, detail: str = "Session revoked"
) -> Iterator[User]:
    """Lock the user row and reload it, so what was checked before is still true.

    Pass the token version the caller's checks were based on: if a password change,
    reset or 2FA switch bumped it meanwhile, this answers 401 instead of going on with
    stale data. Commit inside the block to keep changes; leaving it any other way rolls
    back, so the lock is never held while the response is being sent.
    """
    try:
        user = db.execute(
            select(User)
            .where(User.id == user_id)
            .with_for_update(key_share=True)  # does not block inserts that reference the user
            .execution_options(populate_existing=True)
        ).scalar_one_or_none()
        if user is None or (token_version is not None and user.token != token_version):
            raise HTTPException(status_code=401, detail=detail)
        yield user
    finally:
        db.rollback()  # no-op after a commit


def start_session(db: Session, resp, db_user: User) -> str:
    """Create a session and commit. Call it inside lock_user() for an existing account."""
    now = _now()
    db.execute(delete(UserSession).where(UserSession.expires_at < now))
    sess = UserSession(user_id=db_user.id, expires_at=now + REFRESH_TTL)
    db.add(sess)
    db.flush()
    # Built before the commit: afterwards db_user would reload and could pick up a newer token version.
    set_refresh_cookie(resp, db_user, sess)
    access = ac_token(db_user.id, db_user.token, cr=True, sid=sess.id)
    db.commit()
    return access


def rotate_session(db: Session, resp, db_user: User, sid: str, rv: int) -> str | None:
    now = _now()
    sess = db.get(UserSession, sid, with_for_update=True)
    if sess is None or sess.user_id != db_user.id or _aware(sess.expires_at) < now:
        return None

    if rv == sess.refresh_ver:
        sess.prev_ver = sess.refresh_ver
        sess.refresh_ver += 1
        sess.rotated_at = now
    elif (rv == sess.prev_ver and sess.rotated_at is not None
          and now - _aware(sess.rotated_at) <= GRACE):
        pass
    else:
        db.delete(sess)
        db.commit()
        return None

    sess.expires_at = now + REFRESH_TTL
    db.commit()
    set_refresh_cookie(resp, db_user, sess)
    return ac_token(db_user.id, db_user.token, cr=True, sid=sess.id)


def revoke_all_sessions(db: Session, user_id: int) -> None:
    db.execute(delete(UserSession).where(UserSession.user_id == user_id))


def _session_ok(db: Session, uid: int, sid: str | None) -> bool:
    if not sid:
        return False
    sess = db.get(UserSession, sid)
    return sess is not None and sess.user_id == uid