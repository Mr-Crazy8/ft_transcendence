#!/usr/bin/env bash
#
# seed_chat.sh — securely seed realistic, logic-consistent mock data into Verity
# (verified users across all 4 expertise fields, unverified/failed read-only test
# accounts, friendships, posts, nested comments, post/comment likes, direct chat
# threads with read receipts, and matching notifications), then verify the main
# chat pair (USER_A <-> USER_B) against the live API.
#
# Security & integrity guarantees:
#   - No hardcoded default passwords: SEED_PASSWORD (8-72 bytes) is required.
#   - Secrets are never passed in CLI argv (sent via inherited env / 0600 temp files).
#   - Refuses to target non-localhost URLs unless ALLOW_REMOTE_SEED=1 is set, and
#     never disables TLS verification (-k) for non-localhost hosts.
#   - Enforces all domain invariants: unverified/failed accounts have ZERO posts,
#     comments, likes, friendships, conversations, or messages; every verified
#     account has a matching passed InterviewSession; conversations set
#     (user_low_id, user_high_id) so the API reuses them without duplicates.
#
# Safe to run multiple times (idempotent).
#
# Usage (from the repo root while `make` is up):
#   SEED_PASSWORD='your-dev-password' ./seed_chat.sh
#
# Optional env overrides:
#   API=https://localhost:8443
#   APP_URL=https://localhost:8443
#   MARK_PASSED=1            # 0 keeps USER_A/USER_B unverified (read-only) if newly created
#   CURL_INSECURE=1          # localhost only (mkcert self-signed cert)
#   ALLOW_REMOTE_SEED=0      # set to 1 only if intentionally seeding a non-local stack
#   USER_A_NAME=alice USER_A_EMAIL=alice@test.com USER_A_EXPERTISE=engineering
#   USER_B_NAME=bob   USER_B_EMAIL=bob@test.com   USER_B_EXPERTISE=product
#   USER_A_PASSWORD=... USER_B_PASSWORD=...  # default to SEED_PASSWORD
#
set -euo pipefail
umask 077

API="${API:-https://localhost:8443}"
APP_URL="${APP_URL:-https://localhost:8443}"
MARK_PASSED="${MARK_PASSED:-1}"
ALLOW_REMOTE_SEED="${ALLOW_REMOTE_SEED:-0}"

USER_A_NAME="${USER_A_NAME:-alice}"
USER_A_EMAIL="${USER_A_EMAIL:-alice@test.com}"
USER_A_EXPERTISE="${USER_A_EXPERTISE:-engineering}"

USER_B_NAME="${USER_B_NAME:-bob}"
USER_B_EMAIL="${USER_B_EMAIL:-bob@test.com}"
USER_B_EXPERTISE="${USER_B_EXPERTISE:-product}"

SEED_PASSWORD="${SEED_PASSWORD:-}"
USER_A_PASSWORD="${USER_A_PASSWORD:-$SEED_PASSWORD}"
USER_B_PASSWORD="${USER_B_PASSWORD:-$SEED_PASSWORD}"

TMP_DIR="$(mktemp -d)"
TMP_BODY="$TMP_DIR/body"
TMP_REQ="$TMP_DIR/req"
TMP_CURL_CFG="$TMP_DIR/curl.cfg"
trap 'rm -rf "$TMP_DIR"' EXIT INT TERM

die() { echo "ERROR: $*" >&2; exit 1; }

command -v python3 >/dev/null 2>&1 || die "python3 is required on the host"
command -v curl >/dev/null 2>&1 || die "curl is required on the host"

# Validate passwords (8-72 UTF-8 bytes) without exposing them in process argv.
validate_password() {
    local var_name="$1"
    PW_VALUE="${!var_name}" python3 - "$var_name" <<'PY'
import os, sys

name = sys.argv[1]
pw = os.environ.get("PW_VALUE", "")
if not pw:
    sys.exit(f"ERROR: {name} is required (set SEED_PASSWORD with 8-72 bytes; no default password is hardcoded).")
raw = pw.encode("utf-8")
if len(pw) < 8:
    sys.exit(f"ERROR: {name} must be at least 8 characters.")
if len(raw) > 72:
    sys.exit(f"ERROR: {name} must be at most 72 UTF-8 bytes (bcrypt limit).")
if "\x00" in pw:
    sys.exit(f"ERROR: {name} must not contain NUL bytes.")
PY
}

validate_password SEED_PASSWORD
validate_password USER_A_PASSWORD
validate_password USER_B_PASSWORD

# Validate username and expertise inputs against backend schema rules.
validate_user_inputs() {
    python3 - "$1" "$2" "$3" "$4" <<'PY'
import re, sys

label, username, email, expertise = sys.argv[1:5]
if not re.fullmatch(r"[a-zA-Z0-9_-]{3,20}", username):
    sys.exit(f"ERROR: {label}_NAME must be 3-20 chars matching [a-zA-Z0-9_-].")
if "@" not in email or len(email) > 255 or any(c.isspace() for c in email):
    sys.exit(f"ERROR: {label}_EMAIL must be a valid email address.")
if expertise not in ("engineering", "product", "datascience", "business"):
    sys.exit(f"ERROR: {label}_EXPERTISE must be one of: engineering, product, datascience, business.")
PY
}

validate_user_inputs USER_A "$USER_A_NAME" "$USER_A_EMAIL" "$USER_A_EXPERTISE"
validate_user_inputs USER_B "$USER_B_NAME" "$USER_B_EMAIL" "$USER_B_EXPERTISE"

