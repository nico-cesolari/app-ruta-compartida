#!/usr/bin/env bash
# Archivo: preparar_entorno.sh
# Prepara Python, Node, dependencias y variables locales sin Docker.
set -Eeuo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

die() {
  printf '\n[ERROR] %s\n' "$*" >&2
  exit 1
}

info() {
  printf '\n[INFO] %s\n' "$*"
}

command -v python3.12 >/dev/null 2>&1 || die "Necesitás Python 3.12 instalado y disponible como python3.12."
command -v node >/dev/null 2>&1 || die "Necesitás Node.js 22.13 o superior."
command -v npm >/dev/null 2>&1 || die "No se encontró npm; instalá Node.js 22.13 o superior."

python3.12 --version
node --version
npm --version

node -e '
const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 13)) {
  console.error("Se requiere Node.js >=22.13.0.");
  process.exit(1);
}
'

[[ -f .env.example ]] || die "Falta .env.example."
if [[ ! -f .env ]]; then
  cp .env.example .env
  info "Creé .env desde .env.example. Completá las credenciales externas cuando las necesites."
else
  info "Conservo tu .env existente; no voy a sobrescribir tus variables."
fi

source "$ROOT_DIR/scripts/configurar_secretos_locales.sh"
configurar_jwt_secret || die "No se pudo generar o validar JWT_SECRET."

PYTHON_VENV="$ROOT_DIR/backend/.venv"
if [[ ! -x "$PYTHON_VENV/bin/python" ]]; then
  info "Creando entorno virtual de Python 3.12..."
  python3.12 -m venv "$PYTHON_VENV"
fi

info "Instalando dependencias del backend y herramientas de desarrollo..."
"$PYTHON_VENV/bin/python" -m pip install --upgrade pip
"$PYTHON_VENV/bin/python" -m pip install -r "$ROOT_DIR/backend/requirements-dev.txt"

# npm ci puede necesitar varios GB temporales; evita una instalación truncada por ENOSPC.
ESPACIO_DISPONIBLE_KB="$(df -Pk "$ROOT_DIR" | awk 'NR == 2 { print $4 }')"
if [[ "$ESPACIO_DISPONIBLE_KB" =~ ^[0-9]+$ ]] && (( ESPACIO_DISPONIBLE_KB < 3145728 )); then
  die "Hay menos de 3 GB libres. Liberá espacio antes de instalar mobile/node_modules para evitar ENOSPC."
fi
if [[ "$ESPACIO_DISPONIBLE_KB" =~ ^[0-9]+$ ]] && (( ESPACIO_DISPONIBLE_KB < 6291456 )); then
  info "Hay menos de 6 GB libres. npm ci puede tardar o necesitar limpieza adicional."
fi

info "Instalando dependencias de Expo desde el lockfile..."
(
  cd "$ROOT_DIR/mobile"
  npm ci --include=dev --no-audit --no-fund
)

info "Validando sintaxis de los scripts locales..."
bash -n preparar_entorno.sh iniciar_todo.sh dev.sh backend/start_api.sh scripts/configurar_secretos_locales.sh
"$PYTHON_VENV/bin/python" -m py_compile scripts/ejecutar_con_entorno.py

info "Validando importación y compilación del backend..."
(
  cd "$ROOT_DIR/backend"
  "$PYTHON_VENV/bin/python" -m compileall -q .
)

info "Validando configuración Expo..."
(
  cd "$ROOT_DIR/mobile"
  npx expo config --type public --json >/dev/null
)

echo
echo "Preparación terminada."
echo "Iniciá el entorno con: ./iniciar_todo.sh"
echo "No uses --seed contra una base de datos existente."
echo "La app mobile requiere Ruta Compartida Development Client instalado."
