import os
from datetime import datetime, timezone

from dotenv import load_dotenv
from sqlalchemy import DateTime, String, create_engine
from sqlalchemy.orm import (DeclarativeBase,Mapped,mapped_column,sessionmaker)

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
    created_at: Mapped[datetime] = mapped_column( DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

# the other db will be class Post or something like the class User 
def init_db():
    Base.metadata.create_all(bind=engine)