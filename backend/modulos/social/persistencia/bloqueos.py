# Archivo: backend/modulos/social/persistencia/bloqueos.py
"""Consultas y escrituras del agregado de bloqueos entre usuarios."""
from __future__ import annotations

import sqlite3
from typing import Any


def obtener_usuario(con: sqlite3.Connection, usuario_id: str) -> Any:
    return con.execute(
        "SELECT google_id FROM usuarios WHERE google_id = ?", (usuario_id,)
    ).fetchone()


def existe_bloqueo(
    con: sqlite3.Connection, bloqueador_id: str, bloqueado_id: str
) -> bool:
    return con.execute(
        """SELECT 1 FROM usuarios_bloqueados
           WHERE bloqueador_id = ? AND bloqueado_id = ? LIMIT 1""",
        (bloqueador_id, bloqueado_id),
    ).fetchone() is not None


def bloqueo_mutuo(con: sqlite3.Connection, usuario_a: str, usuario_b: str) -> bool:
    return existe_bloqueo(con, usuario_a, usuario_b) or existe_bloqueo(
        con, usuario_b, usuario_a
    )


def insertar_bloqueo(
    con: sqlite3.Connection, bloqueador_id: str, bloqueado_id: str, creado: str
) -> None:
    con.execute(
        """INSERT INTO usuarios_bloqueados (bloqueador_id, bloqueado_id, creado)
           VALUES (?, ?, ?) ON CONFLICT (bloqueador_id, bloqueado_id) DO NOTHING""",
        (bloqueador_id, bloqueado_id, creado),
    )


def eliminar_bloqueo(
    con: sqlite3.Connection, bloqueador_id: str, bloqueado_id: str
) -> None:
    con.execute(
        "DELETE FROM usuarios_bloqueados WHERE bloqueador_id = ? AND bloqueado_id = ?",
        (bloqueador_id, bloqueado_id),
    )
