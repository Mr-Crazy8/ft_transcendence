"""add bio column to users

Revision ID: 20261206_add_user_bio
Revises: 20261205_merge_heads
"""
from typing import Sequence, Union
from alembic import op

revision: str = "20261206_add_user_bio"
down_revision: Union[str, Sequence[str], None] = "20261205_merge_heads"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute('ALTER TABLE "USERS" ADD COLUMN IF NOT EXISTS bio VARCHAR(200)')


def downgrade() -> None:
    op.execute('ALTER TABLE "USERS" DROP COLUMN IF EXISTS bio')