# Guard against accidentally seeding remote/production hosts or disabling TLS verification remotely.
IS_LOCAL_API=$(python3 - "$API" <<'PY'
import sys
from urllib.parse import urlparse

parsed = urlparse(sys.argv[1])
if parsed.scheme not in ("http", "https") or not parsed.hostname:
    sys.exit("ERROR: API must be a valid http:// or https:// URL.")
is_local = parsed.hostname in ("localhost", "127.0.0.1", "::1")
print("1" if is_local else "0")
PY
)

if [ "$IS_LOCAL_API" != "1" ] && [ "$ALLOW_REMOTE_SEED" != "1" ]; then
    die "refusing to seed non-local API ($API). Set ALLOW_REMOTE_SEED=1 only if you really intend this."
fi

CURL=(curl -sS)
if [ "$IS_LOCAL_API" = "1" ]; then
    if [ "${CURL_INSECURE:-1}" = "1" ]; then
        CURL+=(-k)
    fi
else
    if [ "${CURL_INSECURE:-0}" = "1" ]; then
        die "refusing to disable TLS verification (CURL_INSECURE=1) for non-local API ($API)."
    fi
fi

# Locate docker compose file.
COMPOSE_FILE=""
for f in docker-compose.yml docker-compose.yaml docker_compose.yml compose.yml compose.yaml; do
    if [ -f "$f" ]; then
        COMPOSE_FILE="$f"
        break
    fi
done
[ -n "$COMPOSE_FILE" ] || die "no docker compose file found in $(pwd); run this script from the repo root."
command -v docker >/dev/null 2>&1 || die "docker is required to seed the database inside the backend container."

# Extract a top-level field from a JSON object on stdin.
json_get() {
    python3 -c '
import sys, json
try:
    v = json.load(sys.stdin).get(sys.argv[1], "")
except Exception:
    v = ""
print("" if v is None else (str(v).lower() if isinstance(v, bool) else v))
' "$1"
}

# request METHOD PATH [USE_REQ_FILE] [TOKEN_ENV_VAR] -> prints HTTP code, body goes to $TMP_BODY
# Request bodies and Bearer tokens are passed via 0600 temp files, never in curl argv.
request() {
    local method="$1" path="$2" use_req="${3:-0}" token_var="${4:-}" code
    local args=(-o "$TMP_BODY" -w '%{http_code}' -X "$method" "$API$path")
    if [ "$use_req" = "1" ]; then
        args+=(-H 'Content-Type: application/json' --data-binary @"$TMP_REQ")
    fi
    if [ -n "$token_var" ]; then
        local tok="${!token_var}"
        printf 'header = "Authorization: Bearer %s"\n' "$tok" > "$TMP_CURL_CFG"
        args+=(-K "$TMP_CURL_CFG")
    fi
    if ! code=$("${CURL[@]}" "${args[@]}"); then
        rm -f "$TMP_CURL_CFG"
        die "cannot reach $API$path (is the stack up? try API=http://localhost:8000)"
    fi
    rm -f "$TMP_CURL_CFG"
    printf '%s' "$code"
}

login() {
    local email="$1" pass_var="$2" code token
    LOGIN_EMAIL="$email" LOGIN_PASS="${!pass_var}" python3 - > "$TMP_REQ" <<'PY'
import json, os
print(json.dumps({
    "email": os.environ["LOGIN_EMAIL"],
    "password": os.environ["LOGIN_PASS"],
}))
PY
    code=$(request POST /auth/login 1)
    rm -f "$TMP_REQ"
    case "$code" in
        200) ;;
        401) die "login $email: wrong email or password (does an existing account have a different password?)" ;;
        429) die "login $email rate-limited (5/minute). Wait a minute and re-run." ;;
        *)   die "login $email failed (HTTP $code): $(cat "$TMP_BODY")" ;;
    esac
    if [ "$(json_get requires_2fa < "$TMP_BODY")" = "true" ]; then
        die "login $email requires 2FA; use a test account without 2FA"
    fi
    token=$(json_get access_token < "$TMP_BODY")
    [ -n "$token" ] || die "login $email: no access_token in response"
    printf '%s' "$token"
}

whoami_line() {
    local token_var="$1" code
    code=$(request GET /auth/me 0 "$token_var")
    [ "$code" = 200 ] || die "/auth/me failed (HTTP $code): $(cat "$TMP_BODY")"
    printf '%s %s' "$(json_get id < "$TMP_BODY")" "$(json_get username < "$TMP_BODY")"
}

echo "API: $API"
echo "Seeding database via $COMPOSE_FILE (backend container)..."

# Export configuration for `docker compose exec -e VAR` (no secret values in argv).
export SEED_PASSWORD USER_A_PASSWORD USER_B_PASSWORD MARK_PASSED
export USER_A_NAME USER_A_EMAIL USER_A_EXPERTISE
export USER_B_NAME USER_B_EMAIL USER_B_EXPERTISE

docker compose -f "$COMPOSE_FILE" exec -T \
    -e SEED_PASSWORD \
    -e USER_A_PASSWORD \
    -e USER_B_PASSWORD \
    -e MARK_PASSED \
    -e USER_A_NAME \
    -e USER_A_EMAIL \
    -e USER_A_EXPERTISE \
    -e USER_B_NAME \
    -e USER_B_EMAIL \
    -e USER_B_EXPERTISE \
    backend python - <<'PY'
from __future__ import annotations

import os
import sys
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, or_, select

