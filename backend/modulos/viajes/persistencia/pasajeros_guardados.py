# Archivo: backend/modulos/viajes/persistencia/pasajeros_guardados.py
"""Persistencia de pasajeros guardados del propietario."""
from __future__ import annotations

import sqlite3
from typing import Any


def listar_pasajeros(con: sqlite3.Connection, propietario_id: str) -> list[Any]:
    return con.execute(
        """SELECT id, usuario_id, nombre, apellido, fecha_nacimiento, nacionalidad,
                  genero, creado, actualizado
           FROM pasajeros_guardados WHERE propietario_id = ?
           ORDER BY actualizado DESC, lower(nombre) LIMIT 200""",
        (propietario_id,),
    ).fetchall()


def buscar_por_usuario(
    con: sqlite3.Connection, propietario_id: str, usuario_id: str
) -> Any:
    return con.execute(
        """SELECT id FROM pasajeros_guardados
           WHERE propietario_id = ? AND usuario_id = ? LIMIT 1""",
        (propietario_id, usuario_id),
    ).fetchone()


def buscar_invitado(
    con: sqlite3.Connection, propietario_id: str, nombre: str, apellido: str
) -> Any:
    return con.execute(
        """SELECT id FROM pasajeros_guardados
           WHERE propietario_id = ? AND usuario_id IS NULL
             AND lower(nombre) = lower(?) AND lower(apellido) = lower(?)
           LIMIT 1""",
        (propietario_id, nombre, apellido),
    ).fetchone()


def actualizar_registrado(
    con: sqlite3.Connection, pasajero_id: str, propietario_id: str,
    datos: dict[str, Any], actualizado: str,
) -> None:
    con.execute(
        """UPDATE pasajeros_guardados
           SET nombre = ?, apellido = ?, fecha_nacimiento = ?, nacionalidad = ?,
               genero = ?, actualizado = ?
           WHERE id = ? AND propietario_id = ?""",
        (
            datos["nombre"], datos["apellido"], datos["fecha_nacimiento"],
            datos["nacionalidad"], datos["genero"], actualizado,
            pasajero_id, propietario_id,
        ),
    )


def actualizar_invitado(
    con: sqlite3.Connection, pasajero_id: str, propietario_id: str,
    datos: dict[str, Any], actualizado: str,
) -> None:
    con.execute(
        """UPDATE pasajeros_guardados
           SET fecha_nacimiento = ?, nacionalidad = ?, genero = ?, actualizado = ?
           WHERE id = ? AND propietario_id = ?""",
        (
            datos["fecha_nacimiento"], datos["nacionalidad"], datos["genero"],
            actualizado, pasajero_id, propietario_id,
        ),
    )


def insertar_pasajero(
    con: sqlite3.Connection, pasajero_id: str, propietario_id: str,
    datos: dict[str, Any], creado: str,
) -> None:
    con.execute(
        """INSERT INTO pasajeros_guardados
           (id, propietario_id, usuario_id, nombre, apellido, fecha_nacimiento,
            nacionalidad, genero, creado, actualizado)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            pasajero_id, propietario_id, datos["usuario_id"], datos["nombre"],
            datos["apellido"], datos["fecha_nacimiento"], datos["nacionalidad"],
            datos["genero"], creado, creado,
        ),
    )


def obtener_pasajero(con: sqlite3.Connection, pasajero_id: str) -> Any:
    return con.execute(
        "SELECT * FROM pasajeros_guardados WHERE id = ?", (pasajero_id,)
    ).fetchone()


def eliminar_pasajero(
    con: sqlite3.Connection, pasajero_id: str, propietario_id: str
) -> bool:
    cursor = con.execute(
        "DELETE FROM pasajeros_guardados WHERE id = ? AND propietario_id = ?",
        (pasajero_id, propietario_id),
    )
    return cursor.rowcount > 0
