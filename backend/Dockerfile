FROM python:3.13-slim

WORKDIR /app

COPY req.txt /app/req.txt
# netifaces 0.10.6 does not compile on Python 3.13 and nothing imports it
RUN grep -v '^netifaces' /app/req.txt > /app/req.docker.txt \
    && pip install --no-cache-dir -r /app/req.docker.txt

COPY backend/app /app/app

WORKDIR /app/app

EXPOSE 8000

CMD ["sh", "-c", "alembic upgrade head && uvicorn main:socket_app --host 0.0.0.0 --port 8000"]
