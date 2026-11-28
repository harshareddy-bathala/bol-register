# syntax=docker/dockerfile:1

# ---- Stage 1: build the React app ----
FROM node:26-alpine AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ---- Stage 2: Python API that also serves the built app ----
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    DATABASE_PATH=/data/bol-register.db \
    STATIC_DIR=/app/static
WORKDIR /app
COPY backend/requirements.txt ./
RUN pip install --root-user-action=ignore -r requirements.txt
COPY backend/app ./app
COPY --from=web /web/dist ./static

# The app runs as a non-root user. entrypoint.sh starts as root only to make the
# SQLite folder writable (hosted volumes are mounted root-owned), then drops to "app".
# /data is the named volume holding SQLite (unused when DATABASE_URL points at Postgres).
COPY backend/entrypoint.sh /usr/local/bin/entrypoint.sh
# Strip Windows CRLF (a clone with core.autocrlf=true, or an editor) and keep the
# exec bit (a ZIP extracted on Windows loses it); .gitattributes also forces LF.
RUN sed -i 's/\r$//' /usr/local/bin/entrypoint.sh && chmod +x /usr/local/bin/entrypoint.sh \
    && useradd --create-home --uid 1000 app && mkdir -p /data && chown app:app /data
VOLUME ["/data"]
EXPOSE 8000
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
# PORT: hosts like Render set it; locally and on Fly.io it is 8000.
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --no-access-log"]
