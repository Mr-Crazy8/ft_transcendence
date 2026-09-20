import os
from dotenv import load_dotenv
from sqlalchemy import create_engine, String, select, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker, DeclarativeBase, Session, Mapped, mapped_column
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.responses import HTMLResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from .auth import hash_pass, verify_pass

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is not set — check auth/.env")

engine = create_engine(DATABASE_URL, echo=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

class Base(DeclarativeBase):
    pass

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

class User(Base):
    __tablename__ = "Users"
    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(50), unique=True)
    email: Mapped[str] = mapped_column(String(255), unique=True)
    password: Mapped[str] = mapped_column(String(255))

class UserCreate(BaseModel):
    username: str
    email: str
    password: str

class UserLogin(BaseModel):
    email: str
    password: str

class UserRead(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    username: str
    email: str

Base.metadata.create_all(engine)

app = FastAPI()

# Allow localhost dev + GitHub Codespaces forwarded URLs
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_origin_regex=r"https://.*\.(app\.github\.dev|githubpreview\.dev)",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/", response_class=HTMLResponse)
def root():
    return "<h1>World War III</h1>"

@app.post("/users", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def create_user(payload: UserCreate, db: Session = Depends(get_db)):
    existing = db.execute(
        select(User).where(or_(User.email == payload.email,
                               User.username == payload.username))
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(409, "Username or email already taken")

    user = User(username=payload.username,
                email=payload.email,
                password=hash_pass(payload.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Username or email already taken")
    db.refresh(user)
    return user

@app.get("/users", response_model=list[UserRead])
def get_users(db: Session = Depends(get_db)):
    return db.execute(select(User)).scalars().all()

@app.post("/auth/login", response_model=UserRead)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    user = db.execute(select(User).where(User.email == payload.email)).scalar_one_or_none()
    if user is None or not verify_pass(payload.password, user.password):
        raise HTTPException(401, "Invalid email or password")
    return user