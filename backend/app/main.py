from fastapi import FastAPI
from databases import db_init
from contextlib import asynccontextmanager 
from schemas import user_create, user_login
from router import router as auth
from modules.posts.router import router as posts
#from modules.chat.router import router as chat

@asynccontextmanager
async def lifespan(app: FastAPI):
    db_init()
    yield

app = FastAPI(lifespan=lifespan)


app.include_router(auth)
app.include_router(posts)
#app.include_router(chat)
