from fastapi import APIRouter, Cookie, Response, Depends, HTTPException
from databases import get_db
from schemas import user , user_create, user_login, check_pass, hash_pass
from sqlalchemy.orm import Session
from sqlalchemy import select, or_
from sqlalchemy.exc import IntegrityError
from modules.auth.session import set_session_cookie, get_current_user
 
router = APIRouter(prefix="/auth", tags=["auth"])

@router.post("/login")
async def login( payload: user_login, response: Response, db:Session = Depends(get_db)):
    # pass
    # later add password in a secure way
    check = db.execute(select(user).where(user.email == payload.email, )).scalar_one_or_none()
    if check is None or not check_pass(payload.password,check.password):
        raise HTTPException(status_code=409, detail="Invalid email or password")
    set_session_cookie(response, check.id)

    return True    

@router.post("/register", status_code=201)
async def register(data: user_create, db: Session = Depends(get_db)):
    # pass
    seeing = db.execute(select(user).where(or_(user.email == data.email, user.username == data.username))).scalar_one_or_none()
    if seeing:
        raise HTTPException(status_code=409, detail="Username or email already taken")

    new_user = user( email=data.email, username=data.username,password=hash_pass(data.password),)

    db.add(new_user)
    try:
        db.commit()
    except IntegrityError:
        raise HTTPException(status_code=409, detail="Username or email already taken")
    
    db.refresh(new_user)
    # return { "id": new_user.id, "username": new_user.username, "email": new_user.email, "created_at": new_user.created_at,}
    return True
    # return user


@router.get("/logout")
async def logout(response: Response):
    response.delete_cookie("Session", path="/")

    
@router.get("/me", status_code=200)
async def me(current_user: user = Depends(get_current_user)):
    return {"id": current_user.id, "username": current_user.username, "email":current_user.email}

