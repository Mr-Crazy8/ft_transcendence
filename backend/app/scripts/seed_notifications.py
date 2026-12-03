#!/usr/bin/env python3
"""Seed chat notifications for existing users.

Usage examples:
  python backend/app/scripts/seed_notifications.py
  TARGET_EMAILS="alice@test.com,bob@test.com" python backend/app/scripts/seed_notifications.py

Env vars:
  TARGET_EMAILS      Comma-separated list of user emails to seed for.
                     Default: alice@test.com,bob@test.com
    NOTIFS_PER_USER    Number of notifications per user.
                                         Default: 3
  MARK_FIRST_READ    true/false, mark the first notification as read per user.
                     Default: true
"""

from __future__ import annotations

import os
import sys
from datetime import datetime
from pathlib import Path


# Allow running from repository root without installing as a package.
APP_DIR = Path(__file__).resolve().parents[1]
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

from sqlalchemy import select  # noqa: E402

from databases import session as SessionDB  # noqa: E402
from modules.auth.models import user as User  # noqa: E402
from modules.chat.models import Notification  # noqa: E402
from modules.chat.service import NotificationService  # noqa: E402
from modules.posts import model as _posts_model  # noqa: F401,E402


def as_bool(value: str | None, default: bool) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def parse_int(value: str | None, default: int) -> int:
    try:
        return int(value) if value is not None else default
    except ValueError:
        return default


def main() -> int:
    target_emails = [
        email.strip().lower()
        for email in os.getenv("TARGET_EMAILS", "alice@test.com,bob@test.com").split(",")
        if email.strip()
    ]
    notifs_per_user = parse_int(os.getenv("NOTIFS_PER_USER"), 3)
    notifs_per_user = max(1, notifs_per_user)
    mark_first_read = as_bool(os.getenv("MARK_FIRST_READ"), True)
    batch = datetime.utcnow().strftime("%Y%m%d%H%M%S")

    templates = [
        "Welcome back! You have new activity in your account.",
        "Someone replied to your latest message.",
        "Your profile was viewed by another member.",
        "A new conversation was started with you.",
        "You have unread messages waiting for you.",
    ]

    db = SessionDB()
    try:
        users = db.scalars(select(User).where(User.email.in_(target_emails))).all()
        if not users:
            print("No matching users found.")
            print("Create users first (example: ./seed_chat.sh) or set TARGET_EMAILS.")
            return 1

        seeded = 0
        skipped = 0
        read_marked = 0

        for u in users:
            created_for_user: list[Notification] = []

            for idx in range(notifs_per_user):
                base = templates[idx % len(templates)]
                content = f"[seed:{batch}] {base} #{idx + 1}"
                existing = db.scalars(
                    select(Notification).where(
                        Notification.user_id == u.id,
                        Notification.content == content,
                    )
                ).first()

                if existing:
                    skipped += 1
                    continue

                notification = NotificationService.create(db, u.id, content)
                created_for_user.append(notification)
                seeded += 1

            if mark_first_read and created_for_user:
                updated = NotificationService.mark_read(db, created_for_user[0].id, u.id)
                if updated is not None:
                    read_marked += 1

            print(
                f"user={u.email} id={u.id} created={len(created_for_user)} "
                f"(requested={notifs_per_user})"
            )

        print(
            f"Done. inserted={seeded} skipped_existing={skipped} "
            f"marked_read={read_marked}"
        )
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
