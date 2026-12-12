#!/usr/bin/env bash
# Archivo: scripts/migrar_a_repo_nuevo.sh
# Exporta únicamente el snapshot limpio de main a un repositorio GitHub nuevo y vacío.
# No transfiere historial, ramas, tags, releases, issues, PRs, secretos ni colaboradores.
set -Eeuo pipefail

fail() {
  printf '\n[ERROR] %s\n' "$*" >&2
  exit 1
}

DEST_URL="${1:-}"
SOURCE_REF="${2:-main}"
[[ -n "$DEST_URL" ]] || fail "Uso: bash scripts/migrar_a_repo_nuevo.sh <URL_GIT_DEL_REPO_NUEVO> [rama_origen]"
command -v git >/dev/null 2>&1 || fail "Git no está instalado."
command -v python3 >/dev/null 2>&1 || fail "Python 3 no está instalado."
command -v docker >/dev/null 2>&1 || fail "Docker es necesario para ejecutar Gitleaks."
command -v tar >/dev/null 2>&1 || fail "No se encontró tar."

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel 2>/dev/null)" || fail "Ejecutá este script desde un clon del repositorio."
[[ -f "$ROOT_DIR/scripts/auditar_secretos.sh" ]] || fail "No se encuentra scripts/auditar_secretos.sh."

SOURCE_URL="$(git -C "$ROOT_DIR" remote get-url origin 2>/dev/null)" || fail "El clon no tiene un remoto origin."
case "$DEST_URL" in
  https://github.com/*)
    DEST_WEB_URL="${DEST_URL%.git}"
    DEST_REPO_NAME="${DEST_URL##*/}"
    ;;
  git@github.com:*)
    DEST_WEB_URL="https://github.com/${DEST_URL#git@github.com:}"
    DEST_REPO_NAME="${DEST_URL##*/}"
    DEST_WEB_URL="${DEST_WEB_URL%.git}"
    ;;
  *) fail "La URL destino debe ser un remoto GitHub por HTTPS o SSH." ;;
esac
DEST_REPO_NAME="${DEST_REPO_NAME%.git}"

normalizar_url() {
  printf '%s' "$1" | sed -E 's#\.git$##; s#^git@github.com:#https://github.com/#; s#^https://www\.github\.com/#https://github.com/#; s#/$##'
}
[[ "$(normalizar_url "$SOURCE_URL")" != "$(normalizar_url "$DEST_URL")" ]] || fail "El repositorio destino no puede ser el repositorio de origen."

if [[ -n "$(git -C "$ROOT_DIR" status --porcelain --untracked-files=normal)" ]]; then
  fail "Hay cambios sin commit o archivos sin seguimiento. Guardalos o descartalos antes de migrar."
fi

printf '\n[1/6] Actualizando la referencia remota %s...\n' "$SOURCE_REF"
git -C "$ROOT_DIR" fetch --quiet origin "$SOURCE_REF"
SOURCE_COMMIT="$(git -C "$ROOT_DIR" rev-parse FETCH_HEAD)"
printf 'Snapshot de origen: %s\n' "$SOURCE_COMMIT"

printf '\n[2/6] Auditando los archivos actuales del repositorio de origen...\n'
GITLEAKS_IMAGE="${GITLEAKS_IMAGE:-ghcr.io/gitleaks/gitleaks:v8.30.1}"
docker pull "$GITLEAKS_IMAGE" >/dev/null
docker run --rm \
  --network none \
  --cap-drop ALL \
  --security-opt no-new-privileges \
  --user "$(id -u):$(id -g)" \
  -v "$ROOT_DIR:/repo:ro" \
  -w /repo \
  "$GITLEAKS_IMAGE" dir . --redact --verbose --exit-code 1 \
  || fail "Los archivos actuales contienen detecciones o no pudo completarse Gitleaks. No se migró nada."

TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/ruta-compartida-migracion.XXXXXX")"
trap 'rm -rf "$TMP_DIR"' EXIT
EXPORT_DIR="$TMP_DIR/export"
mkdir -p "$EXPORT_DIR"

printf '\n[3/6] Exportando solamente los archivos versionados de %s...\n' "$SOURCE_REF"
git -C "$ROOT_DIR" archive --format=tar "$SOURCE_COMMIT" | tar -xf - -C "$EXPORT_DIR"

# Nunca trasladar variables locales ni credenciales/identidades criptográficas de desarrollo.
find "$EXPORT_DIR" -type f \( -name ".env" -o -name ".env.*" \) ! -name "*.example" -delete
find "$EXPORT_DIR" -type f \( \
  -name "*.keystore" -o -name "debug.keystore" -o -name "*.jks" -o \
  -name "*.p8" -o -name "*.p12" -o -name "*.pem" -o -name "*.key" -o \
  -name "*.mobileprovision" -o -name "*.db" -o -name "*.db-*" -o \
  -name "*.sqlite" -o -name "*.sqlite-*" -o -name "*.sqlite3" -o \
  -name "*.dump" -o -name "*.bak" -o -name "*.backup" -o -name "*.sql.gz" \
\) -delete
# Los adjuntos locales de usuarios no forman parte del código fuente.
rm -rf "$EXPORT_DIR/backend/data/chat-media"

# Reescribe los enlaces de clonación/documentación del repositorio viejo al nuevo.
python3 - "$EXPORT_DIR" "$DEST_URL" "$DEST_WEB_URL" "$DEST_REPO_NAME" <<'PY'
from pathlib import Path
import sys

