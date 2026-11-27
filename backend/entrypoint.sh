#!/bin/sh
# Container start: make the SQLite folder writable, then run the app as the
# non-root "app" user. Hosted volumes (Fly.io, Render, Railway) are mounted
# owned by root, so the image's own chown is not enough there.
set -e
DATA_DIR="$(dirname "${DATABASE_PATH:-/data/bol-register.db}")"
if [ "$(id -u)" = "0" ]; then
  mkdir -p "$DATA_DIR"
  chown app:app "$DATA_DIR"
  exec setpriv --reuid=app --regid=app --init-groups "$@"
fi
exec "$@"
