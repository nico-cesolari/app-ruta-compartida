#!/usr/bin/env bash
# Archivo: iniciar_todo.sh
# Responsabilidad: Define configuración de herramientas («iniciar todo»).
# Diseño de sistemas: Configuración declarativa versionada.
# Principio SOLID: SRP: un propósito de configuración por archivo.
# @ruta-compartida-doc:v1:start
# @ruta-compartida-doc:v1:end
# Inicia backend modular, web React y Metro para Expo Development Client.
# --seed carga y verifica datos ficticios en el volumen SQLite local.
# --seed-only carga la demo y termina sin abrir Metro.
set -Eeuo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"
SEED=0
SEED_ONLY=0

for arg in "$@"; do
  case "$arg" in
    --seed) SEED=1 ;;
    --seed-only) SEED=1; SEED_ONLY=1 ;;
    -h|--help)
      echo "Uso: ./iniciar_todo.sh [--seed | --seed-only]"
      echo "  (sin opciones) Inicia backend, web React y Metro para Development Client por Docker."
      echo "  --seed          Carga viajes demo y verifica que la API móvil los devuelva."
      echo "  --seed-only     Carga la demo sin iniciar Metro ni la web."
      echo "  MOBILE_METRO_HOST permite fijar manualmente la IP LAN de la Mac."
      exit 0
      ;;
    --ios|--android|--xcode|--release|--diagnostico-teclado)
      echo "Este script inicia servicios y Metro; no compila binarios nativos." >&2
      echo "Para Android: cd mobile && npx expo prebuild && npx expo run:android." >&2
      echo "Para distribución: eas build --profile development --platform android|ios." >&2
      exit 2
      ;;
    *)
      echo "Opción desconocida: $arg" >&2
      echo "Uso: ./iniciar_todo.sh [--seed | --seed-only]" >&2
      exit 2
      ;;
  esac
done

die() { printf '\n[ERROR] %s\n' "$*" >&2; exit 1; }
command -v docker >/dev/null 2>&1 || die "Instalá Docker Desktop."
docker info >/dev/null 2>&1 || die "Docker Desktop no está iniciado."
docker compose version >/dev/null 2>&1 || die "Se requiere Docker Compose v2."
[[ -f .env.docker.example ]] || die "Falta .env.docker.example."

if [[ ! -f .env ]]; then
  cp .env.docker.example .env
  echo "[Docker] Creé .env desde .env.docker.example."
fi

source "$ROOT_DIR/scripts/configurar_secretos_locales.sh"
configurar_jwt_secret || die "No se pudo configurar un JWT_SECRET seguro."

# El Development Client corre en el teléfono y no puede usar localhost para llegar a la Mac.
LAN_HOST="${MOBILE_METRO_HOST:-}"
if [[ -z "$LAN_HOST" ]] && command -v ipconfig >/dev/null 2>&1; then
  for interfaz in en0 en1 en2 en3; do
    candidato="$(ipconfig getifaddr "$interfaz" 2>/dev/null || true)"
    if [[ -n "$candidato" && "$candidato" != 169.254.* ]]; then
      LAN_HOST="$candidato"
      break
    fi
  done
fi
if [[ -z "$LAN_HOST" ]] && command -v hostname >/dev/null 2>&1; then
  LAN_HOST="$(hostname -I 2>/dev/null | awk '{print $1}' || true)"
fi
[[ -n "$LAN_HOST" ]] || die "No pude detectar la IP LAN. Reintentá con MOBILE_METRO_HOST=192.168.x.x ./iniciar_todo.sh --seed."
[[ "$LAN_HOST" =~ ^[A-Za-z0-9.-]+$ ]] || die "MOBILE_METRO_HOST debe ser una IP/hostname, sin protocolo ni puerto."

export MOBILE_METRO_HOST="$LAN_HOST"
export EXPO_PUBLIC_API_BASE_URL="${EXPO_PUBLIC_API_BASE_URL:-http://${LAN_HOST}:8102/mobile}"
# Los viajes sembrados se marcan es_demo y la app los oculta fuera del modo demo.
# --seed habilita su visualización dentro del Development Client de Expo.
if [[ "$SEED" == "1" ]]; then
  export EXPO_PUBLIC_SEED_MODE=1
else
  export EXPO_PUBLIC_SEED_MODE="${EXPO_PUBLIC_SEED_MODE:-0}"
fi
export EXPO_DEVTOOLS_LISTEN_ADDRESS=0.0.0.0

