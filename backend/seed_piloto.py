# Archivo: backend/seed_piloto.py
"""Carga perfiles de conductores, vehículos y licencias ficticias para el piloto.

No crea credenciales, pasajeros de muestra, recorridos, viajes, eventos,
reservas, pagos, conversaciones, notificaciones ni actividad.
"""
from __future__ import annotations

import os
from datetime import datetime, timezone
from pathlib import Path

# Carga .env y resuelve DB_PATH antes de importar la conexión.
from semillas.configuracion import ruta_db as ruta_db_configurada
from compartido.cifrado_correo import preparar_correo
from compartido.modo_piloto import modo_piloto_activo
from compartido.persistencia import conexion
from semillas.usuarios import guardar_conductor_demo


def _exigir_confirmacion() -> None:
    if os.getenv("PILOT_SEED_ENABLE", "").strip().lower() != "true":
        raise SystemExit("Para cargar datos piloto definí PILOT_SEED_ENABLE=true.")
    if not modo_piloto_activo():
        raise SystemExit("El modo piloto está desactivado; no se cargaron datos.")
    entorno = os.getenv("APP_ENV", "production").strip().lower()
    if entorno not in {"production", "staging", "development", "test"}:
        raise SystemExit("APP_ENV no es válido para cargar datos piloto.")
    base_remota = bool(os.getenv("DATABASE_URL") or os.getenv("SUPABASE_DB_URL"))
    if base_remota and os.getenv("PILOT_SEED_ALLOW_REMOTE", "").strip().lower() != "true":
        raise SystemExit(
            "La carga sobre una base remota requiere PILOT_SEED_ALLOW_REMOTE=true "
            "y una base de piloto aislada."
        )


def _usuario_demo(con, *, usuario: dict[str, str]) -> None:
    correo_cifrado, correo_hash = preparar_correo(usuario["email"])
    con.execute(
        """INSERT INTO usuarios
           (google_id, email, email_hash, nombre, foto, fecha_nacimiento,
            nombre_confirmado, ciudad, bio)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
           ON CONFLICT(google_id) DO UPDATE SET
             email = excluded.email,
             email_hash = excluded.email_hash,
             nombre = excluded.nombre,
             foto = excluded.foto,
             fecha_nacimiento = excluded.fecha_nacimiento,
             nombre_confirmado = 1,
             ciudad = excluded.ciudad,
             bio = excluded.bio""",
        (
            usuario["google_id"], correo_cifrado, correo_hash,
            usuario["nombre"], usuario["foto"], usuario["fecha_nacimiento"],
            usuario["ciudad"], usuario["bio"],
        ),
    )
    con.execute("DELETE FROM roles_usuario WHERE usuario_id = ?", (usuario["google_id"],))
    con.executemany(
        "INSERT INTO roles_usuario (usuario_id, rol) VALUES (?, ?)",
        [(usuario["google_id"], "conductor"), (usuario["google_id"], "pasajero")],
    )


def _datos_piloto() -> tuple[dict[str, str], dict[str, str]]:
    """Define dos perfiles ficticios, sin eventos ni viajes de demostración."""
    conductor = {
        "google_id": "piloto-demo-conductor-mateo",
        "email": "mateo.rios@rutacompartida.demo",
        "nombre": "Mateo Ríos",
        "fecha_nacimiento": "1990-04-12",
        "foto": "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=320&h=320&fit=crop&crop=faces&auto=format&q=85",
        "ciudad": "Villa María, Córdoba",
        "bio": "Perfil ficticio para conocer cómo se presenta una persona conductora en Ruta Compartida.",
    }
    conductora = {
        "google_id": "piloto-demo-conductora-lucia",
        "email": "lucia.fernandez@rutacompartida.demo",
        "nombre": "Lucía Fernández",
        "fecha_nacimiento": "1992-09-23",
        "foto": "https://images.unsplash.com/photo-1526080652727-5b77f74eacd2?w=320&h=320&fit=crop&crop=faces&auto=format&q=85",
        "ciudad": "Leones, Córdoba",
        "bio": "Perfil ficticio para explorar la comunidad antes del lanzamiento.",
    }
    return conductor, conductora


