#!/usr/bin/env bash
# Archivo: preparar_entorno.sh
# Responsabilidad: Define configuración de herramienta «preparar entorno».
# Diseño de sistemas: Configuración declarativa versionada.
# Principio SOLID: SRP: un objetivo por archivo.
# @ruta-compartida-doc:v1:start
# @ruta-compartida-doc:v1:end
# Prepara Ruta Compartida con Docker y Expo Development Client. No instala Xcode, CocoaPods ni Node en el host.
set -Eeuo pipefail
ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

die() { printf '\n[ERROR] %s\n' "$*" >&2; exit 1; }
info() { printf '\n[INFO] %s\n' "$*"; }

command -v docker >/dev/null 2>&1 || die "Instalá Docker Desktop."
docker info >/dev/null 2>&1 || die "Docker Desktop no está iniciado."
docker compose version >/dev/null 2>&1 || die "Se requiere Docker Compose v2."
[[ -f .env.docker.example ]] || die "Falta .env.docker.example."

if [[ ! -f .env ]]; then
  cp .env.docker.example .env
  info "Creé .env con la configuración local de desarrollo."
fi

source "$ROOT_DIR/scripts/configurar_secretos_locales.sh"
configurar_jwt_secret || die "No se pudo configurar un JWT_SECRET seguro."

for archivo in mobile/package.json mobile/package-lock.json mobile/app.json mobile/Dockerfile mobile/docker-entrypoint.sh mobile/index.js mobile/ios/Podfile mobile/android/gradlew backend/requirements.txt backend/app.py backend/modulos/enrutamiento.py web/package.json web/Dockerfile web/vite.config.ts web/src/main.tsx web/src/App.tsx scripts/configurar_secretos_locales.sh; do
  [[ -f "$archivo" ]] || die "Falta el archivo requerido: $archivo"
done

info "Validando Docker Compose..."
docker compose --profile mobile config --quiet
info "Construyendo el backend modular y el entorno JavaScript aislado para Expo Development Client..."
docker compose --profile mobile build api web expo-dev-client

echo
echo "Preparación terminada."
echo "Iniciá la app con: ./iniciar_todo.sh --seed"
echo "Para iniciar sin ejemplos: ./iniciar_todo.sh"
echo "El backend es un solo servicio modular en el puerto 8102."
echo "La web React queda disponible en http://localhost:5173."
echo "No hace falta abrir Xcode ni instalar CocoaPods."