import main  # noqa: F401  loads every ORM model so SQLAlchemy resolves relationships
from databases import session as SessionDB
from modules.auth.functions import hash_pass
from modules.auth.models import InterviewStatus, User
from modules.chat.models import (
    Conversation,
    ConversationParticipant,
    Message,
    MessageRead,
    Notification,
)
from modules.friends.models import Friendships
from modules.interview.failure_service import record_failure, record_pass
from modules.interview.models import InterviewSession
from modules.interview.verification import is_user_verified
from modules.posts.model import Comment, CommentLike, Post, PostLike

NOW = datetime.now(timezone.utc)


def ago(*, days: int = 0, hours: int = 0, minutes: int = 0) -> datetime:
    return NOW - timedelta(days=days, hours=hours, minutes=minutes)


def ensure_user(
    db,
    *,
    username: str,
    email: str,
    password: str,
    expertise: str,
    bio: str,
    days_old: int,
    target_status: str,
    force_pass: bool = False,
) -> tuple[User | None, bool]:
    uname = username.strip().lower()
    mail = email.strip().lower()
    existing = db.scalars(
        select(User).where(
            or_(func.lower(User.email) == mail, func.lower(User.username) == uname)
        )
    ).first()

    created = False
    if existing is not None:
        if existing.username.lower() != uname or existing.email.lower() != mail:
            print(f"[users] skipping '{uname}': username or email already belongs to another account")
            return None, False
        user = existing
        if not user.expertise:
            user.expertise = expertise
        if not user.bio:
            user.bio = bio
    else:
        user = User(
            username=uname,
            email=mail,
            password=hash_pass(password),
            expertise=expertise,
            bio=bio,
            interview_status=InterviewStatus.UNVERIFIED.value,
            created_at=ago(days=days_old),
        )
        db.add(user)
        db.flush()
        created = True

    # Apply target verification state without breaking manually overridden accounts
    # (unless force_pass is set for USER_A/USER_B with MARK_PASSED=1).
    if target_status == InterviewStatus.PASSED.value:
        should_pass = created or force_pass or user.interview_status == InterviewStatus.PASSED.value
        if should_pass:
            passed_sess = db.scalar(
                select(InterviewSession.id).where(
                    InterviewSession.user_id == user.id,
                    InterviewSession.status == InterviewStatus.PASSED.value,
                ).limit(1)
            )
            if passed_sess is None:
                finished = max(user.created_at + timedelta(minutes=20), ago(days=max(0, days_old - 1)))
                if finished > NOW:
                    finished = NOW
                started = finished - timedelta(minutes=12)
                if started < user.created_at:
                    started = user.created_at
                db.add(
                    InterviewSession(
                        user_id=user.id,
                        field=user.expertise or expertise,
                        status=InterviewStatus.PASSED.value,
                        started_at=started,
                        finished_at=finished,
                    )
                )
                db.flush()
            record_pass(db, user.id, expertise=user.expertise or expertise)
            db.refresh(user)
    elif target_status == InterviewStatus.FAILED.value:
        if created or (user.interview_status == InterviewStatus.FAILED.value and user.interview_fail_count == 0):
            failed_sess = db.scalar(
                select(InterviewSession.id).where(
                    InterviewSession.user_id == user.id,
                    InterviewSession.status == InterviewStatus.FAILED.value,
                ).limit(1)
            )
            if failed_sess is None:
                finished = ago(hours=2)
                started = finished - timedelta(minutes=10)
                if started < user.created_at:
                    started = user.created_at
                db.add(
                    InterviewSession(
                        user_id=user.id,
                        field=user.expertise or expertise,
                        status=InterviewStatus.FAILED.value,
                        started_at=started,
                        finished_at=finished,
                    )
                )
                db.flush()
            record_failure(
                db,
                user.id,
                reason="Answers lacked concrete metrics and trade-off analysis for the product scenario.",
                now=ago(hours=2),
            )
            db.refresh(user)
    elif target_status == InterviewStatus.UNVERIFIED.value:
        # Leave newly created user as unverified; do not overwrite existing accounts.
        db.commit()

    return user, created


def get_or_create_conversation(db, u1: User, u2: User, created_at: datetime) -> Conversation:
    low_id, high_id = sorted((u1.id, u2.id))
    conv = db.scalar(
        select(Conversation).where(
            Conversation.user_low_id == low_id,
            Conversation.user_high_id == high_id,
        )
    )
    if conv is not None:
        return conv

    # Also check legacy rows that might have NULL pair columns.
    legacy_id = db.scalar(
        select(ConversationParticipant.conversation_id)
        .where(ConversationParticipant.user_id.in_([low_id, high_id]))
        .group_by(ConversationParticipant.conversation_id)
        .having(func.count(ConversationParticipant.conversation_id) == 2)
    )
    if legacy_id is not None:
        conv = db.get(Conversation, legacy_id)
        if conv is not None:
            conv.user_low_id = low_id
            conv.user_high_id = high_id
            db.flush()
            return conv

    conv = Conversation(
        user_low_id=low_id,
        user_high_id=high_id,
        created_at=created_at,
        updated_at=created_at,
    )
    db.add(conv)
    db.flush()
    db.add_all(
        [
            ConversationParticipant(conversation_id=conv.id, user_id=u1.id),
            ConversationParticipant(conversation_id=conv.id, user_id=u2.id),
        ]
    )
    db.flush()
    return conv


