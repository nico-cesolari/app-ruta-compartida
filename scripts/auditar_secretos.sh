#!/usr/bin/env bash
# Archivo: scripts/auditar_secretos.sh
# Auditoría local de secretos: historial Git + archivos actuales (incluido .env).
# Ejecutar desde cualquier directorio con: bash scripts/auditar_secretos.sh
set -Eeuo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
IMAGE="${GITLEAKS_IMAGE:-ghcr.io/gitleaks/gitleaks:v8.30.1}"

fail() {
  printf '\n[ERROR] %s\n' "$*" >&2
  exit 2
}

command -v docker >/dev/null 2>&1 || fail "Docker no está instalado o no está en PATH."
docker info >/dev/null 2>&1 || fail "Docker Desktop/Engine no está iniciado."
git -C "$ROOT_DIR" rev-parse --is-inside-work-tree >/dev/null 2>&1 || fail "No se encontró el repositorio Git."

printf '[GITLEAKS] Imagen: %s\n' "$IMAGE"
docker pull "$IMAGE"

ejecutar() {
  local modo="$1"
  shift
  docker run --rm \
    --network none \
    --cap-drop ALL \
    --security-opt no-new-privileges \
    --user "$(id -u):$(id -g)" \
    -v "$ROOT_DIR:/repo:ro" \
    -w /repo \
    "$IMAGE" "$modo" --redact --verbose --exit-code 1 "$@"
}

printf '\n[GITLEAKS] 1/2 Escaneando todos los commits alcanzables del historial Git...\n'
set +e
ejecutar git .
estado_historial=$?

printf '\n[GITLEAKS] 2/2 Escaneando los archivos actuales, incluidos los .env ignorados por Git...\n'
ejecutar dir .
estado_archivos=$?
set -e

if [[ "$estado_historial" -ne 0 || "$estado_archivos" -ne 0 ]]; then
  printf '\n[RESULTADO] Se detectaron posibles secretos o no se pudo completar el análisis.\n' >&2
  printf '[RESULTADO] Historial Git: código %s · Archivos actuales: código %s\n' "$estado_historial" "$estado_archivos" >&2
  printf '[RESULTADO] No compartas los valores detectados. Revocá/rotá primero las credenciales reales.\n' >&2
  exit 1
fi

printf '\n[RESULTADO] Sin detecciones en el historial ni en los archivos actuales.\n'
