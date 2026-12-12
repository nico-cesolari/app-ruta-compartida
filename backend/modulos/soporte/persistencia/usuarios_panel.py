# Archivo: backend/modulos/soporte/persistencia/usuarios_panel.py
"""Consultas administrativas de cuentas y usuarios."""
from __future__ import annotations

import sqlite3
from typing import Any

from modulos.soporte.utilidades import buscar_patron
from modulos.identidad.api import indice_correo

SQL_USUARIOS = """SELECT u.google_id AS id, u.email, u.email_hash, u.nombre, u.telefono,
    u.ciudad, u.nombre_confirmado,
    (SELECT COUNT(*) FROM viajes v WHERE v.conductor_id = u.google_id) AS viajes_publicados,
    (SELECT COUNT(*) FROM solicitudes_reserva r WHERE r.pasajero_id = u.google_id) AS reservas_solicitadas,
    (SELECT COUNT(*) FROM tickets_soporte t
     WHERE t.usuario_id = u.google_id) AS reclamos
    FROM usuarios u"""


def listar_usuarios(
    con: sqlite3.Connection, consulta: str, limite: int, offset: int
) -> tuple[list[Any], int]:
    where, parametros = _filtro_usuarios(consulta)
    total = con.execute(
        "SELECT COUNT(*) AS total FROM usuarios u" + where, parametros
    ).fetchone()["total"]
    filas = con.execute(
        SQL_USUARIOS + where
        + " ORDER BY LOWER(COALESCE(u.nombre,'')), COALESCE(u.email_hash, '') LIMIT ? OFFSET ?",
        [*parametros, limite, offset],
    ).fetchall()
    return filas, int(total or 0)


def _filtro_usuarios(consulta: str) -> tuple[str, list[str]]:
    if not consulta.strip():
        return "", []
    patron = buscar_patron(consulta)
    where = (
        " WHERE LOWER(COALESCE(u.nombre,'')) LIKE ? ESCAPE '\\' "
        "OR LOWER(COALESCE(u.google_id,'')) LIKE ? ESCAPE '\\' "
        "OR u.email_hash = ? "
        "OR LOWER(COALESCE(u.telefono,'')) LIKE ? ESCAPE '\\' "
        "OR LOWER(COALESCE(u.ciudad,'')) LIKE ? ESCAPE '\\'"
    )
    return where, [
        patron, patron, indice_correo(consulta) if "@" in consulta else "",
        patron, patron,
    ]


def listar_roles(
    con: sqlite3.Connection, usuario_ids: list[str] | None = None,
) -> list[Any]:
    """Lista roles solo para los usuarios solicitados cuando se recibe una página.

    El argumento opcional conserva compatibilidad de lectura con consumidores
    históricos; el caso de uso del panel siempre pasa los IDs de su página.
    """
    if usuario_ids is not None:
        ids = list(dict.fromkeys(
            str(usuario_id).strip()
            for usuario_id in usuario_ids
            if isinstance(usuario_id, str) and str(usuario_id).strip()
        ))
        if not ids:
            return []
        marcadores = ", ".join("?" for _ in ids)
        return con.execute(
            f"""SELECT usuario_id, rol FROM roles_usuario
                WHERE usuario_id IN ({marcadores}) ORDER BY usuario_id, rol""",
            tuple(ids),
        ).fetchall()
    return con.execute(
        "SELECT usuario_id, rol FROM roles_usuario ORDER BY rol"
    ).fetchall()
