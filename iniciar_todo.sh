#!/usr/bin/env bash
# Archivo: iniciar_todo.sh
# Inicia API, worker y Expo Development Client en procesos locales.
set -Eeuo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
MOBILE_DIR="$ROOT_DIR/mobile"
ENV_FILE="$ROOT_DIR/.env"
PYTHON="$BACKEND_DIR/.venv/bin/python"
export PATH="$BACKEND_DIR/.venv/bin:$PATH"
LOG_DIR="$ROOT_DIR/.logs"

SEED=0
SEED_ONLY=0
BACKEND_ONLY=0
API_PID=""
WORKER_PID=""

die() {
  printf '\n[ERROR] %s\n' "$*" >&2
  exit 1
}

uso() {
  cat <<'HELP'
Uso: ./iniciar_todo.sh [--seed] [--seed-only] [--backend-only]

  --seed          Aplica migraciones y carga datos ficticios locales.
  --seed-only     Aplica migraciones, carga la demo y termina.
  --backend-only  Inicia API y worker, sin abrir Expo.
  -h, --help      Muestra esta ayuda.

Variables opcionales:
  MOBILE_METRO_HOST          IP LAN de la computadora (se detecta automáticamente).
  EXPO_PUBLIC_API_BASE_URL   URL de la API; por defecto usa la IP LAN y el puerto 8102.
  PORT                       Puerto local de la API; por defecto 8102.
HELP
}

for arg in "$@"; do
  case "$arg" in
    --seed) SEED=1 ;;
    --seed-only) SEED=1; SEED_ONLY=1 ;;
    --backend-only) BACKEND_ONLY=1 ;;
    -h|--help) uso; exit 0 ;;
    *) die "Opción desconocida: $arg. Usá --help." ;;
  esac
done

[[ -f "$ENV_FILE" ]] || die "Falta .env. Ejecutá primero ./preparar_entorno.sh."
[[ -x "$PYTHON" ]] || die "Falta backend/.venv. Ejecutá primero ./preparar_entorno.sh."
if [[ "$BACKEND_ONLY" -eq 0 ]]; then
  [[ -d "$MOBILE_DIR/node_modules" ]] || die "Faltan dependencias mobile. Ejecutá primero ./preparar_entorno.sh."
fi
command -v curl >/dev/null 2>&1 || die "Se necesita curl para comprobar la disponibilidad de la API."

leer_env() {
  local clave="$1"
  "$PYTHON" - "$ENV_FILE" "$clave" <<'PYENV'
import sys
from dotenv import dotenv_values

valores = dotenv_values(sys.argv[1])
valor = valores.get(sys.argv[2])
print(valor.strip() if isinstance(valor, str) else "")
PYENV
}

API_PORT="${PORT:-$(leer_env PORT)}"
API_PORT="${API_PORT:-8102}"
[[ "$API_PORT" =~ ^[0-9]+$ ]] || die "PORT debe ser un número entre 1 y 65535."
(( API_PORT >= 1 && API_PORT <= 65535 )) || die "PORT debe estar entre 1 y 65535."

# Evita iniciar una segunda API sobre un proceso existente.
if command -v lsof >/dev/null 2>&1; then
  PIDS_PUERTO="$(lsof -nP -t -iTCP:"$API_PORT" -sTCP:LISTEN 2>/dev/null | sort -u || true)"
  if [[ -n "$PIDS_PUERTO" ]]; then
    echo "[ERROR] El puerto $API_PORT ya está ocupado:" >&2
    while IFS= read -r pid; do
      [[ -n "$pid" ]] && ps -p "$pid" -o pid=,command= >&2 || true
    done <<< "$PIDS_PUERTO"
    die "Cerrá la instancia anterior antes de iniciar otra."
  fi
fi

LAN_HOST="${MOBILE_METRO_HOST:-$(leer_env MOBILE_METRO_HOST)}"
if [[ -z "$LAN_HOST" ]]; then
  if command -v ipconfig >/dev/null 2>&1; then
    for interfaz in en0 en1 en2 en3; do
      candidato="$(ipconfig getifaddr "$interfaz" 2>/dev/null || true)"
      if [[ -n "$candidato" && "$candidato" != 169.254.* ]]; then
        LAN_HOST="$candidato"
        break
      fi
    done
  elif command -v hostname >/dev/null 2>&1; then
    LAN_HOST="$(hostname -I 2>/dev/null | awk '{print $1}' || true)"
  fi
fi
[[ -n "$LAN_HOST" ]] || die "No pude detectar la IP local. Ejecutá MOBILE_METRO_HOST=192.168.x.x ./iniciar_todo.sh."

