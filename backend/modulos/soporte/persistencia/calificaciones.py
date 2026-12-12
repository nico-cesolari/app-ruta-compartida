# Archivo: backend/modulos/soporte/persistencia/calificaciones.py
"""Consultas de persistencia para las calificaciones del panel."""
from __future__ import annotations

import sqlite3


def listar_calificaciones(
    con: sqlite3.Connection,
    patron: str | None,
    limite: int,
    desplazamiento: int,
) -> tuple[list[dict], int]:
    """Devuelve calificaciones paginadas y su total según el filtro."""
    where, parametros = _filtro_busqueda(patron)
    total = _contar_calificaciones(con, where, parametros)
    filas = _consultar_calificaciones(con, where, parametros, limite, desplazamiento)
    return [dict(fila) for fila in filas], total


def _filtro_busqueda(patron: str | None) -> tuple[str, list[str]]:
    if not patron:
        return "", []
    where = (
        " WHERE LOWER(COALESCE(a.nombre,'')) LIKE ? ESCAPE '\\' "
        "OR LOWER(COALESCE(d.nombre,'')) LIKE ? ESCAPE '\\' "
        "OR LOWER(c.comentario) LIKE ? ESCAPE '\\' "
    )
    return where, [patron, patron, patron]


def _contar_calificaciones(con, where: str, parametros: list[str]) -> int:
    consulta = (
        "SELECT COUNT(*) AS total FROM calificaciones c "
        "LEFT JOIN usuarios a ON a.google_id=c.autor_id "
        "LEFT JOIN usuarios d ON d.google_id=c.destinatario_id" + where
    )
    return int(con.execute(consulta, parametros).fetchone()["total"])


def _consultar_calificaciones(
    con, where: str, parametros: list[str], limite: int, desplazamiento: int
):
    consulta = (
        "SELECT c.id, c.viaje_id, c.autor_id, a.nombre AS autor, c.destinatario_id, "
        "d.nombre AS destinatario, c.rol_destinatario, c.puntaje, c.comentario, c.creado "
        "FROM calificaciones c LEFT JOIN usuarios a ON a.google_id=c.autor_id "
        "LEFT JOIN usuarios d ON d.google_id=c.destinatario_id" + where
        + " ORDER BY c.creado DESC LIMIT ? OFFSET ?"
    )
    return con.execute(consulta, [*parametros, limite, desplazamiento]).fetchall()
