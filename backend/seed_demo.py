# Archivo: backend/seed_demo.py
"""Comando que coordina el seed reproducible de desarrollo de Ruta Compartida."""
from __future__ import annotations

import os
from pathlib import Path

# La configuración prepara DB_PATH antes de importar el adaptador de persistencia.
from semillas.configuracion import (
    AHORA,
    CONTRASENA_DEMO,
    DIRECTORIO_BACKEND,
    IMAGEN_DEMO,
    ITERACIONES_HASH,
    LOCAL_AR,
    ruta_db,
)
from semillas.fechas import fecha_local, iso
from compartido.persistencia import DB_PATH, conexion, inicializar
from semillas.datos import crear_datos_demo
from semillas.alertas import sembrar_alertas_demo
from semillas.notificaciones import sembrar_notificaciones_demo
from semillas.paquetes import sembrar_paquete_demo
from semillas.reservas import guardar_reserva_demo, sembrar_reservas
from semillas.seguimiento import sembrar_seguimiento_demo
from semillas.escenarios import sembrar_escenarios
from semillas.social import sembrar_social_demo
# Reexportaciones históricas: algunos scripts importan helpers desde seed_demo.py.
from semillas.usuarios import (
    crear_hash_demo,
    guardar_conductor_demo,
    guardar_metodo_cobro_demo,
    guardar_usuario_demo,
    sembrar_cuentas,
)
from semillas.viajes import (
    guardar_evento_demo,
    guardar_viaje_demo,
    imagen_evento_demo,
    sembrar_eventos_y_viajes,
)


def main() -> None:
    # El seed solo se admite en entornos no productivos explícitos.
    entorno = os.getenv("APP_ENV", "production").strip().lower()
    if entorno not in {"development", "test", "staging"}:
        raise SystemExit("El seed está deshabilitado fuera de development, test y staging.")
    es_remota = bool(os.getenv("DATABASE_URL") or os.getenv("SUPABASE_DB_URL"))
    if es_remota and (
        entorno not in {"test", "staging"}
        or os.getenv("SEED_DEMO_ALLOW_REMOTE", "").strip().lower() != "true"
    ):
        raise SystemExit(
            "El seed remoto requiere APP_ENV=test o staging y "
            "SEED_DEMO_ALLOW_REMOTE=true en una base aislada."
        )
    inicializar()
    datos = crear_datos_demo()
    with conexion() as con:
        sembrar_cuentas(con, datos)
        sembrar_eventos_y_viajes(con, datos)
        sembrar_alertas_demo(con, datos)
        sembrar_reservas(con, datos)
        sembrar_paquete_demo(con, datos)
        sembrar_social_demo(con, datos)
        sembrar_seguimiento_demo(con, datos)
        sembrar_notificaciones_demo(con, datos)
        sembrar_escenarios(con, datos)

    # Verifica la persistencia real una vez confirmada la transacción.
    with conexion() as con:
        total_usuarios = con.execute(
            "SELECT COUNT(*) FROM usuarios WHERE google_id LIKE 'local-demo-%'"
        ).fetchone()[0]
        total_viajes = con.execute(
            "SELECT COUNT(*) FROM viajes WHERE id LIKE 'demo-viaje-%'"
        ).fetchone()[0]
        total_eventos = con.execute(
            "SELECT COUNT(*) FROM eventos WHERE id LIKE 'demo-evento-%'"
        ).fetchone()[0]
        total_alertas = con.execute(
            "SELECT COUNT(*) FROM solicitudes_viaje WHERE id LIKE 'demo-alerta-%'"
        ).fetchone()[0]

    if total_usuarios < 10 or total_viajes < 12 or total_eventos < 3 or total_alertas < 4:
        raise SystemExit(
            "[SEED] ERROR: persistencia incompleta "
            f"(usuarios={total_usuarios}, viajes={total_viajes}, eventos={total_eventos})."
        )

    destino = (
        "PostgreSQL/Supabase autorizado explícitamente"
        if os.getenv("DATABASE_URL") or os.getenv("SUPABASE_DB_URL")
        else "SQLite: " + str(Path(DB_PATH).resolve())
    )
    print("[SEED] Persistencia verificada.")
    print(f"[SEED] Destino: {destino}")
    print(f"[SEED] Usuarios demo: {total_usuarios}; viajes demo: {total_viajes}; eventos demo: {total_eventos}; alertas demo: {total_alertas}")
    print("Seed de Ruta Compartida cargado correctamente.")
    print("Conductora: " + datos.conductora["email"] + " / " + CONTRASENA_DEMO)
    print("Conductor:  " + datos.conductor["email"] + " / " + CONTRASENA_DEMO)
    print("Pasajero:   " + datos.pasajero["email"] + " / " + CONTRASENA_DEMO)
    print("Pasajero 2: " + datos.pasajero_dos["email"] + " / " + CONTRASENA_DEMO)
    print("Los eventos, vehículos y el punto GPS son datos ficticios para desarrollo.")


if __name__ == "__main__":
    main()
