# define the shape of data returned by an API.
from databases import Base
from sqlalchemy import String, DateTime, ForeignKey
from sqlalchemy.orm import mapped_column, Mapped, relationship
from pydantic import BaseModel, Field, EmailStr, field_validator, AfterValidator
from datetime import datetime, timezone
from typing import Annotated
import bcrypt
from sqlalchemy import String, DateTime, ForeignKey, UniqueConstraint


Email = Annotated[EmailStr, AfterValidator(str.lower)]

class user_create(BaseModel):
    username: str=Field(min_length=3, pattern=r"^\S(?:.*\S)?$",max_length=20)
    email: Email
    password: str=Field(min_length=8, max_length=72)

    @field_validator("password")
    @classmethod
    def c(cls, v: str) -> str:
        if len(v.encode()) > 72:
            raise ValueError("Password is too long")
        return v
    # check about bcrypt max password

class update_username(BaseModel):
    username: str=Field(min_length=3, pattern=r"^\S(?:.*\S)?$", max_length=20)

class change_pass(BaseModel):
    c_password: str=Field(min_length=8, max_length=72)
    n_password: str=Field(min_length=8, max_length=72)

    @field_validator("n_password", "c_password")
    @classmethod
    def c(cls, v: str) -> str:
        if len(v.encode()) > 72:
            raise ValueError("Password is too long")
        return v

class reset(BaseModel):
    email: Email
    password: str=Field(min_length=8, max_length=72)
    code: str = Field(pattern=r"^\d{6}$")

    @field_validator("password")
    @classmethod
    def c(cls, v: str) -> str:
        if len(v.encode()) > 72:
            raise ValueError("Password is too long")
        return v

class verify_one_code(BaseModel):
    email: Email
    code: str = Field(pattern=r"^\d{6}$")


class send_m(BaseModel):
    email: Email

class deletes(BaseModel):
    password: str=Field(min_length=8, max_length=72)

# ghyr zaida hna
    @field_validator("password")
    @classmethod
    def c(cls, v: str) -> str:
        if len(v.encode()) > 72:
            raise ValueError("Password is too long")
        return v


class user_login(BaseModel):
    email: Email
    password: str=Field(min_length=8, max_length=72)

    @field_validator("password")
    @classmethod
    def c(cls, v: str) -> str:
        if len(v.encode()) > 72:
            raise ValueError("Password is too long")
        return v



# define the db

class user(Base):
    __tablename__ = "USERS"
    id: Mapped[int] = mapped_column(primary_key=True)
    token: Mapped[int] = mapped_column(default=0, nullable=False)
    username: Mapped[str] = mapped_column(String(20), unique=True)
    email: Mapped[str] = mapped_column(String(255), unique=True)
    password: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column( DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    # edited_at: Mapped[datetime] = mapped_column( DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=True)
    edited_at: Mapped[datetime | None] = mapped_column( DateTime(timezone=True), onupdate=lambda: datetime.now(timezone.utc), nullable=True)
    posts: Mapped[list["Post"]] = relationship(back_populates="author", cascade="all, delete-orphan",)
    google_id: Mapped[str | None] = mapped_column(String(255), unique=True, nullable=True)
    avatar_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

def hash_pass(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def check_pass(password: str, hashed: str) -> bool:
    if len(password.encode()) > 72:
        return False
    else:
        return bcrypt.checkpw(password.encode(), hashed.encode())

class Post(Base):
    __tablename__ = "POSTS"
    id: Mapped[int] = mapped_column(primary_key=True)
    content: Mapped[str] = mapped_column(String(5000), nullable=False)
    author_id: Mapped[int] = mapped_column(ForeignKey("USERS.id", ondelete="CASCADE"), index=True,)
    created_at: Mapped[datetime] = mapped_column( DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False, index=True)
    edited_at: Mapped[datetime | None] = mapped_column( DateTime(timezone=True), onupdate=lambda: datetime.now(timezone.utc), nullable=True)
    likes: Mapped[list["PostLike"]] = relationship(back_populates="post", cascade="all, delete-orphan")
    comments: Mapped[list["Comment"]] = relationship(back_populates="post", cascade="all, delete-orphan")
    author: Mapped["user"] = relationship(back_populates="posts")

# use jinja2 to use these instead of the functions <h3>{{ post.like_count }} Likes</h3> <p>{{ post.comment_count }} Comments</p>
    @property
    def like_count(self) -> int:
        return len(self.likes)
    
    @property
    def comment_count(self) -> int:
        return len(self.comments)

# In SQLAlchemy, CASCADE means that when a record in one table is deleted, the related records in another table are automatically deleted too.
# ondelete="CASCADE" — deleting a user removes their pending reset; otherwise the FK blocks the delete.
class ResetPassword(Base):
    __tablename__ = "Reset_Pass"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("USERS.id", ondelete="CASCADE"), unique=True)
    hashed: Mapped[str] = mapped_column(String(255)) 
    expires_at: Mapped[datetime] = mapped_column( DateTime(timezone=True), index=True)
    attempts: Mapped[int] = mapped_column(default=0)


class PostLike(Base):
    __tablename__ = "POST_LIKES"
    __table_args__ = (UniqueConstraint("post_id", "user_id", name="uq_post_likes_post_user"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    post_id: Mapped[int] = mapped_column(ForeignKey("POSTS.id", ondelete="CASCADE"),index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("USERS.id", ondelete="CASCADE"),index=True)
    created_at: Mapped[datetime] = mapped_column( DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False, index=True)
    post: Mapped["Post"] = relationship(back_populates="likes")

class Comment(Base):
    __tablename__ = "COMMENTS"

    id: Mapped[int] = mapped_column(primary_key=True)
    post_id: Mapped[int] = mapped_column(ForeignKey("POSTS.id", ondelete="CASCADE"), index=True)
    author_id: Mapped[int] = mapped_column(ForeignKey("USERS.id", ondelete="CASCADE"), index=True,)
    content: Mapped[str] = mapped_column(String(2000), nullable=False)
    created_at: Mapped[datetime] = mapped_column( DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False, index=True)
    post: Mapped["Post"] = relationship(back_populates="comments")
    author: Mapped["user"] = relationship()
    

                                                                                                                                                      