# Archivo: backend/modulos/social/limpieza_cuenta.py
"""Limpieza de amistades e invitaciones propiedad de Social."""
from __future__ import annotations

import sqlite3


def eliminar_conversaciones_amigos_de_cuenta(
    con: sqlite3.Connection, usuario_id: str
) -> None:
    """Elimina conversaciones propiedad de Social para el ciclo de vida de la cuenta."""
    con.execute(
        "DELETE FROM conversaciones_amigos WHERE usuario_1_id = ? OR usuario_2_id = ?",
        (usuario_id, usuario_id),
    )


def eliminar_datos_de_cuenta(con: sqlite3.Connection, usuario_id: str) -> None:
    _eliminar_bloqueos(con, usuario_id)
    _eliminar_amistades(con, usuario_id)
    _anonimizar_invitaciones_emitidas_por_terceros(con, usuario_id)
    _eliminar_invitaciones_creadas(con, usuario_id)


def _eliminar_bloqueos(con: sqlite3.Connection, usuario_id: str) -> None:
    con.execute(
        "DELETE FROM usuarios_bloqueados WHERE bloqueador_id = ? OR bloqueado_id = ?",
        (usuario_id, usuario_id),
    )


def _eliminar_amistades(con: sqlite3.Connection, usuario_id: str) -> None:
    con.execute(
        """DELETE FROM amistades
           WHERE usuario_1_id = ? OR usuario_2_id = ? OR solicitante_id = ?""",
        (usuario_id,) * 3,
    )


def _anonimizar_invitaciones_emitidas_por_terceros(
    con: sqlite3.Connection, usuario_id: str
) -> None:
    con.execute(
        """UPDATE invitaciones_amigos
           SET usado_por = CASE WHEN usado_por = ? THEN NULL ELSE usado_por END,
               rechazado_por = CASE WHEN rechazado_por = ? THEN NULL ELSE rechazado_por END
           WHERE usado_por = ? OR rechazado_por = ?""",
        (usuario_id,) * 4,
    )


def _eliminar_invitaciones_creadas(con: sqlite3.Connection, usuario_id: str) -> None:
    con.execute(
        "DELETE FROM invitaciones_amigos WHERE creador_id = ?", (usuario_id,)
    )