# Autoriza únicamente la IP LAN detectada y los hosts loopback en esta ejecución local.
# No modifica .env ni agrega comodines a TrustedHostMiddleware.
HOSTS_CONFIGURADOS="${ALLOWED_HOSTS:-$(leer_env ALLOWED_HOSTS)}"
for host_local in "$LAN_HOST" "localhost" "127.0.0.1"; do
  hosts_sin_espacios="${HOSTS_CONFIGURADOS//[[:space:]]/}"
  case ",$hosts_sin_espacios," in
    *",$host_local,"*) ;;
    *) HOSTS_CONFIGURADOS="${HOSTS_CONFIGURADOS:+$HOSTS_CONFIGURADOS,}$host_local" ;;
  esac
done
export ALLOWED_HOSTS="$HOSTS_CONFIGURADOS"

# En desarrollo local la app debe hablar con esta API, no con Render.
# Solo se usa un destino remoto cuando se pasa explícitamente en el comando.
API_URL_CONFIGURADA="${EXPO_PUBLIC_API_BASE_URL:-}"
if [[ -n "$API_URL_CONFIGURADA" ]]; then
  export EXPO_PUBLIC_API_BASE_URL="$API_URL_CONFIGURADA"
else
  export EXPO_PUBLIC_API_BASE_URL="http://${LAN_HOST}:${API_PORT}/mobile"
fi

# El ID web de Google también es la audiencia que valida el backend.
# Si la variable pública está vacía, se reutiliza el GOOGLE_CLIENT_ID del .env raíz.
GOOGLE_WEB_CLIENT_ID="${EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID:-$(leer_env GOOGLE_CLIENT_ID)}"
export EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID="$GOOGLE_WEB_CLIENT_ID"

# El ID iOS es opcional, pero se propaga cuando está configurado.
GOOGLE_IOS_CLIENT_ID="${EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID:-$(leer_env GOOGLE_CLIENT_ID_IOS)}"
export EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID="$GOOGLE_IOS_CLIENT_ID"

# El token nativo de Apple usa como audiencia el Bundle ID de iOS.
APPLE_CLIENT_ID_LOCAL="${APPLE_CLIENT_ID:-$(leer_env APPLE_CLIENT_ID)}"
export APPLE_CLIENT_ID="${APPLE_CLIENT_ID_LOCAL:-com.nicocesolari.rutacompartida}"

APP_ENV_CONFIGURADO="${LOCAL_APP_ENV:-${APP_ENV:-$(leer_env APP_ENV)}}"
export APP_ENV="${APP_ENV_CONFIGURADO:-development}"
export PORT="$API_PORT"
export EXPO_DEVTOOLS_LISTEN_ADDRESS=0.0.0.0

mkdir -p "$LOG_DIR"

ejecutar_backend() {
  local directorio="$1"
  shift
  (
    cd "$directorio"
    exec "$PYTHON" "$ROOT_DIR/scripts/ejecutar_con_entorno.py" "$ENV_FILE" "$@"
  )
}

detener_procesos() {
  local codigo=$?
  trap - EXIT INT TERM
  for pid in "$WORKER_PID" "$API_PID"; do
    if [[ -n "$pid" ]] && kill -0 "$pid" >/dev/null 2>&1; then
      kill "$pid" >/dev/null 2>&1 || true
    fi
  done
  for pid in "$WORKER_PID" "$API_PID"; do
    if [[ -n "$pid" ]]; then
      wait "$pid" 2>/dev/null || true
    fi
  done
  if [[ -n "$API_PID" || -n "$WORKER_PID" ]]; then
    if [[ "$codigo" -eq 130 || "$codigo" -eq 143 || "$codigo" -eq 0 ]]; then
      echo
      echo "[Ruta Compartida] API y worker detenidos. Los datos locales se conservaron."
    fi
  fi
  exit "$codigo"
}
trap detener_procesos EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

echo "[Backend] Aplicando migraciones..."
ejecutar_backend "$BACKEND_DIR" "$PYTHON" migrate.py

if [[ "$SEED" -eq 1 ]]; then
  echo "[Backend] Cargando y verificando datos ficticios..."
  ejecutar_backend "$BACKEND_DIR" "$PYTHON" seed_demo.py
fi

if [[ "$SEED_ONLY" -eq 1 ]]; then
  echo "[OK] Migraciones y seed terminados. No se iniciaron procesos permanentes."
  exit 0
fi

API_POOL_MIN="${DATABASE_POOL_MIN_SIZE:-$(leer_env DATABASE_POOL_MIN_SIZE)}"
API_POOL_MAX="${DATABASE_POOL_MAX_SIZE:-$(leer_env DATABASE_POOL_MAX_SIZE)}"
API_POOL_TOTAL="${DATABASE_POOL_MAX_TOTAL:-$(leer_env DATABASE_POOL_MAX_TOTAL)}"
API_POOL_TIMEOUT="${DATABASE_POOL_TIMEOUT:-$(leer_env DATABASE_POOL_TIMEOUT)}"
CHAT_POOL_MAX="${CHAT_PUBSUB_POOL_MAX_SIZE:-$(leer_env CHAT_PUBSUB_POOL_MAX_SIZE)}"
CHAT_POOL_TOTAL="${CHAT_PUBSUB_POOL_MAX_TOTAL:-$(leer_env CHAT_PUBSUB_POOL_MAX_TOTAL)}"
API_POOL_MIN="${API_POOL_MIN:-1}"
API_POOL_MAX="${API_POOL_MAX:-2}"
API_POOL_TOTAL="${API_POOL_TOTAL:-2}"
API_POOL_TIMEOUT="${API_POOL_TIMEOUT:-8}"
CHAT_POOL_MAX="${CHAT_POOL_MAX:-1}"
CHAT_POOL_TOTAL="${CHAT_POOL_TOTAL:-1}"

