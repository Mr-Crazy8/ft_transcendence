all: up

up: build
	mkdir -p /home/${USER}/data/Posrgres
	docker compose -f ./Postgresql/docker-compose.yml up -d
	@echo "Waiting for PostgreSQL..."
	@until docker exec postgresql-postgresql-1 pg_isready -U TEST -d testdb >/dev/null 2>&1; do \
		sleep 1; \
	done
	@echo "PostgreSQL is ready!"
	@echo "Starting FastAPI and React..."
	@(cd backend && uv run uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000) & \
	(cd frontend && npm run dev -- --host 0.0.0.0)


backend:
	@cd backend && uv run uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000

frontend:
	@cd frontend && npm run dev -- --host 0.0.0.0

db:
	docker compose -f ./Postgresql/docker-compose.yml up -d

db-down:
	docker compose -f ./Postgresql/docker-compose.yml down

down:
	docker compose -f ./Postgresql/docker-compose.yml down
	@pkill -f "uvicorn backend.main:app" || true
	@pkill -f "vite" || true

stop-backend:
	@pkill -f "uvicorn backend.main:app" || true

stop-frontend:
	@pkill -f "vite" || true

stop: stop-backend stop-frontend
	docker compose -f ./Postgresql/docker-compose.yml stop

start:
	docker compose -f ./Postgresql/docker-compose.yml start

restart: stop start

build:
	docker compose -f ./Postgresql/docker-compose.yml build

clean:
	docker compose -f ./Postgresql/docker-compose.yml down -v --rmi all

fclean: clean
	sudo rm -fr /home/${USER}/data

re: fclean all

.PHONY: all up backend frontend db db-down down stop-backend stop-frontend stop start restart build clean fclean re
