#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
VENV_DIR="$BACKEND_DIR/venv"

START_DB=true
RUN_SERVER=true

for arg in "$@"; do
  case "$arg" in
    --no-db)
      START_DB=false
      ;;
    --setup-only)
      RUN_SERVER=false
      ;;
    -h|--help)
      cat <<'HELP'
Usage: ./scripts/bootstrap_backend.sh [options]

Options:
  --no-db       Skip `make db`
  --setup-only  Stop after setup + migration (do not run server)
  -h, --help    Show this help
HELP
      exit 0
      ;;
    *)
      echo "Unknown option: $arg"
      exit 1
      ;;
  esac
done

if [[ ! -f "$BACKEND_DIR/.env" ]]; then
  if [[ -f "$BACKEND_DIR/.env.example" ]]; then
    cp "$BACKEND_DIR/.env.example" "$BACKEND_DIR/.env"
    echo "Created backend/.env from backend/.env.example."
    echo "Edit backend/.env with your real values, then re-run this script."
    exit 0
  fi
  echo "Missing backend/.env and no backend/.env.example found."
  exit 1
fi

if [[ "$START_DB" == true ]]; then
  echo "Starting database/nginx via make db..."
  (cd "$ROOT_DIR" && make db)
fi

if [[ ! -d "$VENV_DIR" ]]; then
  echo "Creating virtual environment..."
  python3 -m venv "$VENV_DIR"
fi

# shellcheck disable=SC1091
source "$VENV_DIR/bin/activate"

python -m pip install --upgrade pip
pip install -r "$BACKEND_DIR/requirements.txt" alembic "psycopg[binary]"

(cd "$BACKEND_DIR/app" && alembic upgrade head)

echo "Backend setup complete."

if [[ "$RUN_SERVER" == true ]]; then
  echo "Starting backend on http://127.0.0.1:8000 ..."
  exec bash -lc "cd '$ROOT_DIR' && source backend/venv/bin/activate && make back"
fi