wait_url() {
  local nombre="$1" url="$2"
  echo "[Esperando] $nombre..."
  for intento in $(seq 1 45); do
    if curl -fsS --max-time 2 "$url" >/dev/null 2>&1; then
      echo "[OK] $nombre responde: $url"
      return 0
    fi
    sleep 2
  done
  echo "[ERROR] $nombre no respondió en $url." >&2
  docker compose logs --tail=80 "$nombre" >&2 || true
  return 1
}

sembrar_demo() {
  local destino_db permitir_seed_remoto
  destino_db="$(docker compose exec -T api python -c 'import os; print("remota" if os.getenv("DATABASE_URL") or os.getenv("SUPABASE_DB_URL") else "sqlite")')"
  permitir_seed_remoto="$(docker compose exec -T api python -c 'import os; print(os.getenv("SEED_DEMO_ALLOW_REMOTE", "").strip().lower())')"

  if [[ "$destino_db" == "remota" && "$permitir_seed_remoto" != "true" ]]; then
    die "[SEED] La API usa una base PostgreSQL/Supabase remota. Por seguridad no se cargará la demo allí. Para un proyecto exclusivo de demo/staging, configurá SEED_DEMO_ALLOW_REMOTE=true en .env y volvé a intentarlo."
  fi

  if [[ "$destino_db" == "remota" ]]; then
    echo "[SEED] La API usa una base remota con seed explícitamente habilitado."
  else
    echo "[SEED] Cargando ejemplos en la SQLite persistente que usa la API."
  fi

  # No borrar DATABASE_URL/SUPABASE_DB_URL en este proceso: el seed debe escribir
  # en la misma persistencia que consulta la API. seed_demo.py mantiene el bloqueo remoto.
  if ! docker compose exec -T api python seed_demo.py; then
    docker compose logs --tail=100 api >&2 || true
    die "No se pudo cargar la demo en la base de datos de la API. Revisá el log de api."
  fi
  docker compose exec -T api python - <<'PYSEEDVERIFY'
import db
with db.conexion() as con:
    usuarios = con.execute("SELECT COUNT(*) FROM usuarios WHERE google_id LIKE 'local-demo-%'").fetchone()[0]
    viajes = con.execute("SELECT COUNT(*) FROM viajes WHERE id LIKE 'demo-viaje-%'").fetchone()[0]
    eventos = con.execute("SELECT COUNT(*) FROM eventos WHERE id LIKE 'demo-evento-%'").fetchone()[0]
    paquetes = con.execute(
        "SELECT COUNT(*) FROM paquetes WHERE id = 'demo-paquete-pendiente' "
        "AND estado = 'pendiente_pago' AND estado_pago_sena = 'pendiente' "
        "AND metodo_pago_sena = 'mercadopago'"
    ).fetchone()[0]
print(f"[SEED] Usuarios demo: {usuarios}; viajes demo: {viajes}; eventos demo: {eventos}; paquetes pendientes de seña: {paquetes}")
if usuarios < 10 or viajes < 20 or eventos < 3 or paquetes < 1:
    raise SystemExit(
        "[SEED] ERROR: la demo está incompleta. Se esperan al menos "
        "10 usuarios, 20 viajes de prueba, 3 eventos y el paquete pendiente de seña."
    )
print("[SEED] OK: el escenario completo de viajes y el flujo de paquete están guardados en la persistencia configurada para la API.")
PYSEEDVERIFY
}

if [[ "$SEED_ONLY" == "1" ]]; then
  docker compose up -d --build api
  wait_url api http://127.0.0.1:8102/mobile/health
  sembrar_demo
  docker compose stop api >/dev/null
  echo "[SEED] Datos guardados en la persistencia configurada para la API."
  exit 0
fi

# El dashboard privado necesita su propia clave. En desarrollo se genera una
# sola vez si está vacía y queda guardada únicamente en el .env local.
if [[ -z "${DASHBOARD_ADMIN_USER:-}" ]]; then
  DASHBOARD_ADMIN_USER="$(python3 - <<PYUSER
from pathlib import Path
for linea in Path(".env").read_text(encoding="utf-8").splitlines():
    if linea.startswith("DASHBOARD_ADMIN_USER="):
        print(linea.split("=", 1)[1].strip().strip(chr(34)).strip(chr(39)))
        break
PYUSER
)"
fi
export DASHBOARD_ADMIN_USER="${DASHBOARD_ADMIN_USER:-admin}"
CLAVE_SOPORTE_GENERADA="$(python3 - <<'PYTOKEN'
from pathlib import Path
import secrets

