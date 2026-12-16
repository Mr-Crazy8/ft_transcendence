"""allow only one open interview per user

Revision ID: 20261216_one_open_interview
Revises: 20261215_username_lower_uniq
Create Date: 2026-12-16 12:00:00.000000

Closes any extra open interviews (the newest one stays open), then adds a partial
unique index so two simultaneous starts can never both stay open.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = "20261216_one_open_interview"
down_revision: Union[str, Sequence[str], None] = "20261215_username_lower_uniq"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        UPDATE interview_sessions AS s
        SET status = 'abandoned', finished_at = now()
        WHERE s.status = 'in_progress'
          AND EXISTS (
              SELECT 1 FROM interview_sessions AS newer
              WHERE newer.user_id = s.user_id
                AND newer.status = 'in_progress'
                AND newer.id > s.id
          )
        """
    )
    op.create_index(
        "uq_interview_sessions_one_open",
        "interview_sessions",
        ["user_id"],
        unique=True,
        postgresql_where=sa.text("status = 'in_progress'"),
    )


def downgrade() -> None:
    op.drop_index("uq_interview_sessions_one_open", table_name="interview_sessions")
