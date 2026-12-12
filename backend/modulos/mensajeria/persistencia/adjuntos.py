# Archivo: backend/modulos/mensajeria/persistencia/adjuntos.py
"""Consultas SQL para adjuntos y reportes de conversaciones."""
from __future__ import annotations

import sqlite3
from typing import Any

from .tablas_chat import TABLAS_CHAT


def obtener_conversacion(
    con: sqlite3.Connection, conversacion_id: str, es_chat_amigos: bool,
) -> Any:
    tipo = "amigo" if es_chat_amigos else "viaje"
    tabla = TABLAS_CHAT[tipo][0]
    return con.execute(
        f"SELECT * FROM {tabla} WHERE id = ?", (conversacion_id,),
    ).fetchone()


def insertar_mensaje(
    con: sqlite3.Connection, mensaje_id: str, conversacion_id: str,
    usuario_id: str, contenido: str, creado: str, es_chat_amigos: bool,
) -> Any:
    tipo = "amigo" if es_chat_amigos else "viaje"
    tabla = TABLAS_CHAT[tipo][1]
    con.execute(
        f"""INSERT INTO {tabla}
            (id, conversacion_id, autor_id, contenido, creado, leido)
            VALUES (?, ?, ?, ?, ?, 0)""",
        (mensaje_id, conversacion_id, usuario_id, contenido, creado),
    )
    return con.execute(
        f"""SELECT m.*, u.nombre AS autor_nombre, u.foto AS autor_foto
            FROM {tabla} m JOIN usuarios u ON u.google_id = m.autor_id
            WHERE m.id = ?""",
        (mensaje_id,),
    ).fetchone()


def obtener_mensaje(
    con: sqlite3.Connection, mensaje_id: str,
    conversacion_id: str, es_chat_amigos: bool,
) -> Any:
    tipo = "amigo" if es_chat_amigos else "viaje"
    tabla = TABLAS_CHAT[tipo][1]
    return con.execute(
        f"SELECT * FROM {tabla} WHERE id = ? AND conversacion_id = ?",
        (mensaje_id, conversacion_id),
    ).fetchone()


def existe_reporte(
    con: sqlite3.Connection, reportador_id: str,
    tipo_chat: str, mensaje_id: str,
) -> bool:
    return con.execute(
        """SELECT id FROM reportes_mensajes
           WHERE reportador_id = ? AND chat_tipo = ? AND mensaje_id = ?""",
        (reportador_id, tipo_chat, mensaje_id),
    ).fetchone() is not None


def insertar_reporte(con: sqlite3.Connection, datos: dict[str, str]) -> None:
    con.execute(
        """INSERT INTO reportes_mensajes
           (id, reportador_id, chat_tipo, conversacion_id, mensaje_id, motivo, creado)
           VALUES (?, ?, ?, ?, ?, ?, ?)""",
        (
            datos["id"], datos["reportador_id"], datos["chat_tipo"],
            datos["conversacion_id"], datos["mensaje_id"],
            datos["motivo"], datos["creado"],
        ),
    )