def _guardar_vehiculo_piloto(
    con,
    *,
    usuario_id: str,
    marca: str,
    modelo: str,
    anio: int,
    patente: str,
    color: str,
    foto: str,
) -> None:
    """Mantiene el vehículo de muestra disponible en la flota web de cada perfil."""
    ahora = datetime.now(timezone.utc).isoformat()
    con.execute(
        """INSERT INTO vehiculos_conductor (
             id, usuario_id, marca_modelo, marca, modelo, tipo_vehiculo, anio,
             patente, color, foto_vehiculo, estado, estado_patente, es_principal,
             creado, actualizado, revision
           ) VALUES (?, ?, ?, ?, ?, 'auto', ?, ?, ?, ?, 'activo', 'verificada', 1, ?, ?, 1)
           ON CONFLICT(id) DO UPDATE SET
             marca_modelo = excluded.marca_modelo,
             marca = excluded.marca,
             modelo = excluded.modelo,
             tipo_vehiculo = excluded.tipo_vehiculo,
             anio = excluded.anio,
             patente = excluded.patente,
             color = excluded.color,
             foto_vehiculo = excluded.foto_vehiculo,
             estado = 'activo',
             estado_patente = 'verificada',
             es_principal = 1,
             actualizado = excluded.actualizado,
             revision = vehiculos_conductor.revision + 1""",
        (
            "legacy-" + usuario_id, usuario_id, f"{marca} {modelo}", marca,
            modelo, anio, patente, color, foto, ahora, ahora,
        ),
    )


def _limpiar_recorridos_piloto(con) -> None:
    """Retira únicamente el antiguo escenario ficticio creado por este seed."""
    prefijo = "piloto-demo-viaje-%"
    for tabla in (
        "calificaciones",
        "confirmaciones_cobro",
        "seguimiento_viajes",
        "paradas_viaje",
        "solicitudes_reserva",
    ):
        con.execute(f"DELETE FROM {tabla} WHERE viaje_id LIKE ?", (prefijo,))
    con.execute("DELETE FROM viajes WHERE id LIKE ?", (prefijo,))
    con.execute(
        "DELETE FROM eventos WHERE id LIKE 'piloto-demo-evento-%'"
    )


def main() -> None:
    _exigir_confirmacion()
    conductor, conductora = _datos_piloto()
    with conexion() as con:
        _limpiar_recorridos_piloto(con)
        for usuario, marca, modelo, anio, patente, color, foto in (
            (
                conductor, "Toyota", "Corolla", 2022, "DEMO001", "Blanco",
                "https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=900&auto=format&q=85",
            ),
            (
                conductora, "Volkswagen", "Polo", 2023, "DEMO002", "Gris",
                "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=900&auto=format&q=85",
            ),
        ):
            _usuario_demo(con, usuario=usuario)
            guardar_conductor_demo(
                con, usuario["google_id"], f"{marca} {modelo}", anio,
                patente, color, foto,
            )
            _guardar_vehiculo_piloto(
                con, usuario_id=usuario["google_id"], marca=marca, modelo=modelo,
                anio=anio, patente=patente, color=color, foto=foto,
            )

    with conexion() as con:
        ids = ("piloto-demo-conductor-mateo", "piloto-demo-conductora-lucia")
        conductores = con.execute(
            "SELECT COUNT(*) FROM usuarios WHERE google_id IN (?, ?)", ids
        ).fetchone()[0]
        vehiculos = con.execute(
            """SELECT COUNT(*) FROM vehiculos_conductor
               WHERE usuario_id IN (?, ?) AND estado = 'activo'""", ids
        ).fetchone()[0]
        viajes = con.execute(
            "SELECT COUNT(*) FROM viajes WHERE id LIKE 'piloto-demo-viaje-%'"
        ).fetchone()[0]
        eventos = con.execute(
            "SELECT COUNT(*) FROM eventos WHERE id LIKE 'piloto-demo-evento-%'"
        ).fetchone()[0]
    if conductores != 2 or vehiculos != 2 or viajes != 0 or eventos != 0:
        raise SystemExit(
            "Carga piloto incompleta "
            f"(conductores={conductores}, vehículos={vehiculos}, "
            f"viajes={viajes}, eventos={eventos})."
        )
    destino = (
        "PostgreSQL/Supabase autorizado explícitamente"
        if os.getenv("DATABASE_URL") or os.getenv("SUPABASE_DB_URL")
        else "SQLite: " + str(Path(ruta_db_configurada).resolve())
    )
    print("[PILOTO] Perfiles de muestra verificados.")
    print(f"[PILOTO] Destino: {destino}")
    print("[PILOTO] Conductores: 2 · Vehículos de muestra: 2.")
    print("[PILOTO] Viajes: 0 · Eventos: 0 · Reservas: 0 · Pagos: 0 · Mensajes: 0 · Actividad: 0.")


if __name__ == "__main__":
    main()
