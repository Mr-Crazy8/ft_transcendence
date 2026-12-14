"""merge heads 169c820f96bf and a631f384a9c7

Revision ID: 20261214_merge_sessions_pair
Revises: 169c820f96bf, a631f384a9c7
Create Date: 2026-12-14

"""
from typing import Sequence, Union

revision: str = "20261214_merge_sessions_pair"
down_revision: Union[str, Sequence[str], None] = ("169c820f96bf", "a631f384a9c7")
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass