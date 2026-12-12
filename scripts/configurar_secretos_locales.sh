#!/usr/bin/env bash
# Archivo: scripts/configurar_secretos_locales.sh
# Responsabilidad: asegurar un secreto JWT propio por entorno local.
# Se comparte entre preparar_entorno.sh e iniciar_todo.sh para no duplicar reglas.

configurar_jwt_secret() {
  if [[ -n "${JWT_SECRET:-}" ]]; then
    if [[ "${#JWT_SECRET}" -lt 32 || "$JWT_SECRET" == "GENERAR_AL_PREPARAR" || "$JWT_SECRET" == "ruta-compartida-docker-dev-only-change-me" ]]; then
      echo "[ERROR] JWT_SECRET del entorno es demasiado corto o es un marcador conocido. Configurá un secreto aleatorio de al menos 32 caracteres." >&2
      return 1
    fi
    export JWT_SECRET
    return 0
  fi

  local estado
  estado="$(python3 - <<'PYJWT'
from pathlib import Path
import secrets

archivo = Path(".env")
lineas = archivo.read_text(encoding="utf-8").splitlines()
indice = next((i for i, linea in enumerate(lineas) if linea.startswith("JWT_SECRET=")), None)
actual = ""
if indice is not None:
    actual = lineas[indice].split("=", 1)[1].strip().strip('"').strip("'")

marcadores_inseguros = {"", "GENERAR_AL_PREPARAR", "ruta-compartida-docker-dev-only-change-me"}
if actual in marcadores_inseguros or len(actual) < 32:
    secreto = secrets.token_urlsafe(48)
    nueva_linea = "JWT_SECRET=" + secreto
    if indice is None:
        lineas.append(nueva_linea)
    else:
        lineas[indice] = nueva_linea
    archivo.write_text("\n".join(lineas) + "\n", encoding="utf-8")
    print("generado")
PYJWT
)"
  if [[ "$estado" == "generado" ]]; then
    echo "[Seguridad] Generé un secreto JWT único y lo guardé en .env (no se muestra en pantalla)."
  fi

  JWT_SECRET="$(python3 - <<'PYREAD'
from pathlib import Path
for linea in Path(".env").read_text(encoding="utf-8").splitlines():
    if linea.startswith("JWT_SECRET="):
        print(linea.split("=", 1)[1].strip().strip('"').strip("'"))
        break
PYREAD
)"
  if [[ "${#JWT_SECRET}" -lt 32 ]]; then
    echo "[ERROR] No se pudo preparar un JWT_SECRET seguro." >&2
    return 1
  fi
  export JWT_SECRET
}
