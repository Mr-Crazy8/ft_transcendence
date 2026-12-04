FROM python:3.13-slim

WORKDIR /app

COPY req.txt /app/req.txt
# KEEP YOUR OWN RUN LINE HERE if it differs (it filters out netifaces, then pip installs)
RUN grep -v '^netifaces' /app/req.txt > /app/req.docker.txt \
 && pip install --no-cache-dir -r /app/req.docker.txt

COPY backend/app /app/app
WORKDIR /app/app

EXPOSE 8000

# socket_app (not app): it wraps FastAPI and adds Socket.IO on /sockets.
# alembic first: after `make re` the database is empty.
CMD ["sh", "-c", "alembic upgrade head && uvicorn main:socket_app --host 0.0.0.0 --port 8000"]
