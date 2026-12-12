# Archivo: backend/modulos/soporte/persistencia/conductores_seguridad.py
"""Consultas agregadas para priorizar revisiones de seguridad de conductores.

Los reportes y bloqueos son señales aportadas por la comunidad, no hechos
probados. Se muestran por separado y nunca generan una sanción automática.
"""
from __future__ import annotations

import sqlite3
from typing import Any

from modulos.soporte.utilidades import buscar_patron
from modulos.identidad.api import indice_correo

_SQL_CLASIFICADOS = """
WITH reportes AS (
    SELECT COALESCE(m.autor_id, ma.autor_id) AS conductor_id,
           COUNT(*) AS reportes_recibidos_90d,
           SUM(CASE WHEN COALESCE(rr.estado, 'pendiente') = 'pendiente'
                    THEN 1 ELSE 0 END) AS reportes_pendientes_90d,
           MAX(r.creado) AS ultimo_reporte
    FROM reportes_mensajes r
    LEFT JOIN mensajes m
      ON r.chat_tipo = 'viaje' AND m.id = r.mensaje_id
    LEFT JOIN mensajes_amigos ma
      ON r.chat_tipo = 'amigo' AND ma.id = r.mensaje_id
    LEFT JOIN revisiones_reportes rr ON rr.reporte_id = r.id
    INNER JOIN roles_usuario rol
      ON rol.usuario_id = COALESCE(m.autor_id, ma.autor_id)
     AND rol.rol = 'conductor'
    WHERE r.creado >= ?
    GROUP BY COALESCE(m.autor_id, ma.autor_id)
),
bloqueos_recibidos AS (
    SELECT bloqueado_id AS conductor_id,
           COUNT(*) AS bloqueos_recibidos_90d
    FROM usuarios_bloqueados
    WHERE creado >= ?
    GROUP BY bloqueado_id
),
bloqueos_emitidos AS (
    SELECT bloqueador_id AS conductor_id,
           COUNT(*) AS bloqueos_emitidos_90d
    FROM usuarios_bloqueados
    WHERE creado >= ?
    GROUP BY bloqueador_id
),
metricas_calificaciones AS (
    SELECT destinatario_id AS conductor_id,
           COUNT(*) AS calificaciones_180d,
           ROUND(AVG(puntaje), 2) AS promedio_calificacion_180d,
           SUM(CASE WHEN puntaje <= 2 THEN 1 ELSE 0 END) AS calificaciones_bajas_180d
    FROM calificaciones
    WHERE rol_destinatario = 'conductor' AND creado >= ?
    GROUP BY destinatario_id
),
base AS (
    SELECT u.google_id AS id, u.nombre, u.email, u.email_hash, u.ciudad,
           COALESCE(v.viajes_publicados, 0) AS viajes_publicados,
           COALESCE(r.reportes_recibidos_90d, 0) AS reportes_recibidos_90d,
           COALESCE(r.reportes_pendientes_90d, 0) AS reportes_pendientes_90d,
           r.ultimo_reporte,
           COALESCE(b.bloqueos_recibidos_90d, 0) AS bloqueos_recibidos_90d,
           COALESCE(be.bloqueos_emitidos_90d, 0) AS bloqueos_emitidos_90d,
           COALESCE(c.calificaciones_180d, 0) AS calificaciones_180d,
           COALESCE(c.promedio_calificacion_180d, 0) AS promedio_calificacion_180d,
           COALESCE(c.calificaciones_bajas_180d, 0) AS calificaciones_bajas_180d
    FROM usuarios u
    INNER JOIN roles_usuario ru
      ON ru.usuario_id = u.google_id AND ru.rol = 'conductor'
    LEFT JOIN (
        SELECT conductor_id, COUNT(*) AS viajes_publicados
        FROM viajes
        GROUP BY conductor_id
    ) v ON v.conductor_id = u.google_id
    LEFT JOIN reportes r ON r.conductor_id = u.google_id
    LEFT JOIN bloqueos_recibidos b ON b.conductor_id = u.google_id
    LEFT JOIN bloqueos_emitidos be ON be.conductor_id = u.google_id
    LEFT JOIN metricas_calificaciones c ON c.conductor_id = u.google_id
),
clasificados AS (
    SELECT *,
      CASE
        WHEN reportes_recibidos_90d >= 5
          OR reportes_pendientes_90d >= 3
          OR bloqueos_recibidos_90d >= 5
          OR (calificaciones_180d >= 5 AND promedio_calificacion_180d <= 2.0)
        THEN 'alta'
        WHEN reportes_recibidos_90d >= 2
          OR reportes_pendientes_90d >= 1
          OR bloqueos_recibidos_90d >= 2
          OR (calificaciones_180d >= 3 AND promedio_calificacion_180d <= 3.3)
        THEN 'media'
        ELSE 'normal'
      END AS prioridad_revision
    FROM base
)
"""


