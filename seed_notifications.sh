#!/usr/bin/env bash
# Seed notifications for existing users using backend FastAPI models/services.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ -n "${BACKEND_PY:-}" ]; then
    PYTHON_BIN="$BACKEND_PY"
elif [ -x "$ROOT_DIR/backend/venv/bin/python" ]; then
    PYTHON_BIN="$ROOT_DIR/backend/venv/bin/python"
else
    PYTHON_BIN="python3"
fi

echo "Using Python: $PYTHON_BIN"
echo "TARGET_EMAILS=${TARGET_EMAILS:-alice@test.com,bob@test.com}"
echo "NOTIFS_PER_USER=${NOTIFS_PER_USER:-100}"
echo "MARK_FIRST_READ=${MARK_FIRST_READ:-true}"

"$PYTHON_BIN" "$ROOT_DIR/backend/app/scripts/seed_notifications.py"