archivo = Path(".env")
lineas = archivo.read_text(encoding="utf-8").splitlines()
for linea in lineas:
    if linea.startswith("SUPPORT_ADMIN_TOKEN="):
        actual = linea.split("=", 1)[1].strip().strip('"').strip("'")
        if actual:
            print("")
            raise SystemExit(0)
        break
else:
    lineas.append("SUPPORT_ADMIN_TOKEN=")

clave = secrets.token_urlsafe(48)
encontrada = False
for indice, linea in enumerate(lineas):
    if linea.startswith("SUPPORT_ADMIN_TOKEN="):
        lineas[indice] = "SUPPORT_ADMIN_TOKEN=" + clave
        encontrada = True
        break
if not encontrada:
    lineas.append("SUPPORT_ADMIN_TOKEN=" + clave)
archivo.write_text("\n".join(lineas) + "\n", encoding="utf-8")
print(clave)
PYTOKEN
)"
if [[ -n "$CLAVE_SOPORTE_GENERADA" ]]; then
  echo "[Soporte] Credenciales iniciales del Dashboard del equipo:"
  echo "  Usuario: ${DASHBOARD_ADMIN_USER:-admin}"
  echo "  Contraseña: $CLAVE_SOPORTE_GENERADA"
  echo "[Soporte] La contraseña queda guardada solo localmente en .env como SUPPORT_ADMIN_TOKEN."
else
  echo "[Soporte] Usuario del Dashboard: ${DASHBOARD_ADMIN_USER:-admin}"
  echo "[Soporte] La contraseña ya está configurada en .env (no se vuelve a imprimir). Para recuperarla, ejecutá: grep '^SUPPORT_ADMIN_TOKEN=' .env"
fi

echo "[Red] Metro Development Client: el QR válido aparece en la salida de Expo debajo."
echo "[Red] Abrilo con Ruta Compartida Development Client instalada; Expo Go no es compatible con este proyecto."
echo "[Red] Backend modular: http://${LAN_HOST}:8102/mobile"
echo "[Web] Dashboard React: http://localhost:5173"
docker compose up -d --build api web worker
wait_url api http://127.0.0.1:8102/mobile/health
wait_url web http://127.0.0.1:5173

if [[ "$SEED" == "1" ]]; then
  sembrar_demo
  echo "[SEED] Comprobando los viajes desde la API móvil (con autenticación)..."
  if ! docker compose exec -T api python - <<'PYSEEDAPI'
import json
import urllib.error
import urllib.request
import db

base = "http://127.0.0.1:8102/mobile"
with db.conexion() as con:
    usuario_demo = con.execute(
        "SELECT fecha_nacimiento FROM usuarios WHERE google_id = ?",
        ("local-demo-pasajero",),
    ).fetchone()
if not usuario_demo or not usuario_demo["fecha_nacimiento"]:
    raise SystemExit("[SEED] ERROR: el pasajero demo no tiene fecha de nacimiento guardada.")

credenciales = {
    "email": "pasajero@rutacompartida.demo",
    "password": "RutaDemo2026!",
    "fecha_nacimiento": usuario_demo["fecha_nacimiento"],
}

