all:db
	@echo "Run backend"
	cd backend/app && uvicorn main:app --reload --port 8000 &
	@echo "Run frontend"
	cd frontend && npm run dev

front:
	@echo "Run frontend"
	cd frontend && npm run dev

back:
	@echo "Run backend"
	cd backend/app && alembic upgrade head && uvicorn main:app --reload --port 8000
db:
	@docker compose -f docker_compose.yml up -d
	@echo "Waiting for PostgreSQL..."
	sleep 2
	@echo "PostgreSQL is ready!"

restart:
	docker compose -f docker_compose.yml restart

down:
	docker compose -f docker_compose.yml down

clean: down
	docker compose -f docker_compose.yml down --rmi all
# 	docker system prune -a --volumes

# only fclean (and re) deletes the database volume
fclean: clean
	docker compose -f docker_compose.yml down -v


re: fclean db
