# Archivo: backend/modulos/soporte/persistencia/actividad_panel.py
"""Consultas administrativas de actividad y notificaciones."""
from __future__ import annotations

import sqlite3
from typing import Any

from modulos.soporte.utilidades import buscar_patron
from modulos.identidad.api import indice_correo

SQL_ACTIVIDAD = """SELECT 'actividad_app' AS fuente, a.id, a.creado, a.usuario_id,
    u.nombre AS usuario, u.email, u.email_hash, a.tipo AS accion, a.detalle,
    a.referencia_id, NULL AS estado_http, 'usuario' AS actor_tipo,
    a.usuario_id AS actor_identificador
    FROM actividades_usuario a LEFT JOIN usuarios u ON u.google_id = a.usuario_id
    UNION ALL
    SELECT 'auditoria_api' AS fuente, s.id, s.creado, s.usuario_id,
    COALESCE(u.nombre, s.actor_identificador) AS usuario, u.email, u.email_hash,
    s.accion, s.ruta AS detalle, NULL AS referencia_id, s.estado_http,
    s.actor_tipo, s.actor_identificador
    FROM actividad_sistema s LEFT JOIN usuarios u ON u.google_id = s.usuario_id"""

SQL_NOTIFICACIONES = """SELECT n.id, n.usuario_id, u.nombre AS usuario, u.email, u.email_hash, n.tipo,
    n.titulo, n.cuerpo, n.referencia_tipo, n.referencia_id, n.leida, n.creado
    FROM notificaciones n LEFT JOIN usuarios u ON u.google_id = n.usuario_id"""


def listar_actividad(
    con: sqlite3.Connection, consulta: str, limite: int, offset: int
) -> tuple[list[Any], int]:
    where, parametros = _filtro_actividad(consulta)
    filas, total = _listar_paginado(con, SQL_ACTIVIDAD, where, parametros, limite, offset)
    return filas, total


def _filtro_actividad(consulta: str) -> tuple[str, list[str]]:
    if not consulta.strip():
        return "", []
    where = (
        " WHERE LOWER(COALESCE(usuario, '')) LIKE ? ESCAPE '\\' "
        "OR email_hash = ? "
        "OR LOWER(COALESCE(accion, '')) LIKE ? ESCAPE '\\' "
        "OR LOWER(COALESCE(detalle, '')) LIKE ? ESCAPE '\\'"
    )
    return where, [
        buscar_patron(consulta), indice_correo(consulta) if "@" in consulta else "",
        buscar_patron(consulta), buscar_patron(consulta),
    ]


def listar_notificaciones(
    con: sqlite3.Connection, consulta: str, limite: int, offset: int
) -> tuple[list[Any], int]:
    where, parametros = _filtro_notificaciones(consulta)
    return _listar_paginado(con, SQL_NOTIFICACIONES, where, parametros, limite, offset)


def _filtro_notificaciones(consulta: str) -> tuple[str, list[str]]:
    if not consulta.strip():
        return "", []
    where = (
        " WHERE LOWER(titulo) LIKE ? ESCAPE '\\' OR "
        "LOWER(cuerpo) LIKE ? ESCAPE '\\' OR "
        "LOWER(COALESCE(usuario, '')) LIKE ? ESCAPE '\\' OR "
        "email_hash = ?"
    )
    return where, [
        buscar_patron(consulta), buscar_patron(consulta),
        buscar_patron(consulta), indice_correo(consulta) if "@" in consulta else "",
    ]


def _listar_paginado(
    con, consulta_sql: str, where: str, parametros: list[str],
    limite: int, offset: int,
) -> tuple[list[Any], int]:
    subconsulta = "SELECT * FROM (" + consulta_sql + ") listado" + where
    total = con.execute(
        "SELECT COUNT(*) AS total FROM (" + consulta_sql + ") listado" + where,
        parametros,
    ).fetchone()["total"]
    filas = con.execute(
        subconsulta + " ORDER BY creado DESC LIMIT ? OFFSET ?",
        [*parametros, limite, offset],
    ).fetchall()
    return filas, int(total or 0)
