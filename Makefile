all:db

db:
	docker compose -f docker_compose.yml up -d --build --wait
	@echo "App is up: https://localhost  (dev: http://localhost:5173)"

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

.PHONY: all front back db restart down clean fclean re