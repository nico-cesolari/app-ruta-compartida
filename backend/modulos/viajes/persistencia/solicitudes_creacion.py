# Archivo: backend/modulos/viajes/persistencia/solicitudes_creacion.py
"""Consultas y escrituras de solicitudes de reserva."""
from __future__ import annotations

import sqlite3
from datetime import datetime, timezone
from typing import Any


def obtener_viaje(con: sqlite3.Connection, viaje_id: str) -> Any:
    return con.execute(
        "SELECT * FROM viajes WHERE id = ?", (viaje_id,)
    ).fetchone()


def tiene_solicitud_activa(
    con: sqlite3.Connection, viaje_id: str, pasajero_id: str
) -> bool:
    return con.execute(
        """SELECT 1 FROM solicitudes_reserva
           WHERE viaje_id = ? AND pasajero_id = ?
             AND estado IN ('pendiente', 'aceptada') LIMIT 1""",
        (viaje_id, pasajero_id),
    ).fetchone() is not None


def obtener_nombre_pasajero(con: sqlite3.Connection, usuario_id: str) -> str | None:
    fila = con.execute(
        "SELECT nombre FROM usuarios WHERE google_id = ?", (usuario_id,)
    ).fetchone()
    return fila["nombre"] if fila else None


def listar_reservas_activas_por_identidades(
    con: sqlite3.Connection, identidades_hash: list[str], desde, hasta,
) -> list[Any]:
    """Busca identidades dentro de una ventana de salidas normalizada a UTC.

    Los viajes nuevos se guardan en UTC y la migración versionada normaliza
    los timestamps históricos. Por eso el rango puede filtrarse en SQL sin
    comparar offsets ISO incompatibles. El dominio conserva la validación
    exacta de intervalos para descartar falsos positivos de duración.
    """
    if desde is None or hasta is None:
        raise ValueError("La búsqueda por identidad requiere una ventana temporal.")
    limite_inferior = _limite_iso_utc(desde)
    limite_superior = _limite_iso_utc(hasta)
    if limite_inferior >= limite_superior:
        raise ValueError("La ventana temporal debe tener un límite inferior anterior al superior.")

    hashes = tuple(sorted({
        valor for valor in identidades_hash
        if isinstance(valor, str) and valor.startswith("k1:")
    }))
    if not hashes:
        return []

    placeholders = ", ".join("?" for _ in hashes)
    return con.execute(
        f"""SELECT DISTINCT s.viaje_id, s.pasajero_id, s.pasajeros_json,
                    v.fecha_salida, v.origen_latitud, v.origen_longitud,
                    v.destino_latitud, v.destino_longitud
             FROM solicitudes_identidades_activas i
             JOIN solicitudes_reserva s ON s.id = i.solicitud_id
             JOIN viajes v ON v.id = s.viaje_id
             WHERE i.identidad_hash IN ({placeholders})
               AND s.estado IN ('pendiente', 'aceptada')
               AND v.estado IN ('publicado', 'completo')
                AND v.fecha_salida >= ? AND v.fecha_salida < ?""",
        (*hashes, limite_inferior, limite_superior),
    ).fetchall()


def _limite_iso_utc(valor: datetime) -> str:
    """Serializa límites de consulta en el mismo formato que fecha_salida persistida."""
    if not isinstance(valor, datetime) or valor.tzinfo is None or valor.utcoffset() is None:
        raise ValueError("Los límites de la ventana temporal deben incluir zona horaria.")
    return valor.astimezone(timezone.utc).isoformat(
        timespec="microseconds",
    ).replace("+00:00", "Z")


def listar_reservas_activas_para_solapamiento(
    con: sqlite3.Connection, desde=None, hasta=None,
) -> list[Any]:
    """Devuelve las reservas activas cuya salida puede solaparse con la ventana.

    Sin límites conserva la consulta histórica para consumidores compatibles.
    """
    if (desde is None) != (hasta is None):
        raise ValueError("La ventana temporal requiere ambos límites.")

    consulta = """SELECT s.viaje_id, s.pasajero_id, s.pasajeros_json,
                         v.fecha_salida, v.origen_latitud, v.origen_longitud,
                         v.destino_latitud, v.destino_longitud
                  FROM viajes v
                  JOIN solicitudes_reserva s ON s.viaje_id = v.id
                  WHERE s.estado IN ('pendiente', 'aceptada')
                    AND v.estado IN ('publicado', 'completo')"""
    if desde is None:
        return con.execute(consulta).fetchall()

    limite_inferior = desde.isoformat(timespec="microseconds").replace("+00:00", "Z")
    limite_superior = hasta.isoformat(timespec="microseconds").replace("+00:00", "Z")
    return con.execute(
        consulta + " AND v.fecha_salida >= ? AND v.fecha_salida < ?",
        (limite_inferior, limite_superior),
    ).fetchall()


def insertar_solicitud(con: sqlite3.Connection, datos: dict[str, Any]) -> None:
    con.execute(
        """INSERT INTO solicitudes_reserva
           (id, viaje_id, pasajero_id, cantidad_asientos, motivo_viaje, detalle_motivo_viaje, asientos_ids, metodo_pago,
            pasajeros_json, viaja_con_mascota, cantidad_mascotas, detalle_mascotas,
            viaja_con_bebe, cantidad_bebes, detalle_bebes, confirmo_condiciones_bebe,
            estado, creado, actualizado)
           VALUES (:id, :viaje_id, :pasajero_id, :cantidad_asientos, :motivo_viaje, :detalle_motivo_viaje, :asientos_ids,
            :metodo_pago, :pasajeros_json, :viaja_con_mascota, :cantidad_mascotas,
            :detalle_mascotas, :viaja_con_bebe, :cantidad_bebes, :detalle_bebes,
            :confirmo_condiciones_bebe, :estado, :creado, :actualizado)""",
        {**{"estado": "pendiente"}, **datos},
    )


def obtener_idempotencia(
    con: sqlite3.Connection, usuario_id: str, clave_hash: str,
) -> Any:
    """Busca una clave de idempotencia dentro del ámbito de una cuenta."""
    return con.execute(
        """SELECT huella_solicitud, solicitud_id
           FROM solicitudes_idempotencia
           WHERE usuario_id = ? AND clave_hash = ?""",
        (usuario_id, clave_hash),
    ).fetchone()


def registrar_idempotencia(
    con: sqlite3.Connection, usuario_id: str, clave_hash: str,
    huella_solicitud: str, solicitud_id: str, creado: str,
) -> None:
    """Persiste la clave en la misma transacción que crea la reserva."""
    con.execute(
        """INSERT INTO solicitudes_idempotencia
           (usuario_id, clave_hash, huella_solicitud, solicitud_id, creado)
           VALUES (?, ?, ?, ?, ?)""",
        (usuario_id, clave_hash, huella_solicitud, solicitud_id, creado),
    )


def obtener_solicitud(con: sqlite3.Connection, solicitud_id: str) -> Any:
    return con.execute(
        "SELECT * FROM solicitudes_reserva WHERE id = ?", (solicitud_id,)
    ).fetchone()
