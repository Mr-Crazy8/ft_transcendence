from sqlalchemy.orm import Mapped, mapped_column
from app.databases import Base
from sqlalchemy import ForeignKey

# - Mapped[int] gives user_id the Python type int.
# - ForeignKey("USERS.id") points to the id column of the existing USERS table. Use uppercase USERS exactly as declared in your project.
# - nullable=False makes an owner mandatory for every saved interview.
class  InterviewSession(Base):
    __tablename__ = "interview_sessions"
    id: Mapped[int] = mapped_column(primary_key=True)
    udes_id: Mapped[int] = mapped_column(ForeignKey(USERS.id), nullable=False)