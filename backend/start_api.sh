#!/bin/sh
# Archivo: backend/start_api.sh
# Inicia Uvicorn en desarrollo y Gunicorn/Uvicorn en entornos desplegados.
set -eu

PORT="${PORT:-8102}"
case "$PORT" in
  ""|*[!0-9]*)
    echo "PORT debe ser un entero entre 1 y 65535." >&2
    exit 1
    ;;
esac
if [ "$PORT" -lt 1 ] || [ "$PORT" -gt 65535 ]; then
  echo "PORT debe estar entre 1 y 65535." >&2
  exit 1
fi

if [ "${APP_ENV:-production}" = "development" ]; then
  exec uvicorn app:app --host 0.0.0.0 --port "$PORT" --reload
fi

# Para más de un worker se exige PostgreSQL LISTEN/NOTIFY de sesión/directa.
WORKERS="${WEB_CONCURRENCY:-1}"
case "$WORKERS" in
  ""|*[!0-9]*)
    echo "WEB_CONCURRENCY debe ser un entero positivo." >&2
    exit 1
    ;;
esac
if [ "$WORKERS" -lt 1 ]; then
  echo "WEB_CONCURRENCY debe ser al menos 1." >&2
  exit 1
fi

if [ "$WORKERS" -gt 1 ]; then
  if ! python -c "from modulos.mensajeria.pubsub import _dsn_postgres; raise SystemExit(0 if _dsn_postgres() else 1)"; then
    echo "No se habilitan varios workers sin CHAT_PUBSUB_DATABASE_URL directo o de sesión PostgreSQL (no Transaction Pooler)." >&2
    exit 1
  fi
fi

exec gunicorn \
  --workers "$WORKERS" \
  --worker-class uvicorn.workers.UvicornWorker \
  --bind "0.0.0.0:$PORT" \
  --graceful-timeout 30 \
  --timeout 60 \
  --access-logfile - \
  --error-logfile - \
  app:app
