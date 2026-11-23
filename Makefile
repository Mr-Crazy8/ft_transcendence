all:up
	@echo "Run backend"
	cd backend/app && uvicorn main:app --reload --port 8000 &
	@echo "Run frontend"
	cd frontend && npm run dev --host

front:
	@echo "Run frontend"
	cd frontend && npm run dev --host

back:
	@echo "Run backend"
	cd backend/app && uvicorn main:app --reload --port 8000
up:
	@mkdir -p /home/${USER}/data/postgres
	@docker compose -f docker_compose.yml up -d
	@echo "Waiting for PostgreSQL..."
	sleep 2
	@echo "PostgreSQL is ready!"

restart:
	docker compose -f docker_compose.yml restart

down:
	docker compose -f docker_compose.yml down

clean: down
	docker compose -f docker_compose.yml down -v --rmi all

fclean: clean
	sudo rm -fr /home/${USER}/data
# 	rm -fr /home/${USER}/data


re: fclean up
