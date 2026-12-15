from sqlalchemy.orm import Session
from fastapi import HTTPException
from sqlalchemy import select, update
from modules.auth.models import User, ResetPassword
from datetime import timezone, datetime
import bcrypt

MAX_PASSWORD_BYTES = 72
RESET_CODE_MAX_ATTEMPTS = 10

# this is a checker for codes
def Checker(db: Session, email: str, code: str):
    bad = HTTPException(status_code=400, detail="Invalid")
    found = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
    if found is None:
        raise bad
    updated = db.execute(
        update(ResetPassword)
        .where(
            ResetPassword.user_id == found.id,
            ResetPassword.attempts < RESET_CODE_MAX_ATTEMPTS,
        )
        .values(attempts=ResetPassword.attempts + 1)
        .returning(ResetPassword.id, ResetPassword.hashed, ResetPassword.expires_at)
    ).first()
    if updated is None:
        raise bad
    db.commit()
    expires_at = (
        updated.expires_at
        if updated.expires_at.tzinfo
        else updated.expires_at.replace(tzinfo=timezone.utc)
    )
    if expires_at < datetime.now(timezone.utc):
        raise bad
    if not check_pass(code, updated.hashed):
        raise bad
    row = db.get(ResetPassword, updated.id)
    if row is None:
        raise bad
    return found, row

def hash_pass(password: str) -> str:
    p = password.encode()
    if len(p) > MAX_PASSWORD_BYTES:
        raise HTTPException(status_code=400, detail="Password too long")
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def check_pass(password: str, hashed: str) -> bool:
    p = password.encode()
    if len(p) > MAX_PASSWORD_BYTES:
        return False
    try:
        return bcrypt.checkpw(password.encode(), hashed.encode())
    except ValueError:
        return False