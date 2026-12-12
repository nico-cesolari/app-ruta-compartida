# Archivo: backend/modulos/social/persistencia/amistades.py
"""Persistencia de amistades, solicitudes e invitaciones."""
from __future__ import annotations

import sqlite3
from typing import Any

SQL_AMIGOS = """SELECT u.google_id, u.nombre, '' AS email, u.foto,
    a.creado AS amistad_desde, c.id AS conversacion_id,
    (SELECT m.contenido FROM mensajes_amigos m
     WHERE m.conversacion_id = c.id ORDER BY m.creado DESC LIMIT 1) AS ultimo_mensaje,
    (SELECT COUNT(*) FROM mensajes_amigos m
     WHERE m.conversacion_id = c.id AND m.autor_id != ? AND m.leido = 0) AS no_leidos
    FROM amistades a
    JOIN usuarios u ON u.google_id = CASE
      WHEN a.usuario_1_id = ? THEN a.usuario_2_id ELSE a.usuario_1_id END
    LEFT JOIN conversaciones_amigos c ON
      c.usuario_1_id = CASE WHEN a.usuario_1_id < a.usuario_2_id
      THEN a.usuario_1_id ELSE a.usuario_2_id END
      AND c.usuario_2_id = CASE WHEN a.usuario_1_id < a.usuario_2_id
      THEN a.usuario_2_id ELSE a.usuario_1_id END
    WHERE (a.usuario_1_id = ? OR a.usuario_2_id = ?) AND a.estado = 'aceptada'
    ORDER BY lower(coalesce(u.nombre, 'Usuario'))"""

SQL_SOLICITUDES = """SELECT a.id,
    CASE WHEN a.solicitante_id = ? THEN
      CASE WHEN a.usuario_1_id = ? THEN a.usuario_2_id ELSE a.usuario_1_id END
    ELSE a.solicitante_id END AS usuario_id,
    u.nombre, '' AS email, u.foto, a.creado,
    CASE WHEN a.solicitante_id = ? THEN 'enviada' ELSE 'recibida' END AS direccion
    FROM amistades a
    JOIN usuarios u ON u.google_id = CASE WHEN a.solicitante_id = ? THEN
      CASE WHEN a.usuario_1_id = ? THEN a.usuario_2_id ELSE a.usuario_1_id END
      ELSE a.solicitante_id END
    WHERE (a.usuario_1_id = ? OR a.usuario_2_id = ?) AND a.estado = 'pendiente'
    ORDER BY a.creado DESC"""


def listar_amigos(con: sqlite3.Connection, usuario_id: str) -> list[Any]:
    return con.execute(SQL_AMIGOS, (usuario_id,) * 5).fetchall()


def listar_solicitudes(con: sqlite3.Connection, usuario_id: str) -> list[Any]:
    return con.execute(SQL_SOLICITUDES, (usuario_id,) * 7).fetchall()


def obtener_solicitud_pendiente(
    con: sqlite3.Connection, solicitud_id: str, usuario_id: str
) -> Any:
    return con.execute(
        """SELECT * FROM amistades WHERE id = ? AND estado = 'pendiente'
           AND (usuario_1_id = ? OR usuario_2_id = ?)""",
        (solicitud_id, usuario_id, usuario_id),
    ).fetchone()


def aceptar_solicitud(con: sqlite3.Connection, solicitud_id: str) -> None:
    con.execute("UPDATE amistades SET estado = 'aceptada' WHERE id = ?", (solicitud_id,))


def eliminar_solicitud(con: sqlite3.Connection, solicitud_id: str) -> None:
    con.execute("DELETE FROM amistades WHERE id = ?", (solicitud_id,))


def obtener_invitacion(con: sqlite3.Connection, codigo: str) -> Any:
    return con.execute(
        """SELECT i.*, u.nombre AS creador_nombre, u.foto AS creador_foto
           FROM invitaciones_amigos i JOIN usuarios u ON u.google_id = i.creador_id
           WHERE i.codigo = ?""",
        (codigo,),
    ).fetchone()


def insertar_invitacion(
    con: sqlite3.Connection, invitacion_id: str, codigo: str,
    creador_id: str, creado: str, expira: str,
) -> None:
    con.execute(
        """INSERT INTO invitaciones_amigos (id, codigo, creador_id, creado, expira)
           VALUES (?, ?, ?, ?, ?)""",
        (invitacion_id, codigo, creador_id, creado, expira),
    )


def rechazar_invitacion(
    con: sqlite3.Connection, invitacion_id: str, usuario_id: str, rechazado: str
) -> None:
    con.execute(
        "UPDATE invitaciones_amigos SET rechazado_por = ?, rechazado = ? WHERE id = ?",
        (usuario_id, rechazado, invitacion_id),
    )


def aceptar_invitacion(
    con: sqlite3.Connection, amistad_id: str, invitacion: Any, usuario_id: str, ahora: str
) -> None:
    primero, segundo = sorted((usuario_id, invitacion["creador_id"]))
    con.execute(
        """INSERT OR IGNORE INTO amistades
           (id, usuario_1_id, usuario_2_id, solicitante_id, estado, creado)
           VALUES (?, ?, ?, ?, 'aceptada', ?)""",
        (amistad_id, primero, segundo, usuario_id, ahora),
    )
    con.execute(
        """UPDATE amistades SET estado = 'aceptada'
           WHERE usuario_1_id = ? AND usuario_2_id = ?""",
        (primero, segundo),
    )
    con.execute(
        """UPDATE invitaciones_amigos SET usado_por = ?, usado = ?
           WHERE id = ? AND usado_por IS NULL""",
        (usuario_id, ahora, invitacion["id"]),
    )


def obtener_conversacion_amigos(con, usuario_1: str, usuario_2: str):
    """Busca la conversación asociada a un par de usuarios normalizado."""
    return con.execute(
        "SELECT id FROM conversaciones_amigos WHERE usuario_1_id = ? AND usuario_2_id = ?",
        (usuario_1, usuario_2),
    ).fetchone()


def insertar_conversacion_amigos(
    con, conversacion_id: str, usuario_1: str, usuario_2: str, creada: str
) -> None:
    """Persiste la conversación directa creada entre dos amistades."""
    con.execute(
        """INSERT INTO conversaciones_amigos (id, usuario_1_id, usuario_2_id, creada)
           VALUES (?, ?, ?, ?)""",
        (conversacion_id, usuario_1, usuario_2, creada),
    )


def son_amigos(con, usuario_1: str, usuario_2: str) -> bool:
    """Comprueba si el par normalizado tiene una amistad aceptada."""
    return con.execute(
        """SELECT 1 FROM amistades
           WHERE usuario_1_id = ? AND usuario_2_id = ? AND estado = 'aceptada'""",
        (usuario_1, usuario_2),
    ).fetchone() is not None
