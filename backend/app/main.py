from fastapi import FastAPI
from contextlib import asynccontextmanager
from databases import db_init
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from router import router as auth
from modules.posts.router import router as posts
# from .modules.chat.router import router as chat
from fastapi.staticfiles import StaticFiles
from pathlib import Path


@asynccontextmanager
async def lifespan(app: FastAPI):
    db_init()
    yield


app = FastAPI(lifespan=lifespan)

limiter = Limiter(key_func=get_remote_address)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.include_router(auth)
app.include_router(posts)
# app.include_router(chat)

UPLOAD_DIR = Path(__file__).parent / "uploads"                               
UPLOAD_AVATAR = UPLOAD_DIR / "avatars"                                       
UPLOAD_AVATAR.mkdir(parents=True, exist_ok=True)                                                                                                          
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")
                                                                             