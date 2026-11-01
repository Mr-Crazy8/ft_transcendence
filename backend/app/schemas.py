# define the shape of data returned by an API.
from databases import Base
from sqlalchemy import String, DateTime, ForeignKey
from sqlalchemy.orm import mapped_column, Mapped, relationship
from pydantic import BaseModel, Field, EmailStr
from datetime import datetime, timezone
import bcrypt


class user_create(BaseModel):
    username: str=Field(min_length=3, max_length=20)
    email: EmailStr =Field(max_length=255)
    password: str=Field(min_length=8, max_length=255)

class user_login(BaseModel):
    email: EmailStr
    password: str


# define the db

class user(Base):
    __tablename__ = "USERS"
    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(20), unique=True)
    email: Mapped[str] = mapped_column(String(255), unique=True)
    password: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column( DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    edited_at: Mapped[datetime] = mapped_column( DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=True)
    posts: Mapped[list["Post"]] = relationship(back_populates="author", cascade="all, delete-orphan",)

def hash_pass(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def check_pass(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())

class Post(Base):
    __tablename__ = "POSTS"
    id: Mapped[int] = mapped_column(primary_key=True)
    content: Mapped[str] = mapped_column(String(5000), nullable=False)
    author_id: Mapped[int] = mapped_column(ForeignKey("USERS.id", ondelete="CASCADE"), index=True,)
    created_at: Mapped[datetime] = mapped_column( DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    edited_at: Mapped[datetime] = mapped_column( DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=True)
    author: Mapped["user"] = relationship(back_populates="posts")