root = Path(sys.argv[1])
clone_url = sys.argv[2]
web_url = sys.argv[3].removesuffix(".git")
repo_name = sys.argv[4]
old_clone = "https://github.com/nico-cesolari/ruta-compartida.git"
old_web = "https://github.com/nico-cesolari/ruta-compartida"
extensions = {".md", ".yml", ".yaml", ".txt", ".json"}

for path in root.rglob("*"):
    if not path.is_file() or path.suffix.lower() not in extensions:
        continue
    try:
        content = path.read_text(encoding="utf-8")
    except (UnicodeDecodeError, OSError):
        continue
    updated = content.replace(old_clone, clone_url).replace(old_web, web_url)
    updated = updated.replace("cd ruta-compartida", f"cd {repo_name}")
    if updated != content:
        path.write_text(updated, encoding="utf-8")
PY

printf '\n[4/6] Inicializando un historial nuevo y verificando que no se exportaron archivos privados...\n'
git -C "$EXPORT_DIR" init --initial-branch=main >/dev/null
git -C "$EXPORT_DIR" add -A

python3 - "$EXPORT_DIR" <<'PY'
from pathlib import Path
import sys

root = Path(sys.argv[1])
allowed_env_templates = {
    ".env.example",
    ".env.docker.example",
    ".env.colaboracion.example",
    ".env.dashboard.example",
}
blocked = []
for path in root.rglob("*"):
    if not path.is_file():
        continue
    name = path.name
    if name == ".env" or (name.startswith(".env.") and name not in allowed_env_templates and not name.endswith(".example")):
        blocked.append(str(path.relative_to(root)))
    if name == "debug.keystore" or path.suffix.lower() in {".keystore", ".jks", ".p8", ".p12", ".pem", ".key", ".mobileprovision", ".db", ".sqlite", ".sqlite3", ".dump", ".bak", ".backup"} or name.endswith((".db-wal", ".db-shm", ".sqlite-wal", ".sqlite-shm", ".sql.gz")):
        blocked.append(str(path.relative_to(root)))

if blocked:
    print("Archivos que no deben migrarse:")
    for item in sorted(set(blocked)):
        print(f"  - {item}")
    raise SystemExit(1)
PY

if git -C "$EXPORT_DIR" ls-files | grep -E '(^|/)\.env($|\.)' | grep -Ev '(^|/)\.env[^/]*\.example$' >/dev/null; then
  fail "Quedó una configuración .env no permitida en el snapshot."
fi

AUTHOR_NAME="${GIT_AUTHOR_NAME:-}"
AUTHOR_EMAIL="${GIT_AUTHOR_EMAIL:-}"
if [[ -z "$AUTHOR_NAME" ]]; then
  read -r -p "Nombre para el primer commit (sin datos de terceros): " AUTHOR_NAME
fi
if [[ -z "$AUTHOR_EMAIL" ]]; then
  read -r -p "Email de commit configurado en GitHub (preferí tu noreply): " AUTHOR_EMAIL
fi
[[ -n "$AUTHOR_NAME" && -n "$AUTHOR_EMAIL" ]] || fail "El autor y el email del primer commit son obligatorios."
[[ "$AUTHOR_EMAIL" == *@users.noreply.github.com ]] || fail "Usá la dirección noreply exacta que GitHub muestra en Settings → Emails. No publiques un correo personal en el primer commit."

git -C "$EXPORT_DIR" config user.name "$AUTHOR_NAME"
git -C "$EXPORT_DIR" config user.email "$AUTHOR_EMAIL"
git -C "$EXPORT_DIR" commit -m "chore: iniciar repositorio limpio de Ruta Compartida" >/dev/null

printf '\n[5/6] Ejecutando Gitleaks sobre el snapshot nuevo...\n'
bash "$EXPORT_DIR/scripts/auditar_secretos.sh" || fail "El snapshot nuevo contiene detecciones o no pudo completar Gitleaks. No se realizó ningún push."

printf '\n[6/6] Comprobando que el repositorio destino esté vacío...\n'
REFS_FILE="$TMP_DIR/destination-refs.txt"
git ls-remote "$DEST_URL" > "$REFS_FILE" 2>/dev/null || fail "No se pudo consultar el destino. Verificá URL, permisos y autenticación."
[[ ! -s "$REFS_FILE" ]] || fail "El repositorio destino no está vacío. Creá uno nuevo sin README, licencia ni .gitignore."

printf '\nSe va a publicar un único commit inicial en:\n  %s\n' "$DEST_URL"
printf 'Se conservará únicamente main (%s). No se copiarán ramas, tags ni historial anterior.\n' "$SOURCE_COMMIT"
read -r -p 'Escribí MIGRAR para confirmar el primer push: ' CONFIRMACION
[[ "$CONFIRMACION" == "MIGRAR" ]] || { printf 'Operación cancelada. El repositorio de origen no fue modificado.\n'; exit 0; }

git -C "$EXPORT_DIR" remote add origin "$DEST_URL"
git -C "$EXPORT_DIR" push -u origin main

printf '\n[MIGRACIÓN PUBLICADA]\n'
printf 'Nuevo repositorio: %s\n' "$DEST_WEB_URL"
printf 'Commit inicial: %s\n' "$(git -C "$EXPORT_DIR" rev-parse HEAD)"
printf 'El repositorio anterior no fue modificado ni eliminado.\n'
printf 'Ahora configurá Actions, colaboradores, reglas de main, entornos, secretos de despliegue y dominios en el repositorio nuevo.\n'
