from fastapi import FastAPI
from databases import db_init
from contextlib import asynccontextmanager 
from schemas import user_create, user_login
from router import router as auth

from fastapi.middleware.cors import CORSMiddleware


@asynccontextmanager
async def lifespan(app: FastAPI):
    db_init()
    yield

app = FastAPI(lifespan=lifespan)
# 👈 1. ADD MIDDLEWARE FIRST
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://crispy-fortnight-jv5wr7q9xvxf56q7-5173.app.github.dev"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 👈 2. INCLUDE ROUTER SECOND
app.include_router(auth)