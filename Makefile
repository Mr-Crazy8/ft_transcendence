all:db

db:
	docker compose -f docker-compose.yml up -d 
	@echo "App is up: https://localhost:8443  (HTTP 8080 redirects to HTTPS)"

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

re: fclean db

test:
ifdef T
	docker compose -f docker-compose.yml exec backend python -m unittest discover -s /tests -k "$(T)" -v
else
	docker compose -f docker-compose.yml exec backend python -m unittest discover -s /tests -v
endif

.PHONY: all front back db restart down clean fclean re test