def _filtro(
    consulta: str, prioridad: str,
) -> tuple[str, list[str]]:
    condiciones: list[str] = []
    parametros: list[str] = []
    if consulta.strip():
        patron = buscar_patron(consulta)
        condiciones.append(
            "(LOWER(COALESCE(nombre, '')) LIKE ? ESCAPE '\\' "
            "OR email_hash = ? "
            "OR LOWER(COALESCE(ciudad, '')) LIKE ? ESCAPE '\\')"
        )
        parametros.extend([patron, indice_correo(consulta) if "@" in consulta else "", patron])
    if prioridad != "todas":
        condiciones.append("prioridad_revision = ?")
        parametros.append(prioridad)
    return (" WHERE " + " AND ".join(condiciones) if condiciones else ""), parametros


def _parametros_fechas(fecha_90d: str, fecha_180d: str) -> list[str]:
    return [fecha_90d, fecha_90d, fecha_90d, fecha_180d]


def resumen_conductores(
    con: sqlite3.Connection, fecha_90d: str, fecha_180d: str,
) -> dict[str, int]:
    filas = con.execute(
        _SQL_CLASIFICADOS
        + """SELECT
              COUNT(*) AS total,
              SUM(CASE WHEN prioridad_revision = 'alta' THEN 1 ELSE 0 END) AS prioridad_alta,
              SUM(CASE WHEN prioridad_revision = 'media' THEN 1 ELSE 0 END) AS prioridad_media,
              SUM(reportes_pendientes_90d) AS reportes_pendientes,
              SUM(bloqueos_recibidos_90d) AS bloqueos_recibidos,
              SUM(calificaciones_bajas_180d) AS calificaciones_bajas
            FROM clasificados""",
        _parametros_fechas(fecha_90d, fecha_180d),
    ).fetchone()
    return {
        "conductores": int(filas["total"] or 0),
        "prioridad_alta": int(filas["prioridad_alta"] or 0),
        "prioridad_media": int(filas["prioridad_media"] or 0),
        "reportes_pendientes": int(filas["reportes_pendientes"] or 0),
        "bloqueos_recibidos": int(filas["bloqueos_recibidos"] or 0),
        "calificaciones_bajas": int(filas["calificaciones_bajas"] or 0),
    }


def listar_conductores(
    con: sqlite3.Connection,
    consulta: str,
    prioridad: str,
    limite: int,
    offset: int,
    fecha_90d: str,
    fecha_180d: str,
) -> tuple[list[Any], int]:
    where, parametros = _filtro(consulta, prioridad)
    origen = _SQL_CLASIFICADOS + "SELECT * FROM clasificados"
    total = con.execute(
        _SQL_CLASIFICADOS
        + "SELECT COUNT(*) AS total FROM clasificados" + where,
        [*_parametros_fechas(fecha_90d, fecha_180d), *parametros],
    ).fetchone()
    cantidad = int(total["total"] or 0)
    filas = con.execute(
        origen + where
        + """ ORDER BY
              CASE prioridad_revision WHEN 'alta' THEN 3
                   WHEN 'media' THEN 2 ELSE 1 END DESC,
              reportes_pendientes_90d DESC,
              reportes_recibidos_90d DESC,
              bloqueos_recibidos_90d DESC,
              ultimo_reporte DESC
            LIMIT ? OFFSET ?""",
        [
            *_parametros_fechas(fecha_90d, fecha_180d),
            *parametros,
            limite,
            offset,
        ],
    ).fetchall()
    return filas, cantidad
