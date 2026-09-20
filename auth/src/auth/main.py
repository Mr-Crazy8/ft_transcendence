import os
from dotenv import load_dotenv
from sqlalchemy import create_engine, String, select
from sqlalchemy.orm import sessionmaker, DeclarativeBase, Session, Mapped, mapped_column
from fastapi import FastAPI, Depends
from fastapi.responses import HTMLResponse
from pydantic import BaseModel
from .auth import hash_pass
from  fastapi.middleware.cors import CORSMiddleware


load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is not set re run make")

engine = create_engine ( DATABASE_URL , echo=True, )

SessionLocal = sessionmaker (bind = engine , autoflush=False, autocommit=False,)

class Base(DeclarativeBase):
    pass

def  get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()

# later add hash to password, and mail
class User(Base):
    __tablename__ = "Users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(50), unique=True)
    email: Mapped[str] = mapped_column(String(255), unique=True)
    password: Mapped[str] = mapped_column(String(255), unique=False)

class UserCreate(BaseModel):
    username:str
    email:str
    password:str

# don't rely on this in production Base.metadata.create_all(engine) ☠️
Base.metadata.create_all(engine)
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
# @app.get("/")
@app.get("/", response_class=HTMLResponse)
def root():
    return """
    <!DOCTYPE html>
    <html>
    <head>
        <title>World II</title>
    </head>
    <body>
        <h1>World War III</h1>
    </body>
    </html>
    """

@app.post("/Users")
def create_user(user: UserCreate, db: Session = Depends(get_db),):
    new_user = User(username = user.username, email = user.email, password = hash_pass(user.password))
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return {"id": new_user.id, "username": new_user.username, "email": new_user.email,}

@app.get("/Users")
def get_users(db: Session = Depends(get_db)):
    result = db.execute(select(User))
    users = result.scalars().all()
    return users
# @app.get("/db")
# def test_db(db: Session = Depends(get_db)):
#     result = db.execute(text("SELECT 1"))
#     return {"result": result.scalar()}


# # check if ther user exist
# def User(str) -> bool:
    