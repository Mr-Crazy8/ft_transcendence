# ─────────────────────────────────────────────────────────────────────
# ft_transcendence — dev orchestration
# ─────────────────────────────────────────────────────────────────────

PG_CONTAINER := ft_transcendence-postgresql-1
BACKEND_CMD  := cd backend && uv run uvicorn app.main:socket_app --reload --port 22005
FRONTEND_CMD := cd frontend && npm run dev

# ─── One-shot: db + wait + backend + frontend ────────────────────────
dev:
	@mkdir -p /home/${USER}/data/Posrgres
	@docker compose -f docker-compose.yml up -d
	@echo "Waiting for PostgreSQL..."
	@until docker exec $(PG_CONTAINER) pg_isready -U TEST -d testdb >/dev/null 2>&1; do \
		sleep 1; \
	done
	@echo "PostgreSQL is ready!"
	@echo "Starting backend (22005) + frontend (3000). Ctrl-C to stop both."
	@trap 'trap - INT TERM; kill 0' INT TERM; \
	( $(BACKEND_CMD) ) & \
	( $(FRONTEND_CMD) ) & \
	wait

# ─── Individual services (run each in its own terminal) ──────────────
up:
	@mkdir -p /home/${USER}/data/Posrgres
	@docker compose -f docker-compose.yml up -d
	@echo "Waiting for PostgreSQL..."
	@until docker exec $(PG_CONTAINER) pg_isready -U TEST -d testdb >/dev/null 2>&1; do \
		sleep 1; \
	done
	@echo "PostgreSQL is ready!"
	@echo "Run backend"
	$(BACKEND_CMD)

backend:
	$(BACKEND_CMD)

frontend:
	$(FRONTEND_CMD)

db:
	docker compose -f docker-compose.yml up -d

db-down:
	docker compose -f docker-compose.yml down

# ─── Shutdown ────────────────────────────────────────────────────────
down:
	docker compose -f docker-compose.yml down
	@pkill -f "uvicorn app.main:socket_app" || true
	@pkill -f "next dev"             || true

stop-backend:
	@pkill -f "uvicorn app.main:socket_app" || true

stop-frontend:
	@pkill -f "next dev" || true

stop: stop-backend stop-frontend
	docker compose -f docker-compose.yml stop

start:
	docker compose -f docker-compose.yml start

restart: stop start

# ─── Build / clean ───────────────────────────────────────────────────
build:
	docker compose -f docker-compose.yml build

clean:
	docker compose -f docker-compose.yml down -v --rmi all

fclean: clean
	sudo rm -fr /home/${USER}/data

re: fclean all

.PHONY: dev up backend frontend db db-down down stop-backend stop-frontend stop start restart build clean fclean re