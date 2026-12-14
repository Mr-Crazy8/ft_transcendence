from fastapi import Response, Depends, HTTPException, Header, status
from sqlalchemy.orm import Session
from modules.auth.models import user
from modules.interview.verification import assert_user_verified
from databases import get_db, session as SessionLocal
from l_env import COOKIE_SECURE
from modules.auth.tokens import decode_token, ac_token
from datetime import datetime, timezone, timedelta
from sqlalchemy import delete
from sqlalchemy.orm import Session
from l_env import COOKIE_SECURE
from modules.auth.models import user, UserSession
from modules.auth.tokens import ac_token, REFRESH_TTL, REFRESH_MAX_AGE

# def read_token(token: str) -> int | None:
#     payload = decode_token(token, "access")
#     if payload is None:
#         return None
#     uid = int(payload["sub"])
#     tv = payload["tv"]
#     if db_user is None or db_user.token != tv or not _session_ok(db, uid, payload.get("sid")):
#         return None
#     db = SessionLocal()
#     try:
#         db_user = db.get(user, uid)
#         if db_user is None or db_user.token != tv:
#             return None
#         return uid
#     finally:
#         db.close()

def read_token_with_session(token: str) -> tuple[int, str | None] | None:
    payload = decode_token(token, "access")
    if payload is None:
        return None
    uid = int(payload["sub"])
    tv = payload["tv"]
    sid = payload.get("sid")
    db = SessionLocal()
    try:
        db_user = db.get(user, uid)
        if db_user is None or db_user.token != tv or not _session_ok(db, uid, sid):
            return None
        return uid, sid
    finally:
        db.close()


def read_token(token: str) -> int | None:
    res = read_token_with_session(token)
    return res[0] if res is not None else None

# def get_current_user(authorization: str | None = Header(None), db: Session = Depends(get_db)) -> user:
#     if not authorization or not authorization.startswith("Bearer "):
#         raise HTTPException(status_code=401, detail="Not authenticated")
#     token = authorization.removeprefix("Bearer ")
#     payload = decode_token(token, "access")
#     if payload is None:
#         raise HTTPException(status_code=401, detail="Invalid or expired token")
#     uid = int(payload["sub"])
#     tv = payload["tv"]
#     if db_user.token != tv:
#         raise HTTPException(status_code=401, detail="Session revoked")
#     if not _session_ok(db, uid, payload.get("sid")):
#         raise HTTPException(status_code=401, detail="Session revoked")
#     db_user = db.get(user, uid)
#     if db_user is None:
#         raise HTTPException(status_code=401, detail="User no longer exists")
#     if db_user.token != tv:
#         raise HTTPException(status_code=401, detail="Session revoked")
#     return db_user

def get_current_user(authorization: str | None = Header(None), db: Session = Depends(get_db)) -> user:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    payload = decode_token(authorization.removeprefix("Bearer "), "access")
    if payload is None:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    uid = int(payload["sub"])
    db_user = db.get(user, uid)
    if db_user is None:
        raise HTTPException(status_code=401, detail="User no longer exists")
    if db_user.token != payload["tv"] or not _session_ok(db, uid, payload.get("sid")):
        raise HTTPException(status_code=401, detail="Session revoked")
    return db_user



def get_optional_user(authorization: str | None = Header(None), db: Session = Depends(get_db)) -> user | None:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    payload = decode_token(authorization.removeprefix("Bearer "), "access")
    if payload is None:
        return None
    db_user = db.get(user, int(payload["sub"]))
    if db_user is None or db_user.token != payload["tv"] or not _session_ok(db, db_user.id, payload.get("sid")):
        return None
    return db_user


def require_not_failed(current_user: user = Depends(get_current_user)) -> user:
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


def set_refresh_cookie(resp, db_user: user, sess: UserSession) -> None:
    token = ac_token(db_user.id, db_user.token, cr=False, sid=sess.id, rv=sess.refresh_ver)
    resp.set_cookie("refresh", token, max_age=REFRESH_MAX_AGE, httponly=True,
                    secure=COOKIE_SECURE, samesite="lax", path="/auth")


def start_session(db: Session, resp, db_user: user) -> str:
    now = _now()
    db.execute(delete(UserSession).where(UserSession.expires_at < now))
    sess = UserSession(user_id=db_user.id, expires_at=now + REFRESH_TTL)
    db.add(sess)
    db.commit()
    db.refresh(sess)
    set_refresh_cookie(resp, db_user, sess)
    return ac_token(db_user.id, db_user.token, cr=True, sid=sess.id)


def rotate_session(db: Session, resp, db_user: user, sid: str, rv: int) -> str | None:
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