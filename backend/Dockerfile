FROM python:3.14-slim-bookworm

RUN apt-get update \
 && apt-get install -y --no-install-recommends libpq5 \
 && rm -rf /var/lib/apt/lists/*

RUN pip install --no-cache-dir uv

WORKDIR /app

COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-install-project

COPY . .

ENV PYTHONPATH="/app/src"

EXPOSE 8000

CMD ["uv", "run", "--frozen", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]