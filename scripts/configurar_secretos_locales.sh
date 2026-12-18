#!/usr/bin/env bash
# Archivo: scripts/configurar_secretos_locales.sh
# Responsabilidad: asegurar un secreto JWT propio por entorno local.

configurar_jwt_secret() {
  if [[ -n "${JWT_SECRET:-}" ]]; then
    if [[ "${#JWT_SECRET}" -lt 32 || "$JWT_SECRET" == "GENERAR_AL_PREPARAR" || "$JWT_SECRET" == "ruta-compartida-docker-dev-only-change-me" ]]; then
      echo "[ERROR] JWT_SECRET inseguro o demasiado corto." >&2
      return 1
    fi
    export JWT_SECRET
    return 0
  fi

  python3 - <<'PY'
from pathlib import Path
import secrets

archivo = Path(".env")
lineas = archivo.read_text(encoding="utf-8").splitlines()
indice = next((i for i, linea in enumerate(lineas) if linea.startswith("JWT_SECRET=")), None)
actual = ""
if indice is not None:
    actual = lineas[indice].split("=", 1)[1].strip().strip('"').strip("'")

if actual in {"", "GENERAR_AL_PREPARAR", "ruta-compartida-docker-dev-only-change-me"} or len(actual) < 32:
    secreto = secrets.token_urlsafe(48)
    nueva_linea = "JWT_SECRET=" + secreto
    if indice is None:
        lineas.append(nueva_linea)
    else:
        lineas[indice] = nueva_linea
    archivo.write_text("\n".join(lineas) + "\n", encoding="utf-8")
    print("[Seguridad] JWT_SECRET local generado.")
PY

  JWT_SECRET="$(python3 - <<'PY'
from pathlib import Path
for linea in Path(".env").read_text(encoding="utf-8").splitlines():
    if linea.startswith("JWT_SECRET="):
        print(linea.split("=", 1)[1].strip().strip('"').strip("'"))
        break
PY
)"

  if [[ "${#JWT_SECRET}" -lt 32 ]]; then
    echo "[ERROR] No se pudo preparar JWT_SECRET." >&2
    return 1
  fi

  export JWT_SECRET
}
