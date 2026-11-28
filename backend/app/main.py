import socketio
from fastapi import FastAPI 
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded 
from slowapi.util import get_remote_address

from .databases import db_init
from .socket_manager import sio
from .modules.auth.router import router 
from .modules.chat import socket_handlers
from .modules.chat.router import router as chat_router
from .modules.posts.router import router as posts_router
from .modules.posts import models as posts_models
from .modules.auth import models as auth_models
from .modules.chat import models as chat_models

db_init()

app = FastAPI()

limiter = Limiter(key_func=get_remote_address)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.include_router(router)
app.include_router(chat_router)
app.include_router(posts_router)

socket_app = socketio.ASGIApp(sio, app, socketio_path="/sockets")

