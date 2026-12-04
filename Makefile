all: db

front:
	@echo "Run frontend"
	cd frontend && npm run dev

back:
	@echo "Run backend"
	cd backend/app && alembic upgrade head && uvicorn main:app --reload --port 8000

db:
	@docker compose -f docker_compose.yml up -d --build
	@echo "All services are up and ready!"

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
