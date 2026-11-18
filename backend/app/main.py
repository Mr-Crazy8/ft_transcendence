# import os

import socketio
from fastapi import FastAPI, status, Depends, Request, Response
from fastapi.responses import HTMLResponse
from .database import init_db, get_db
from app.modules.auth.sessions import make_token
from app.modules.auth.schemas import UserCreate, UserLogin, UserRead
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session
from .modules.auth.crypt import Envelope
from .modules.auth.sessions import get_current_user
from .modules.auth.router import router
from app.socket_manager import sio, sio_app
from app.modules.chat import socket_handlers
from app.modules.chat.router import router as chat_router



from .socket_manager import sio
from .modules.chat import socket_handlers
from .modules.chat.router import router as chat_router


init_db()

app = FastAPI()


limiter = Limiter(key_func=get_remote_address)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.include_router(router)
app.include_router(chat_router)


socket_app = socketio.ASGIApp(sio, app, socketio_path="/sockets")