def run() -> int:
    seed_pw = os.environ["SEED_PASSWORD"]
    pw_a = os.environ["USER_A_PASSWORD"]
    pw_b = os.environ["USER_B_PASSWORD"]
    mark_passed = os.environ.get("MARK_PASSED", "1") == "1"

    u_a_name = os.environ["USER_A_NAME"].strip().lower()
    u_a_email = os.environ["USER_A_EMAIL"].strip().lower()
    u_a_exp = os.environ["USER_A_EXPERTISE"].strip().lower()

    u_b_name = os.environ["USER_B_NAME"].strip().lower()
    u_b_email = os.environ["USER_B_EMAIL"].strip().lower()
    u_b_exp = os.environ["USER_B_EXPERTISE"].strip().lower()

    if u_a_name == u_b_name or u_a_email == u_b_email:
        raise SystemExit("ERROR: USER_A and USER_B must have distinct usernames and emails.")

    ab_status = InterviewStatus.PASSED.value if mark_passed else InterviewStatus.UNVERIFIED.value

    user_specs = [
        # Primary chat test pair (aliases "A" and "B" map to USER_A and USER_B)
        ("A", u_a_name, u_a_email, pw_a, u_a_exp, 20, ab_status, mark_passed,
         "Staff backend engineer focused on distributed systems, Postgres internals, and high-throughput APIs."),
        ("B", u_b_name, u_b_email, pw_b, u_b_exp, 18, ab_status, mark_passed,
         "Product manager building B2B developer tools, onboarding flows, and self-serve activation."),
        # Additional verified community members across all 4 expertise domains
        ("claire", "claire", "claire@verity.dev", seed_pw, "datascience", 16, InterviewStatus.PASSED.value, False,
         "Applied ML scientist working on ranking, experimentation, and probability calibration."),
        ("david", "david", "david@verity.dev", seed_pw, "engineering", 15, InterviewStatus.PASSED.value, False,
         "Database & infrastructure engineer obsessed with query plans and zero-downtime migrations."),
        ("elena", "elena", "elena@verity.dev", seed_pw, "business", 14, InterviewStatus.PASSED.value, False,
         "Strategy & operations lead helping technical teams align roadmaps with measurable outcomes."),
        ("farid", "farid", "farid@verity.dev", seed_pw, "engineering", 12, InterviewStatus.PASSED.value, False,
         "Backend & systems engineer writing Python, Go, and resilient async services."),
        ("grace", "grace", "grace@verity.dev", seed_pw, "product", 11, InterviewStatus.PASSED.value, False,
         "Product lead specializing in user discovery, activation, and low-latency UX."),
        ("hassan", "hassan", "hassan@verity.dev", seed_pw, "datascience", 10, InterviewStatus.PASSED.value, False,
         "Data scientist focused on causal inference, A/B testing, and time-series forecasting."),
        ("ines", "ines", "ines@verity.dev", seed_pw, "engineering", 9, InterviewStatus.PASSED.value, False,
         "Frontend architect building accessible design systems, RTL layouts, and real-time apps."),
        ("marcus", "marcus", "marcus@verity.dev", seed_pw, "business", 8, InterviewStatus.PASSED.value, False,
         "Finance & GTM strategist partnering with engineering and product on unit economics."),
        # Read-only test accounts (unverified & failed) — MUST have zero social activity
        ("newbie", "newbie", "newbie@verity.dev", seed_pw, "engineering", 3, InterviewStatus.UNVERIFIED.value, False,
         "New member preparing for the Verity engineering verification interview."),
        ("retry_user", "retry_user", "retry@verity.dev", seed_pw, "product", 4, InterviewStatus.FAILED.value, False,
         "Product candidate reviewing case study feedback before retaking the verification interview."),
    ]

    db = SessionDB()
    try:
        users: dict[str, User] = {}
        created_users = 0
        for key, uname, mail, pw, exp, days_old, status_val, force_pass, bio in user_specs:
            # Skip extra user if its username/email collides with custom USER_A/USER_B.
            if key not in ("A", "B") and (uname in (u_a_name, u_b_name) or mail in (u_a_email, u_b_email)):
                continue
            user, created = ensure_user(
                db,
                username=uname,
                email=mail,
                password=pw,
                expertise=exp,
                bio=bio,
                days_old=days_old,
                target_status=status_val,
                force_pass=force_pass,
            )
            if user is not None:
                users[key] = user
                if created:
                    created_users += 1

        verified_keys = {k for k, u in users.items() if is_user_verified(u)}
        unverified_keys = {k for k, u in users.items() if not is_user_verified(u)}
        print(
            f"[users] seeded={len(users)} created={created_users} "
            f"verified={len(verified_keys)} read_only={len(unverified_keys)}"
        )

        # ------------------------------------------------------------------
        # 1. Friendships (strictly between verified users)
        # ------------------------------------------------------------------
        friendship_specs = [
            ("A", "B", "accepted", 14),
            ("A", "claire", "accepted", 12),
            ("A", "david", "accepted", 11),
            ("A", "ines", "accepted", 7),
            ("farid", "A", "pending", 2),
            ("grace", "A", "pending", 1),
            ("A", "marcus", "pending", 1),
            ("B", "elena", "accepted", 10),
            ("B", "grace", "accepted", 8),
            ("hassan", "B", "pending", 2),
            ("claire", "hassan", "accepted", 9),
            ("david", "farid", "accepted", 8),
            ("elena", "marcus", "accepted", 6),
            ("ines", "marcus", "accepted", 5),
        ]
        friendships_created = 0
        active_friendships: list[tuple[str, str, str, datetime]] = []

        for req_k, rec_k, fstatus, days_ago in friendship_specs:
            if req_k not in verified_keys or rec_k not in verified_keys:
                continue
            req, rec = users[req_k], users[rec_k]
            if req.id == rec.id:
                continue
            low_id, high_id = sorted((req.id, rec.id))
            ts = max(ago(days=days_ago), req.created_at + timedelta(hours=1), rec.created_at + timedelta(hours=1))
            if ts > NOW:
                ts = NOW
            existing = db.scalars(
                select(Friendships).where(
                    func.least(Friendships.requester_id, Friendships.receiver_id) == low_id,
                    func.greatest(Friendships.requester_id, Friendships.receiver_id) == high_id,
                )
            ).first()
            if existing is None:
                db.add(
                    Friendships(
                        requester_id=req.id,
                        receiver_id=rec.id,
                        status=fstatus,
                        created_at=ts,
                        updated_at=ts,
                    )
                )
                friendships_created += 1
            active_friendships.append((req_k, rec_k, fstatus, ts))
        db.commit()
        print(f"[friendships] created={friendships_created}")

        # ------------------------------------------------------------------
        # 2. Posts, nested comments/replies, post likes, comment likes
        #    (strictly authored and interacted with by verified users)
        # ------------------------------------------------------------------
        # Each comment tuple: (comment_key, author_key, parent_comment_key_or_None, hours_ago, text, [liker_keys])
        post_specs = [
            {
                "author": "A",
                "hours_ago": 96,
                "content": (
                    "Just wrapped up a System Design mock interview on Verity. "
                    "Breaking down read/write ratios and cache invalidation upfront made the whole 45 minutes flow smoothly."
                ),
                "likes": ["B", "claire", "david", "farid", "ines"],
                "comments": [
                    ("c1", "B", None, 92, "Capacity estimation in the first 5 minutes always sets the tone.", ["A", "david"]),
                    ("c2", "david", None, 88, "Did you go with write-through or write-aside caching for that scenario?", ["A"]),
                    ("c3", "A", "c2", 86, "Write-aside with short TTLs plus event-driven invalidation on mutations.", ["david", "farid"]),
                ],
            },
            {
                "author": "B",
                "hours_ago": 72,
                "content": (
                    "For PM case interviews, I stopped using rigid 5-step frameworks and started anchoring on one core user pain point. "
                    "My answers immediately sounded more authentic and structured."
                ),
                "likes": ["A", "grace", "elena", "marcus"],
                "comments": [
                    ("c1", "grace", None, 68, "Frameworks are great training wheels, but they fall flat when they sound rehearsed.", ["B", "elena"]),
                    ("c2", "B", "c1", 65, "Exactly—starting from the user's actual workflow keeps trade-offs grounded.", ["grace"]),
                ],
            },
            {
                "author": "claire",
                "hours_ago": 60,
                "content": (
                    "Data Science interview tip: always explain precision vs recall in business impact terms, not just formulas. "
                    "Calibration and product sense matter just as much as AUC."
                ),
                "likes": ["A", "hassan", "elena", "grace"],
                "comments": [
                    ("c1", "hassan", None, 56, "Framing false positives vs false negatives in revenue or user trust terms is huge.", ["claire", "A"]),
                    ("c2", "elena", "c1", 52, "That's what leadership looks for in real launches too.", ["claire", "hassan"]),
                ],
            },
            {
                "author": "david",
                "hours_ago": 48,
                "content": (
                    "Before optimizing a slow SQL query, run EXPLAIN (ANALYZE, BUFFERS). "
                    "Nine times out of ten it's a missing composite index or an unexpected sequential scan."
                ),
                "likes": ["A", "farid", "claire", "hassan"],
                "comments": [
                    ("c1", "farid", None, 44, "Caught an N+1 query hiding behind an ORM relationship yesterday using that.", ["david", "A"]),
                    ("c2", "A", "c1", 40, "Enabling pg_stat_statements in staging catches these before production too.", ["david", "farid"]),
                ],
            },
            {
                "author": "elena",
                "hours_ago": 36,
                "content": (
                    "When preparing executive summaries or behavioral answers, lead with the decision and measurable outcome first. "
                    "Keep background context to two sentences max."
                ),
                "likes": ["B", "marcus", "grace", "A"],
                "comments": [
                    ("c1", "marcus", None, 32, "BLUF (Bottom Line Up Front) works every time in both interviews and board reviews.", ["elena"]),
                ],
            },
            {
                "author": "farid",
                "hours_ago": 28,
                "content": (
                    "AsyncIO gotcha worth remembering: a single blocking HTTP call inside an async endpoint stalls the entire event loop. "
                    "Use an async client or offload blocking I/O to a worker thread."
                ),
                "likes": ["A", "david", "ines"],
                "comments": [
                    ("c1", "ines", None, 24, "Same idea on the frontend—long main-thread tasks freeze typing indicators and animations.", ["farid", "A"]),
                ],
            },
            {
                "author": "grace",
                "hours_ago": 20,
                "content": (
                    "User-facing latency under 100ms feels instant; anything over 1s breaks flow. "
                    "Performance isn't just an engineering concern—it's a core product feature."
                ),
                "likes": ["B", "ines", "A", "elena"],
                "comments": [
                    ("c1", "B", None, 16, "Pairing optimistic UI with clean rollback states is a game changer for perceived speed.", ["grace", "ines"]),
                ],
            },
            {
                "author": "hassan",
                "hours_ago": 14,
                "content": (
                    "A/B test sanity check: always test for sample ratio mismatch (SRM) before celebrating conversion lifts. "
                    "An SRM check catches instrumentation bugs early."
                ),
                "likes": ["claire", "B", "marcus"],
                "comments": [
                    ("c1", "claire", None, 11, "Saved our team from shipping a broken experiment twice last quarter.", ["hassan"]),
                ],
            },
            {
                "author": "ines",
                "hours_ago": 9,
                "content": (
                    "Accessibility and RTL support are ten times easier when built in from day one. "
                    "Logical CSS properties (ms-, me-, text-start) eliminate most mirroring bugs automatically."
                ),
                "likes": ["A", "grace", "david"],
                "comments": [
                    ("c1", "A", None, 6, "Centralizing all UI copy in i18n from the start also prevents untranslated edge cases.", ["ines"]),
                ],
            },
            {
                "author": "marcus",
                "hours_ago": 4,
                "content": (
                    "Unit economics conversations with engineering go much smoother when framed as cost per active workflow "
                    "rather than raw monthly infrastructure spend."
                ),
                "likes": ["elena", "B", "A"],
                "comments": [],
            },
        ]

        posts_created = 0
        post_likes_created = 0
        comments_created = 0
        comment_likes_created = 0

        # Track real events so notifications stay 100% consistent with seeded records.
        notif_events: list[tuple[str, str, bool, datetime]] = []

        for spec in post_specs:
            author_k = spec["author"]
            if author_k not in verified_keys:
                continue
            author = users[author_k]
            post_ts = max(ago(hours=spec["hours_ago"]), author.created_at + timedelta(hours=1))
            if post_ts > NOW:
                post_ts = NOW

            post = db.scalars(
                select(Post).where(Post.author_id == author.id, Post.content == spec["content"])
            ).first()
            if post is None:
                post = Post(author_id=author.id, content=spec["content"], created_at=post_ts)
                db.add(post)
                db.flush()
                posts_created += 1

            for idx, liker_k in enumerate(spec["likes"]):
                if liker_k not in verified_keys:
                    continue
                liker = users[liker_k]
                like_ts = min(NOW, max(post.created_at + timedelta(minutes=15 * (idx + 1)), liker.created_at + timedelta(minutes=5)))
                existing_like = db.scalars(
                    select(PostLike).where(PostLike.post_id == post.id, PostLike.user_id == liker.id)
                ).first()
                if existing_like is None:
                    db.add(PostLike(post_id=post.id, user_id=liker.id, created_at=like_ts))
                    post_likes_created += 1
                if liker.id != author.id:
                    notif_events.append((author_k, f"{liker.username} liked your post", True, like_ts))

            comment_map: dict[str, Comment] = {}
            for c_key, c_author_k, parent_k, c_hours_ago, c_text, c_likers in spec["comments"]:
                if c_author_k not in verified_keys:
                    continue
                parent_comment = comment_map.get(parent_k) if parent_k is not None else None
                if parent_k is not None and parent_comment is None:
                    continue
                c_author = users[c_author_k]
                min_ts = max(post.created_at + timedelta(minutes=10), c_author.created_at + timedelta(minutes=5))
                if parent_comment is not None:
                    min_ts = max(min_ts, parent_comment.created_at + timedelta(minutes=10))
                c_ts = min(NOW, max(ago(hours=c_hours_ago), min_ts))

                comment = db.scalars(
                    select(Comment).where(
                        Comment.post_id == post.id,
                        Comment.author_id == c_author.id,
                        Comment.content == c_text,
                    )
                ).first()
                if comment is None:
                    comment = Comment(
                        post_id=post.id,
                        author_id=c_author.id,
                        parent_id=parent_comment.id if parent_comment is not None else None,
                        content=c_text,
                        created_at=c_ts,
                    )
                    db.add(comment)
                    db.flush()
                    comments_created += 1
                comment_map[c_key] = comment

                if parent_comment is not None:
                    parent_owner_k = next((k for k, u in users.items() if u.id == parent_comment.author_id), None)
                    if parent_owner_k and parent_comment.author_id != c_author.id:
                        notif_events.append((parent_owner_k, f"{c_author.username} replied to your comment", False, c_ts))
                elif author.id != c_author.id:
                    notif_events.append((author_k, f"{c_author.username} commented on your post", True, c_ts))

                for cl_idx, cl_k in enumerate(c_likers):
                    if cl_k not in verified_keys:
                        continue
                    cl_user = users[cl_k]
                    cl_ts = min(NOW, max(comment.created_at + timedelta(minutes=5 * (cl_idx + 1)), cl_user.created_at + timedelta(minutes=5)))
                    existing_cl = db.scalars(
                        select(CommentLike).where(
                            CommentLike.comment_id == comment.id,
                            CommentLike.user_id == cl_user.id,
                        )
                    ).first()
                    if existing_cl is None:
                        db.add(CommentLike(comment_id=comment.id, user_id=cl_user.id, created_at=cl_ts))
                        comment_likes_created += 1
                    if cl_user.id != c_author.id:
                        notif_events.append((c_author_k, f"{cl_user.username} liked your comment", True, cl_ts))

        db.commit()
        print(
            f"[posts] posts={posts_created} post_likes={post_likes_created} "
            f"comments={comments_created} comment_likes={comment_likes_created}"
        )

        # ------------------------------------------------------------------
        # 3. Direct Conversations, Messages, and Read Receipts
        #    (strictly between verified users, with user_low_id < user_high_id)
        # ------------------------------------------------------------------
        threads = [
            (
                "A",
                "B",
                [
                    ("A", 180, True, "Hey! Saw your post on PM frameworks—really liked the point about anchoring on one user pain."),
                    ("B", 165, True, "Thanks! Happy to walk through a sample prompt together if you're prepping product sense."),
                    ("A", 150, True, "That would be awesome. How does tomorrow at 4pm look?"),
                    ("B", 35, False, "4pm works great for me. I'll bring two B2B SaaS prompts."),
                ],
            ),
            (
                "A",
                "claire",
                [
                    ("claire", 300, True, "Congrats on finishing the System Design mock!"),
                    ("A", 285, True, "Thank you! Still brushing up on consistent hashing and sharding strategies."),
                    ("claire", 25, False, "I can share my notes on consistent hashing and read replicas if you'd like."),
                ],
            ),
            (
                "A",
                "david",
                [
                    ("david", 420, True, "Are you using SQLAlchemy 2.0 style selects across the backend?"),
                    ("A", 400, True, "Yep, db.scalars(select(...)) everywhere—way cleaner than legacy Query."),
                    ("david", 380, True, "Agreed, and paired with EXPLAIN ANALYZE it makes tuning straightforward."),
                ],
            ),
            (
                "A",
                "ines",
                [
                    ("ines", 210, True, "We're refactoring the notification drawer to support RTL cleanly."),
                    ("A", 195, True, "Nice! Logical properties like ms-/me- and text-start make a huge difference."),
                    ("ines", 20, False, "PR is almost ready—I'll ping you so we can test Arabic and French layouts."),
                ],
            ),
            (
                "B",
                "elena",
                [
                    ("elena", 240, True, "Do you have a quick template for structuring metrics questions?"),
                    ("B", 220, True, "Start with the North Star, then guardrail metrics, then counter-metrics."),
                    ("elena", 15, False, "Got it, thank you! Going to practice that tonight."),
                ],
            ),
            (
                "B",
                "grace",
                [
                    ("grace", 190, True, "Loved your point about cutting optional fields in onboarding."),
                    ("B", 175, True, "Progressive profiling after the first 'aha' moment almost always wins."),
                ],
            ),
            (
                "claire",
                "hassan",
                [
                    ("hassan", 140, True, "Did you try the Data Science verification interview yet?"),
                    ("claire", 125, True, "Yes! The A/B testing and calibration prompts felt very realistic."),
                ],
            ),
            (
                "david",
                "farid",
                [
                    ("farid", 110, True, "Up for a peer mock on backend concurrency and Postgres locking this Thursday?"),
                    ("david", 90, False, "Count me in—Thursday afternoon works for me."),
                ],
            ),
            (
                "elena",
                "marcus",
                [
                    ("marcus", 130, True, "Thanks for sharing the executive summary checklist earlier."),
                    ("elena", 40, False, "Anytime! Let me know if you want to review the Q3 unit-economics deck together."),
                ],
            ),
        ]

        convs_seeded = 0
        msgs_created = 0
        reads_created = 0

        for u1_k, u2_k, messages in threads:
            if u1_k not in verified_keys or u2_k not in verified_keys:
                continue
            u1, u2 = users[u1_k], users[u2_k]
            if u1.id == u2.id:
                continue

            earliest_mins = max(m[1] for m in messages) if messages else 60
            conv_created = max(
                ago(minutes=earliest_mins + 30),
                u1.created_at + timedelta(minutes=5),
                u2.created_at + timedelta(minutes=5),
            )
            if conv_created > NOW:
                conv_created = NOW

            conv = get_or_create_conversation(db, u1, u2, conv_created)
            convs_seeded += 1
            latest_ts = conv.updated_at

            # Ensure chronological order (oldest -> newest)
            for sender_k, mins_ago, is_read, text in sorted(messages, key=lambda m: m[1], reverse=True):
                sender = users[sender_k]
                recipient_k = u2_k if sender_k == u1_k else u1_k
                recipient = users[recipient_k]
                msg_ts = min(NOW, max(ago(minutes=mins_ago), conv.created_at + timedelta(minutes=1)))

                msg = db.scalars(
                    select(Message).where(
                        Message.conversation_id == conv.id,
                        Message.sender_id == sender.id,
                        Message.content == text,
                    )
                ).first()
                if msg is None:
                    msg = Message(
                        conversation_id=conv.id,
                        sender_id=sender.id,
                        content=text,
                        is_read=is_read,
                        created_at=msg_ts,
                    )
                    db.add(msg)
                    db.flush()
                    msgs_created += 1

                if is_read:
                    existing_read = db.get(MessageRead, (msg.id, recipient.id))
                    if existing_read is None:
                        db.add(
                            MessageRead(
                                message_id=msg.id,
                                user_id=recipient.id,
                                read_at=min(NOW, msg.created_at + timedelta(minutes=1)),
                            )
                        )
                        reads_created += 1
                else:
                    notif_events.append((recipient_k, f"{sender.username} sent you a new message", False, msg.created_at))

                if latest_ts is None or msg.created_at > latest_ts:
                    latest_ts = msg.created_at

            if latest_ts is not None:
                conv.updated_at = latest_ts

        db.commit()
        print(f"[chat] conversations={convs_seeded} messages_created={msgs_created} read_receipts_created={reads_created}")

        # ------------------------------------------------------------------
        # 4. Notifications (strictly derived from real seeded state)
        # ------------------------------------------------------------------
        for req_k, rec_k, fstatus, ts in active_friendships:
            req, rec = users[req_k], users[rec_k]
            if fstatus == "pending":
                notif_events.append((rec_k, f"{req.username} sent you a friend request", False, ts))
            elif fstatus == "accepted":
                notif_events.append((req_k, f"{rec.username} accepted your friend request", True, ts))

        for k in verified_keys:
            u = users[k]
            notif_events.append(
                (k, f"You passed your {u.expertise} verification interview!", True, min(NOW, u.created_at + timedelta(hours=1)))
            )

        notifs_created = 0
        for target_k, content, is_read, ts in notif_events:
            if target_k not in verified_keys:
                continue
            target = users[target_k]
            existing_n = db.scalars(
                select(Notification).where(
                    Notification.user_id == target.id,
                    Notification.content == content,
                )
            ).first()
            if existing_n is None:
                db.add(
                    Notification(
                        user_id=target.id,
                        content=content,
                        is_read=is_read,
                        created_at=min(NOW, ts),
                    )
                )
                notifs_created += 1

        db.commit()
        print(f"[notifications] created={notifs_created}")

        # ------------------------------------------------------------------
        # 5. Post-seed invariant audit (fail loud if any logic gap exists)
        # ------------------------------------------------------------------
        unverified_ids = [users[k].id for k in unverified_keys]
        if unverified_ids:
            checks = [
                ("posts", db.scalar(select(func.count(Post.id)).where(Post.author_id.in_(unverified_ids)))),
                ("comments", db.scalar(select(func.count(Comment.id)).where(Comment.author_id.in_(unverified_ids)))),
                ("post_likes", db.scalar(select(func.count(PostLike.id)).where(PostLike.user_id.in_(unverified_ids)))),
                ("comment_likes", db.scalar(select(func.count(CommentLike.id)).where(CommentLike.user_id.in_(unverified_ids)))),
                ("messages", db.scalar(select(func.count(Message.id)).where(Message.sender_id.in_(unverified_ids)))),
                ("conversations", db.scalar(select(func.count(ConversationParticipant.id)).where(ConversationParticipant.user_id.in_(unverified_ids)))),
                ("friendships", db.scalar(select(func.count(Friendships.id)).where(
                    or_(Friendships.requester_id.in_(unverified_ids), Friendships.receiver_id.in_(unverified_ids))
                ))),
            ]
            violations = [f"{name}={count}" for name, count in checks if (count or 0) > 0]
            if violations:
                raise SystemExit(f"INVARIANT VIOLATION: unverified seeded user(s) have social records: {', '.join(violations)}")

        for k in verified_keys:
            u = users[k]
            has_pass = db.scalar(
                select(InterviewSession.id).where(
                    InterviewSession.user_id == u.id,
                    InterviewSession.status == InterviewStatus.PASSED.value,
                ).limit(1)
            )
            if has_pass is None:
                raise SystemExit(f"INVARIANT VIOLATION: verified user '{u.username}' is missing a passed InterviewSession")

        print("[audit] all verification, friendship, post, comment, and chat invariants passed.")
        return 0
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