try:
    solicitud_login = urllib.request.Request(
        f"{base}/auth/login",
        data=json.dumps(credenciales).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(solicitud_login, timeout=15) as respuesta:
        sesion = json.load(respuesta)

    token = sesion.get("token") or sesion.get("access_token")
    if not token:
        raise SystemExit(
            "[SEED] ERROR: el login respondió correctamente, pero no devolvió "
            f"un token. Campos recibidos: {list(sesion.keys())}"
        )

    solicitud_viajes = urllib.request.Request(
        f"{base}/viajes",
        headers={"Authorization": f"Bearer {token}"},
    )
    with urllib.request.urlopen(solicitud_viajes, timeout=15) as respuesta:
        datos = json.load(respuesta)

    viajes = datos.get("viajes", []) if isinstance(datos, dict) else []
    demo = [
        viaje for viaje in viajes
        if str(viaje.get("id", "")).startswith("demo-viaje-")
    ]
    # Recorridos que deben estar publicados y ser visibles para pasajeros.
    # Incluye rutas regionales para probar búsqueda, filtros y disponibilidad.
    esperados = {
        "demo-viaje-vm-cordoba",
        "demo-viaje-trigo-ida",
        "demo-viaje-trigo-vuelta",
        "demo-viaje-vm-bell-ville",
        "demo-viaje-leones-cordoba",
        "demo-viaje-cordoba-leones",
        "demo-viaje-leones-villa-maria",
        "demo-viaje-leones-bell-ville",
        "demo-viaje-bell-ville-leones",
        "demo-viaje-leones-rosario",
        "demo-viaje-villa-maria-leones",
    }
    ids_recibidos = {str(viaje.get("id", "")) for viaje in demo}
    faltantes = sorted(esperados - ids_recibidos)
    print(
        f"[SEED] La API móvil devuelve {len(viajes)} viajes; "
        f"{len(demo)} son demo."
    )
    if faltantes:
        for viaje_id in faltantes:
            solicitud_detalle = urllib.request.Request(
                f"{base}/viajes/{viaje_id}",
                headers={"Authorization": f"Bearer {token}"},
            )
            try:
                with urllib.request.urlopen(solicitud_detalle, timeout=15) as respuesta:
                    detalle = json.load(respuesta)
                print(
                    f"[SEED] Diagnóstico {viaje_id}: "
                    f"estado={detalle.get('estado')!r}, "
                    f"salida={detalle.get('fecha_salida')!r}, "
                    f"asientos={detalle.get('asientos_disponibles')!r}/"
                    f"{detalle.get('asientos_totales')!r}, "
                    f"es_demo={detalle.get('es_demo')!r}."
                )
            except urllib.error.HTTPError as error:
                print(f"[SEED] Diagnóstico {viaje_id}: detalle HTTP {error.code}.")
        raise SystemExit(
            "[SEED] ERROR: faltan viajes demo en la respuesta autenticada de la API: "
            + ", ".join(faltantes)
            + ". El diagnóstico anterior muestra si están cancelados, vencidos o sin plazas."
        )
    print(
        f"[SEED] OK: los {len(esperados)} recorridos principales de prueba "
        "son visibles por la API móvil."
    )

except urllib.error.HTTPError as error:
    detalle = error.read().decode("utf-8", errors="replace")
    raise SystemExit(f"[SEED] ERROR HTTP {error.code}: {detalle}")
except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as error:
    raise SystemExit(f"[SEED] ERROR al consultar la API móvil: {error}")
PYSEEDAPI
  then
    docker compose logs --tail=100 api >&2 || true
    die "No se pudo verificar la demo por la API móvil. La autenticación de la API se mantiene activa."
  fi
fi

echo
echo "Servicios listos para Expo Development Client:"
echo "  API móvil: http://${LAN_HOST}:8102/mobile/health"
echo "  Salud backend: http://localhost:8102/health"
echo "  Web React: http://localhost:5173"
echo "  Metro: exp://${LAN_HOST}:9000"
echo "  Mac e iPhone/Android deben estar en la misma Wi-Fi."
echo "  Instalá el Development Client de EAS y escaneá el QR con esa app."
if [[ "$SEED" == "1" ]]; then
  echo
  echo "Cuentas de demostración:"
  echo "  Pasajero:   pasajero@rutacompartida.demo / RutaDemo2026!"
  echo "  Conductora: conductora@rutacompartida.demo / RutaDemo2026!"
  echo "  Conductor:  conductor@rutacompartida.demo / RutaDemo2026!"
  echo "  Pasajera 2: pasajero2@rutacompartida.demo / RutaDemo2026!"
fi
echo
echo "Ctrl+C detiene los servicios del proyecto sin borrar los datos."

cleanup() {
  local codigo=$?
  trap - EXIT INT TERM

  if [[ "$codigo" == "0" || "$codigo" == "130" || "$codigo" == "143" ]]; then
    echo
    echo "[Docker] Deteniendo servicios; los volúmenes se conservan..."
    docker compose --profile mobile down --remove-orphans >/dev/null 2>&1 || true
  else
    echo >&2
    echo "[Docker] Expo/Metro terminó con error (código $codigo)." >&2
    echo "[Docker] Se mantienen API, worker y web en ejecución para diagnóstico." >&2
    echo "[Docker] Revisá: docker compose --profile mobile logs --tail=150 expo-dev-client" >&2
    echo "[Docker] Para detener todo manualmente: docker compose --profile mobile down" >&2
  fi

  exit "$codigo"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# Elimina contenedores huérfanos de la antigua configuración Expo Go.
docker compose --profile mobile up --build --remove-orphans expo-dev-client
