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
