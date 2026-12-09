# Django API + admin for Google Cloud Run (scales to zero). Database: Neon via DATABASE_URL.
FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv
WORKDIR /app

COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

COPY . .
RUN DJANGO_SECRET_KEY=build-only uv run --no-dev python manage.py collectstatic --noinput

# Cloud Run sets $PORT. Two workers fit comfortably in the free tier's memory.
CMD ["sh", "-c", "uv run --no-dev gunicorn config.wsgi --bind 0.0.0.0:${PORT:-8080} --workers ${WEB_CONCURRENCY:-2} --timeout 120"]
