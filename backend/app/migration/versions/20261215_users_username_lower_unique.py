"""enforce case-insensitive unique usernames

Revision ID: 20261215_username_lower_uniq
Revises: 20261214_merge_sessions_pair
Create Date: 2026-12-15 13:30:00.000000

Normalizes any pre-existing mixed-case usernames in "USERS" to lowercase (after
deterministically disambiguating any case-only clashes so the oldest account
keeps the base name) and adds a functional unique index on lower(username) so
concurrent registrations or renames differing only by case are rejected at the
database level.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = "20261215_username_lower_uniq"
down_revision: Union[str, Sequence[str], None] = "20261214_merge_sessions_pair"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Disambiguate any pre-existing case-only username clashes before lowercasing.
    # The lowest user id in each case-insensitive group keeps the base username;
    # later colliding rows receive a unique "_<id>" suffix within the 20-char limit.
    op.execute(
        """
        DO $$
        DECLARE
            rec RECORD;
            base TEXT;
            suffix TEXT;
            candidate TEXT;
            counter INT;
        BEGIN
            FOR rec IN
                SELECT id, lower(username) AS lower_name
                FROM (
                    SELECT id,
                           username,
                           ROW_NUMBER() OVER (PARTITION BY lower(username) ORDER BY id) AS rn
                    FROM "USERS"
                ) ranked
                WHERE rn > 1
                ORDER BY id
            LOOP
                counter := 1;
                LOOP
                    suffix := '_' || rec.id::text || CASE WHEN counter > 1 THEN '_' || counter::text ELSE '' END;
                    base := left(rec.lower_name, GREATEST(1, 20 - length(suffix)));
                    candidate := base || suffix;
                    EXIT WHEN NOT EXISTS (
                        SELECT 1 FROM "USERS" WHERE lower(username) = candidate AND id <> rec.id
                    );
                    counter := counter + 1;
                END LOOP;
                UPDATE "USERS" SET username = candidate WHERE id = rec.id;
            END LOOP;
        END $$;
        """
    )

    op.execute(
        """
        UPDATE "USERS"
        SET username = lower(username)
        WHERE username <> lower(username)
        """
    )

    op.create_index(
        "uq_users_username_lower",
        "USERS",
        [sa.text("lower(username)")],
        unique=True,
    )


def downgrade() -> None:
    # Lowercased usernames and disambiguated clashes are not restored.
    op.drop_index("uq_users_username_lower", table_name="USERS")