raise SystemExit(run())
PY

# Verify live API authentication and conversation endpoint for USER_A & USER_B
# (only 2 /auth/login calls -> well within the 5/minute rate limit).
TOKEN_A=$(login "$USER_A_EMAIL" USER_A_PASSWORD)
TOKEN_B=$(login "$USER_B_EMAIL" USER_B_PASSWORD)

read -r ID_A REAL_A <<<"$(whoami_line TOKEN_A)"
read -r ID_B REAL_B <<<"$(whoami_line TOKEN_B)"
[ -n "$ID_A" ] && [ -n "$ID_B" ] || die "could not read user ids from /auth/me"
[ "$ID_A" != "$ID_B" ] || die "both logins resolve to the same user (id $ID_A); use two different emails"

CONV_ID=""
if [ "$MARK_PASSED" = "1" ]; then
    printf '{"recipient_id":%s}\n' "$ID_B" > "$TMP_REQ"
    CODE=$(request POST /chat/conversations 1 TOKEN_A)
    rm -f "$TMP_REQ"
    case "$CODE" in
        200|201)
            CONV_ID=$(json_get id < "$TMP_BODY")
            [ -n "$CONV_ID" ] || die "create conversation: no id in response"
            ;;
        403)
            die "create conversation refused (HTTP 403): $REAL_A is in read-only mode. Run: ./change-interview-status.sh $REAL_A passed"
            ;;
        *)
            die "create conversation failed (HTTP $CODE): $(cat "$TMP_BODY")"
            ;;
    esac
