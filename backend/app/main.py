from fastapi import FastAPI
from databases import db_init
from contextlib import asynccontextmanager 
from schemas import user_create, user_login

@asynccontextmanager
async def lifespan(app: FastAPI):
    db_init()
    yield

app = FastAPI(lifespan=lifespan)

