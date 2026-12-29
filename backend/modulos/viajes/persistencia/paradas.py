# Archivo: backend/modulos/viajes/persistencia/paradas.py
"""Consultas y escrituras de paradas de viaje."""
from __future__ import annotations

import sqlite3
from typing import Any


def obtener_viaje(con: sqlite3.Connection, viaje_id: str) -> Any:
    return con.execute(
        """SELECT id, conductor_id, estado, origen, destino
           FROM viajes WHERE id = ?""",
        (viaje_id,),
    ).fetchone()


def obtener_viaje_gestion(con: sqlite3.Connection, viaje_id: str) -> Any:
    return con.execute(
        "SELECT conductor_id, estado FROM viajes WHERE id = ?", (viaje_id,)
    ).fetchone()


def tiene_reserva_aceptada(
    con: sqlite3.Connection, viaje_id: str, pasajero_id: str
) -> bool:
    return con.execute(
        """SELECT 1 FROM solicitudes_reserva
           WHERE viaje_id = ? AND pasajero_id = ? AND estado = 'aceptada' LIMIT 1""",
        (viaje_id, pasajero_id),
    ).fetchone() is not None


def listar_paradas(con: sqlite3.Connection, viaje_id: str) -> list[Any]:
    return con.execute(
        "SELECT * FROM paradas_viaje WHERE viaje_id = ? ORDER BY orden ASC",
        (viaje_id,),
    ).fetchall()


def obtener_seguimiento(con: sqlite3.Connection, viaje_id: str) -> Any:
    return con.execute(
        "SELECT iniciado, finalizado FROM seguimiento_viajes WHERE viaje_id = ?",
        (viaje_id,),
    ).fetchone()


def obtener_ultima_orden(con: sqlite3.Connection, viaje_id: str) -> int:
    fila = con.execute(
        "SELECT COALESCE(MAX(orden), 0) AS orden FROM paradas_viaje WHERE viaje_id = ?",
        (viaje_id,),
    ).fetchone()
    return int(fila["orden"] or 0)


def insertar_parada(con: sqlite3.Connection, datos: dict[str, Any]) -> None:
    con.execute(
        """INSERT INTO paradas_viaje
           (id, viaje_id, conductor_id, orden, nombre, latitud, longitud,
            estado, creado, actualizado)
           VALUES (:id, :viaje_id, :conductor_id, :orden, :nombre, :latitud,
            :longitud, 'pendiente', :creado, :actualizado)""",
        datos,
    )


def listar_pasajeros_aceptados(con: sqlite3.Connection, viaje_id: str) -> list[Any]:
    return con.execute(
        """SELECT pasajero_id, id FROM solicitudes_reserva
           WHERE viaje_id = ? AND estado = 'aceptada'""",
        (viaje_id,),
    ).fetchall()


def obtener_parada(
    con: sqlite3.Connection, viaje_id: str, parada_id: str
) -> Any:
    return con.execute(
        "SELECT * FROM paradas_viaje WHERE id = ? AND viaje_id = ?",
        (parada_id, viaje_id),
    ).fetchone()


def actualizar_estado(
    con: sqlite3.Connection, parada_id: str, estado: str, actualizado: str
) -> None:
    con.execute(
        "UPDATE paradas_viaje SET estado = ?, actualizado = ? WHERE id = ?",
        (estado, actualizado, parada_id),
    )


def eliminar_parada(con: sqlite3.Connection, parada_id: str) -> None:
    con.execute("DELETE FROM paradas_viaje WHERE id = ?", (parada_id,))


def reordenar_paradas(con: sqlite3.Connection, viaje_id: str, orden: int) -> None:
    con.execute(
        """UPDATE paradas_viaje SET orden = orden - 1
           WHERE viaje_id = ? AND orden > ?""",
        (viaje_id, orden),
    )


def listar_por_viajes(con: sqlite3.Connection, viaje_ids: list[str]) -> dict[str, list[str]]:
    """Obtiene las paradas ordenadas de una página de viajes en una sola consulta."""
    ids = tuple(dict.fromkeys(
        str(viaje_id).strip()
        for viaje_id in viaje_ids
        if isinstance(viaje_id, str) and str(viaje_id).strip()
    ))
    if not ids:
        return {}
    if len(ids) > 200:
        raise ValueError("Se pueden consultar hasta 200 viajes para recuperar sus paradas.")
    marcadores = ", ".join("?" for _ in ids)
    filas = con.execute(
        f"""SELECT viaje_id, nombre
            FROM paradas_viaje
            WHERE viaje_id IN ({marcadores})
            ORDER BY viaje_id, orden""",
        ids,
    ).fetchall()
    resultado = {viaje_id: [] for viaje_id in ids}
    for fila in filas:
        resultado[str(fila["viaje_id"])].append(str(fila["nombre"]))
    return resultado
