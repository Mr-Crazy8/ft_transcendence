all:up
	@echo "Run backend"
	cd backend/app && uvicorn main:app --reload --port 8000 &
	@echo "Run frontend"
	cd frontend && npm run dev

front:
	@echo "Run frontend"
	cd frontend && npm run dev

back:
	@echo "Run backend"
	cd backend/app && uvicorn main:app --reload --port 8000
up:
	@mkdir -p /home/${USER}/data/postgres
	@docker compose -f docker_compose.yml up -d
	@echo "Waiting for PostgreSQL..."
	@until docker exec ft_transcendence-postgresql-1 pg_isready -U TEST -d testdb >/dev/null 2>&1; do \
		sleep 1; \
	done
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