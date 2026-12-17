all:db

db:
	docker compose -f docker-compose.yml up -d --build
	@echo "App is up: https://localhost:8443"

restart:
	docker compose -f docker-compose.yml restart

down:
	docker compose -f docker-compose.yml down

clean: down
	docker compose -f docker-compose.yml down --rmi all

cleans: down
	docker system prune -a --volumes --force

# only fclean (and re) deletes the database volume
fclean: clean
	docker compose -f docker-compose.yml down -v

re: fclean db

.PHONY: all db restart down clean fclean cleans re