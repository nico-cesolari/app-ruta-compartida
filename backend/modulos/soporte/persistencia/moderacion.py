# Archivo: backend/modulos/soporte/persistencia/moderacion.py
"""Consultas y persistencia de revisiones de reportes de mensajes."""
from __future__ import annotations

import sqlite3
from typing import Any


def listar_reportes(
    con: sqlite3.Connection, consulta: str, limite: int, offset: int
) -> tuple[list[Any], int]:
    where, parametros = _filtros_reporte(consulta)
    filas = con.execute(
        _SQL_LISTAR_REPORTES + where + " ORDER BY r.creado DESC LIMIT ? OFFSET ?",
        [*parametros, limite, offset],
    ).fetchall()
    total = con.execute(
        """SELECT COUNT(*) AS total FROM reportes_mensajes r
           LEFT JOIN usuarios u ON u.google_id = r.reportador_id
           LEFT JOIN mensajes m ON r.chat_tipo = 'viaje' AND m.id = r.mensaje_id
           LEFT JOIN mensajes_amigos ma ON r.chat_tipo = 'amigo' AND ma.id = r.mensaje_id
           LEFT JOIN usuarios objetivo
             ON objetivo.google_id = COALESCE(m.autor_id, ma.autor_id)""" + where,
        parametros,
    ).fetchone()["total"]
    return filas, int(total or 0)


_SQL_LISTAR_REPORTES = """SELECT r.id, r.reportador_id, u.nombre AS reportador,
    u.email AS reportador_email,
    COALESCE(m.autor_id, ma.autor_id) AS reportado_id,
    objetivo.nombre AS reportado, objetivo.email AS reportado_email,
    CASE WHEN EXISTS (
        SELECT 1 FROM roles_usuario rol
        WHERE rol.usuario_id = COALESCE(m.autor_id, ma.autor_id)
          AND rol.rol = 'conductor'
    ) THEN 1 ELSE 0 END AS reportado_es_conductor,
    r.chat_tipo, r.conversacion_id, r.mensaje_id,
    r.motivo, r.creado, COALESCE(m.contenido, ma.contenido) AS contenido_reportado,
    COALESCE(rr.estado, 'pendiente') AS estado_revision,
    COALESCE(rr.nota_interna, '') AS nota_interna,
    rr.revisado_por, rr.actualizado AS revisado_en
    FROM reportes_mensajes r
    LEFT JOIN usuarios u ON u.google_id = r.reportador_id
    LEFT JOIN mensajes m ON r.chat_tipo = 'viaje' AND m.id = r.mensaje_id
    LEFT JOIN mensajes_amigos ma ON r.chat_tipo = 'amigo' AND ma.id = r.mensaje_id
    LEFT JOIN usuarios objetivo
      ON objetivo.google_id = COALESCE(m.autor_id, ma.autor_id)
    LEFT JOIN revisiones_reportes rr ON rr.reporte_id = r.id"""




def listar_mensajes_admin(
    con: sqlite3.Connection, consulta: str, limite: int, offset: int
) -> tuple[list[Any], int]:
    """Lista el historial completo, incluidos los mensajes ocultos por participantes."""
    where, parametros = _filtros_mensaje_admin(consulta)
    base = _SQL_MENSAJES_ADMIN
    filas = con.execute(
        f"SELECT * FROM ({base}) historial{where} "
        "ORDER BY creado DESC, mensaje_id DESC LIMIT ? OFFSET ?",
        [*parametros, limite, offset],
    ).fetchall()
    total = con.execute(
        f"SELECT COUNT(*) AS total FROM ({base}) historial{where}",
        parametros,
    ).fetchone()["total"]
    return filas, int(total or 0)


