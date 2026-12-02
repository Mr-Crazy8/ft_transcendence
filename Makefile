# Everything runs in Docker: `make` / `make re` is the one command.
all: db

# Dev mode: run one side on your machine instead of its container (faster reload).
front:
	docker compose -f docker_compose.yml stop frontend
	cd frontend && npm run dev

back:
	docker compose -f docker_compose.yml stop backend
	cd backend/app && alembic upgrade head && uvicorn main:socket_app --reload --port 8000

db:
	docker compose -f docker_compose.yml up -d --build --wait
	@echo "App is up: https://localhost  (dev: http://localhost:5173)"

restart:
	docker compose -f docker_compose.yml restart

down:
	docker compose -f docker_compose.yml down

clean: down
	docker compose -f docker_compose.yml down --rmi all

# only fclean (and re) deletes the database volume
fclean: clean
	docker compose -f docker_compose.yml down -v

re: fclean db

.PHONY: all front back db restart down clean fclean re