from fastapi import APIRouter, Depends, Request, status
from rate_limit import limiter
from sqlalchemy.orm import Session
from modules.auth.session import get_current_user
from databases import get_db
from modules.auth.models import user as User
from modules.interview.schemas import (
   InterviewStatusOut,
   SessionOut,
   StartSessionRequest,
   SubmitAnswerRequest,
   SessionResultOut,
)
from modules.interview import service
from modules.interview.failure_service import get_interview_status
import asyncio
import json
from contextlib import aclosing

from fastapi.responses import StreamingResponse
from modules.interview.ai_service import stream_feedback 
#check this ;


router = APIRouter(prefix="/interview", tags=["Interview"])

@router.get("/sessions/{session_id}/feedback/stream")
@limiter.limit("3/minute")
def feedback_stream(
    request: Request,
    session_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        field, qa_pairs = service.get_feedback_input(db, current_user.id, session_id)
    finally:
        db.close()

    async def events():
        try:
            async with asyncio.timeout(25), aclosing(stream_feedback(field, qa_pairs)) as chunks:
                async for text in chunks:
                    yield f"event: delta\ndata: {json.dumps({'text': text})}\n\n"
        except Exception:
            yield 'event: error\ndata: {"message":"AI feedback is unavailable. Your answers are saved."}\n\n'
        else:
            yield "event: done\ndata: {}\n\n"

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )


@router.get("/status", response_model=InterviewStatusOut)
def read_interview_status(current_user: User = Depends(get_current_user)):
   return get_interview_status(current_user)


@router.post("/sessions", response_model=SessionOut, status_code=status.HTTP_201_CREATED)
@limiter.limit("5/minute")
def create_session(
   request: Request,
   payload: StartSessionRequest,
   db:Session = Depends(get_db),
   current_user: User = Depends(get_current_user),
):
   return service.start_session(db, current_user.id, payload.field)

@router.get("/sessions/{session_id}", response_model=SessionOut)
def read_session(
   session_id: int,
   db: Session = Depends(get_db),
   current_user: User = Depends(get_current_user),
):
   return service.get_session(db, current_user.id, session_id)

@router.post("/sessions/{session_id}/answers", response_model=SessionResultOut)
@limiter.limit("10/minute")
def save_answer(
   request: Request,
   session_id: int,
   payload: SubmitAnswerRequest,
   db: Session = Depends(get_db),
   current_user: User = Depends(get_current_user),
):
   return service.submit_answer(
      db=db,
      user_id=current_user.id,
      session_id=session_id,
      question_id=payload.question_id,
      answer_text=payload.answer_text,
   )