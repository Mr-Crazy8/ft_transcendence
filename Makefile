all:db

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
cleans:
	docker system prune -a --volumes

# only fclean (and re) deletes the database volume
fclean: clean
	docker compose -f docker_compose.yml down -v


re: fclean db