_SQL_MENSAJES_ADMIN = """SELECT
    m.id AS mensaje_id, m.creado AS creado, 'viaje' AS chat_tipo,
    m.conversacion_id AS conversacion_id,
    COALESCE(autor.nombre, m.autor_id, 'Usuario') AS autor,
    CASE
      WHEN COALESCE(v.origen, '') = '' AND COALESCE(v.destino, '') = ''
        THEN 'Chat de viaje'
      ELSE COALESCE(v.origen, 'Origen') || ' → ' || COALESCE(v.destino, 'Destino')
    END AS contexto,
    m.contenido AS contenido,
    (SELECT COUNT(*) FROM mensajes_ocultos h
     WHERE h.chat_tipo = 'viaje'
       AND h.conversacion_id = m.conversacion_id
       AND h.mensaje_id = m.id) AS oculto_para_cantidad
    FROM mensajes m
    LEFT JOIN conversaciones c ON c.id = m.conversacion_id
    LEFT JOIN viajes v ON v.id = c.viaje_id
    LEFT JOIN usuarios autor ON autor.google_id = m.autor_id
UNION ALL
SELECT
    ma.id AS mensaje_id, ma.creado AS creado, 'amigo' AS chat_tipo,
    ma.conversacion_id AS conversacion_id,
    COALESCE(autor.nombre, ma.autor_id, 'Usuario') AS autor,
    COALESCE(u1.nombre, 'Usuario') || ' ↔ ' || COALESCE(u2.nombre, 'Usuario') AS contexto,
    ma.contenido AS contenido,
    (SELECT COUNT(*) FROM mensajes_ocultos h
     WHERE h.chat_tipo = 'amigo'
       AND h.conversacion_id = ma.conversacion_id
       AND h.mensaje_id = ma.id) AS oculto_para_cantidad
    FROM mensajes_amigos ma
    LEFT JOIN conversaciones_amigos ca ON ca.id = ma.conversacion_id
    LEFT JOIN usuarios autor ON autor.google_id = ma.autor_id
    LEFT JOIN usuarios u1 ON u1.google_id = ca.usuario_1_id
    LEFT JOIN usuarios u2 ON u2.google_id = ca.usuario_2_id"""


def _filtros_mensaje_admin(consulta: str) -> tuple[str, list[str]]:
    if not consulta.strip():
        return "", []
    patron = _buscar_patron(consulta)
    columnas = (
        "historial.contenido", "historial.autor", "historial.contexto",
        "historial.chat_tipo", "historial.conversacion_id", "historial.mensaje_id",
    )
    where = " WHERE " + " OR ".join(
        f"LOWER(COALESCE({columna}, '')) LIKE ? ESCAPE '\\'"
        for columna in columnas
    )
    return where, [patron] * len(columnas)

def _filtros_reporte(consulta: str) -> tuple[str, list[str]]:
    if not consulta.strip():
        return "", []
    patron = _buscar_patron(consulta)
    columnas = ("u.nombre", "objetivo.nombre", "objetivo.email", "r.motivo", "r.chat_tipo")
    where = " WHERE " + " OR ".join(
        f"LOWER(COALESCE({columna}, '')) LIKE ? ESCAPE '\\'"
        for columna in columnas
    )
    return where, [patron] * len(columnas)


def _buscar_patron(consulta: str) -> str:
    texto = consulta.strip().lower()
    escapado = texto.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return "%" + escapado + "%"


def normalizar_paginacion(limite: int, offset: int) -> tuple[int, int]:
    return max(1, min(limite, 500)), max(0, offset)


def existe_reporte(con: sqlite3.Connection, reporte_id: str) -> bool:
    return con.execute(
        "SELECT 1 FROM reportes_mensajes WHERE id = ?", (reporte_id,)
    ).fetchone() is not None


def guardar_revision(
    con: sqlite3.Connection, reporte_id: str, estado: str,
    nota: str, admin: str, actualizado: str,
) -> None:
    con.execute(
        """INSERT INTO revisiones_reportes
           (reporte_id, estado, nota_interna, revisado_por, actualizado)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(reporte_id) DO UPDATE SET
             estado = excluded.estado, nota_interna = excluded.nota_interna,
             revisado_por = excluded.revisado_por, actualizado = excluded.actualizado""",
        (reporte_id, estado, nota, admin, actualizado),
    )