fi

echo
echo "Done."
echo "  Verified accounts (use your SEED_PASSWORD; passwords are not echoed):"
echo "    A: $REAL_A (id $ID_A)  email: $USER_A_EMAIL  expertise: $USER_A_EXPERTISE"
echo "    B: $REAL_B (id $ID_B)  email: $USER_B_EMAIL  expertise: $USER_B_EXPERTISE"
echo "    + community peers: claire, david, elena, farid, grace, hassan, ines, marcus (@verity.dev)"
echo "  Read-only test accounts (zero posts/comments/likes/friends/chats):"
echo "    unverified: newbie@verity.dev"
echo "    failed:     retry@verity.dev (active 24h retake cooldown)"
if [ -n "$CONV_ID" ]; then
    echo "  Primary conversation id: $CONV_ID"
    echo
    echo "Test in the browser (two ISOLATED sessions, e.g. a normal and a private window):"
    echo "  1) normal window   $APP_URL/login  -> $USER_A_EMAIL"
    echo "  2) private window  $APP_URL/login  -> $USER_B_EMAIL"
    echo "  3) both: open $APP_URL/messages?conversation=$CONV_ID"
    echo "     type in A's window -> B's shows \"$REAL_A is typing\" (dots); send -> it disappears"
else
    echo "  MARK_PASSED=0: skipped conversation creation (USER_A/USER_B left unverified if newly created)."
fi