echo "[Backend] Iniciando API en http://0.0.0.0:${API_PORT}..."
DATABASE_POOL_MIN_SIZE="$API_POOL_MIN" \
DATABASE_POOL_MAX_SIZE="$API_POOL_MAX" \
DATABASE_POOL_MAX_TOTAL="$API_POOL_TOTAL" \
DATABASE_POOL_TIMEOUT="$API_POOL_TIMEOUT" \
CHAT_PUBSUB_POOL_MAX_SIZE="$CHAT_POOL_MAX" \
CHAT_PUBSUB_POOL_MAX_TOTAL="$CHAT_POOL_TOTAL" \
  ejecutar_backend "$BACKEND_DIR" sh "$BACKEND_DIR/start_api.sh" \
  >"$LOG_DIR/api.log" 2>&1 &
API_PID=$!

api_lista=0
for intento in $(seq 1 45); do
  # Comprueba primero el proceso iniciado por este lanzador.
  if ! kill -0 "$API_PID" >/dev/null 2>&1; then
    tail -n 100 "$LOG_DIR/api.log" >&2 || true
    die "La API terminó durante el arranque."
  fi
  if curl -fsS --max-time 2 "http://127.0.0.1:${API_PORT}/mobile/health" >/dev/null 2>&1; then
    if ! kill -0 "$API_PID" >/dev/null 2>&1; then
      tail -n 100 "$LOG_DIR/api.log" >&2 || true
      die "La API terminó después de responder."
    fi
    api_lista=1
    break
  fi
  sleep 1
done
[[ "$api_lista" -eq 1 ]] || {
  tail -n 100 "$LOG_DIR/api.log" >&2 || true
  die "La API no respondió en http://127.0.0.1:${API_PORT}/mobile/health."
}

echo "[Backend] Iniciando worker..."
DATABASE_POOL_MIN_SIZE=0 DATABASE_POOL_MAX_SIZE=1 DATABASE_POOL_MAX_TOTAL=1 DATABASE_POOL_TIMEOUT=8 \
  ejecutar_backend "$BACKEND_DIR" "$PYTHON" worker.py \
  >"$LOG_DIR/worker.log" 2>&1 &
WORKER_PID=$!
sleep 1
if ! kill -0 "$WORKER_PID" >/dev/null 2>&1; then
  tail -n 100 "$LOG_DIR/worker.log" >&2 || true
  die "El worker terminó durante el arranque."
fi

echo
echo "[OK] API:    http://localhost:${API_PORT}/mobile"
echo "[OK] Salud:  http://localhost:${API_PORT}/mobile/health"
echo "[OK] Worker: logs en .logs/worker.log"
echo "[OK] API:    logs en .logs/api.log"

if [[ "$BACKEND_ONLY" -eq 1 ]]; then
  echo "Modo backend-only. Presioná Ctrl+C para detener API y worker."
  while true; do
    estado_api="$(ps -o stat= -p "$API_PID" 2>/dev/null | tr -d ' ' || true)"
    if [[ -z "$estado_api" || "$estado_api" == Z* ]]; then
      wait "$API_PID" || codigo=$?
      tail -n 100 "$LOG_DIR/api.log" >&2 || true
      die "La API terminó inesperadamente (código ${codigo:-desconocido})."
    fi
    estado_worker="$(ps -o stat= -p "$WORKER_PID" 2>/dev/null | tr -d ' ' || true)"
    if [[ -z "$estado_worker" || "$estado_worker" == Z* ]]; then
      wait "$WORKER_PID" || codigo=$?
      tail -n 100 "$LOG_DIR/worker.log" >&2 || true
      die "El worker terminó inesperadamente (código ${codigo:-desconocido})."
    fi
    sleep 1
  done
fi

echo "[Mobile]  Metro: puerto 9000"
echo "[Mobile]  API configurada: ${EXPO_PUBLIC_API_BASE_URL}"
echo "[Mobile]  Abrí el QR con Ruta Compartida Development Client."
echo "[Mobile]  El teléfono y la computadora deben estar en la misma Wi-Fi."

cd "$MOBILE_DIR"
"$PYTHON" "$ROOT_DIR/scripts/ejecutar_con_entorno.py" "$ENV_FILE" \
  npm run expo:dev-client
