import os
from dotenv import load_dotenv
from sqlalchemy import create_engine, String, select, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker, DeclarativeBase, Session, Mapped, mapped_column
from fastapi import FastAPI, Depends, HTTPException, status, Request, Response, Cookie
from fastapi.responses import HTMLResponse, PlainTextResponse
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware
from pydantic import BaseModel, Field, ValidationError
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from .auth import hash_pass, verify_pass
from .crypto import PUBLIC_KEY_PEM, decrypt_envelope
from .session import COOKIE_NAME, MAX_AGE_SECONDS, make_token, read_token

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is not set — check auth/.env")

engine = create_engine(DATABASE_URL, echo=os.getenv("SQL_ECHO") == "1")
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

COOKIE_SECURE = os.getenv("COOKIE_SECURE") == "1"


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


# --- Pydantic schemas -------------------------------------------------------

class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    email: str = Field(max_length=255)
    password: str = Field(min_length=8, max_length=128)


class UserLogin(BaseModel):
    email: str
    password: str


class UserRead(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    username: str
    email: str


class Envelope(BaseModel):
    blob: str


def open_envelope(env: Envelope) -> dict:
    try:
        return decrypt_envelope(env.blob)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=f"invalid envelope: {e}")


def parse_payload(model: type[BaseModel], data: dict) -> BaseModel:
    try:
        return model(**data)
    except ValidationError as e:
        raise HTTPException(status_code=422, detail=e.errors())


# --- Session helpers --------------------------------------------------------

def set_session_cookie(response: Response, user_id: int) -> None:
    response.set_cookie(
        key=COOKIE_NAME,
        value=make_token(user_id),
        max_age=MAX_AGE_SECONDS,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(COOKIE_NAME, path="/")


def get_current_user(
    session: str | None = Cookie(default=None, alias=COOKIE_NAME),
    db: Session = Depends(get_db),
) -> User:
    if not session:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated")
    uid = read_token(session)
    if uid is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired session")
    user = db.get(User, uid)
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User no longer exists")
    return user


# --- App + middleware -------------------------------------------------------

Base.metadata.create_all(engine)

limiter = Limiter(key_func=get_remote_address)

app = FastAPI()
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_origin_regex=r"https://.*\.(app\.github\.dev|githubpreview\.dev)",
    allow_credentials=True,   # required for cookies cross-origin
    allow_methods=["*"],
    allow_headers=["*"],
)

allowed_hosts = os.getenv("ALLOWED_HOSTS", "*").split(",")
app.add_middleware(TrustedHostMiddleware, allowed_hosts=allowed_hosts)


# --- Crypto handshake -------------------------------------------------------

@app.get("/crypto/public-key", response_class=PlainTextResponse)
def get_public_key() -> str:
    return PUBLIC_KEY_PEM


# --- Routes -----------------------------------------------------------------

@app.get("/", response_class=HTMLResponse)
def root():
    return "<h1>World War III</h1>"


@app.post("/users", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def create_user(env: Envelope, db: Session = Depends(get_db)):
    data = open_envelope(env)
    payload: UserCreate = parse_payload(UserCreate, data)  # type: ignore[assignment]

    existing = db.execute(
        select(User).where(
            or_(User.email == payload.email, User.username == payload.username)
        )
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(409, "Username or email already taken")

    user = User(
        username=payload.username,
        email=payload.email,
        password=hash_pass(payload.password),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Username or email already taken")
    db.refresh(user)
    return user


@app.post("/auth/login", response_model=UserRead)
@limiter.limit("5/minute")
def login(
    request: Request,
    response: Response,
    env: Envelope,
    db: Session = Depends(get_db),
):
    data = open_envelope(env)
    payload: UserLogin = parse_payload(UserLogin, data)  # type: ignore[assignment]

    user = db.execute(
        select(User).where(User.email == payload.email)
    ).scalar_one_or_none()
    if user is None or not verify_pass(payload.password, user.password):
        raise HTTPException(401, "Invalid email or password")

    set_session_cookie(response, user.id)
    return user


@app.post("/auth/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response):
    clear_session_cookie(response)


@app.get("/auth/me", response_model=UserRead)
def me(user: User = Depends(get_current_user)):
    return user


@app.get("/users", response_model=list[UserRead])
def get_users(_: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.execute(select(User)).scalars().all()