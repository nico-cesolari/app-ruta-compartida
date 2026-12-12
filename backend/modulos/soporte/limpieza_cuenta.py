# Archivo: backend/modulos/soporte/limpieza_cuenta.py
"""Limpieza de datos personales de soporte y delegación de reportes de chat."""
from __future__ import annotations

import sqlite3


def eliminar_reportes_de_cuenta(con: sqlite3.Connection, usuario_id: str) -> None:
    """Elimina datos personales de soporte y conserva la auditoría anonimizada."""
    from modulos.mensajeria.api import eliminar_reportes_de_cuenta as eliminar_reportes

    eliminar_reportes(con, usuario_id)
    con.execute(
        """DELETE FROM historial_tickets_soporte
           WHERE ticket_id IN (
               SELECT id FROM tickets_soporte WHERE usuario_id = ?
           )""",
        (usuario_id,),
    )
    con.execute(
        "DELETE FROM tickets_soporte WHERE usuario_id = ?",
        (usuario_id,),
    )
    con.execute(
        """UPDATE actividad_sistema
           SET usuario_id = NULL,
               actor_identificador = CASE
                   WHEN actor_tipo = 'usuario' AND actor_identificador = ?
                   THEN NULL ELSE actor_identificador END
           WHERE usuario_id = ? OR
                 (actor_tipo = 'usuario' AND actor_identificador = ?)""",
        (usuario_id, usuario_id, usuario_id),
    )
