import os
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from dotenv import load_dotenv
from fastapi import Response, Cookie, Depends, HTTPException, status
from sqlalchemy.orm import Session
# from fastapi import HTTPException
# from fastapi import status
from schemas import user
from databases import get_db
from l_env import SECRET_KEY


# load_dotenv()

# SECRET_KEY = os.getenv("SESSION_SECRET")
# if not SECRET_KEY:
#     raise RuntimeError("SESSION_SECRET is not set -- check backend/.env")

TIME = 60*60*24*7 # 7d

_serializer = URLSafeTimedSerializer(SECRET_KEY, salt="Session") #it has a major faillure

def make_token(user_id:int, token: int) -> str:
    return _serializer.dumps({"uid": user_id, "tv":token})


def set_session_cookie(response: Response, user_id: int, token: int) -> None:
    response.set_cookie(
        key="Session",
        value=make_token(user_id, token),
        max_age=TIME,
        httponly=True,
        secure=True, #https only
        samesite="none",
        path="/"
    )


def read_token(token: str) -> tuple[int, int] | None:
    try:
        data = _serializer.loads(token, max_age=TIME)
    except (BadSignature, SignatureExpired):
        return None
    if not isinstance(data, dict):
        return None
    uid = data.get("uid")
    tv = data.get("tv")
    if isinstance(uid, int) and isinstance(tv, int):
        return uid, tv
    return None

def get_current_user(session: str | None = Cookie(default=None, alias="Session"), db: Session = Depends(get_db)) -> user:
    if not session:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated")
    x = read_token(session)
    if x is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired session")
    uid , tv = x
    # if uid is None:
        # raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired session")
    db_user = db.get(user, uid)
    if db_user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User no longer exists")
    if db_user.token != tv:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired session")
    return db_user

def delete_session(response: Response) -> None:
    response.delete_cookie(key="Session", path="/", secure=True, httponly=True, samesite="none")
