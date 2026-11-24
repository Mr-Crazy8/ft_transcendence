from fastapi import FastAPI
from databases import db_init
from contextlib import asynccontextmanager 
from schemas import user_create, user_login
from router import router as auth
from modules.posts.router import router as posts
from fastapi.staticfiles import StaticFiles
from pathlib import Path


@asynccontextmanager
async def lifespan(app: FastAPI):
    db_init()
    yield

app = FastAPI(lifespan=lifespan)


app.include_router(auth)
app.include_router(posts)

UPLOAD_DIR = Path(__file__).parent / "uploads"  
UPLOAD_AVATAR = UPLOAD_DIR / "avatars"
UPLOAD_AVATAR.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

