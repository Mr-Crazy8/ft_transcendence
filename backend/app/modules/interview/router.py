from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.modules.auth.session import get_current_user
from app.databases import get_db
from app.schemas import user as User
from . import SessionOut, StartSessionRequest


router = APIRouter(prefix= "/interview", tags=["Interview"])
 @router.post("/sessions", response_model=SessionOut, status_code=status.HTTP_201_CREATED)
 def create_session(
    payload: StartSessionRequest,
     db:Session = Depends(get_db),
     current_user: User = Depends(get_current_user),
    ):
    return service.start_session(db, current_user.id, payload.field)
    