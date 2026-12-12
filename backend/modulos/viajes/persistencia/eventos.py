# Archivo: backend/modulos/viajes/persistencia/eventos.py
"""Persistencia del catálogo de eventos y sus viajes relacionados."""
from __future__ import annotations

import sqlite3
from typing import Any

from compartido.sql import buscar_patron_like
from compartido.modo_piloto import modo_piloto_activo


def listar_eventos(
    con: sqlite3.Connection, buscar: str | None, desde: str | None,
    hasta: str | None, usuario_id: str | None = None,
) -> list[Any]:
    sql = "SELECT * FROM eventos WHERE COALESCE(estado_moderacion, 'aprobado') = 'aprobado'"
    parametros: list[object] = []
    if usuario_id:
        sql += " OR (estado_moderacion = 'pendiente' AND creador_id = ?)"
        parametros.append(usuario_id)
    sql = f"SELECT * FROM ({sql}) AS eventos_visibles WHERE 1 = 1"
    if modo_piloto_activo():
        sql += " AND COALESCE(eventos_visibles.es_demo, 0) = 1"
    if buscar:
        sql += " AND (lower(nombre) LIKE ? ESCAPE '\\' OR lower(ubicacion) LIKE ? ESCAPE '\\')"
        termino = buscar_patron_like(buscar)
        parametros.extend([termino, termino])
    if desde:
        sql += " AND (fecha_inicio IS NULL OR substr(fecha_inicio, 1, 10) >= ?)"
        parametros.append(desde)
    if hasta:
        sql += " AND (fecha_inicio IS NULL OR substr(fecha_inicio, 1, 10) <= ?)"
        parametros.append(hasta)
    sql += " ORDER BY CASE WHEN fecha_inicio IS NULL THEN 1 ELSE 0 END, fecha_inicio, nombre LIMIT 100"
    return con.execute(sql, parametros).fetchall()


def obtener_evento(con: sqlite3.Connection, evento_id: str) -> Any:
    consulta = "SELECT * FROM eventos WHERE id = ?"
    if modo_piloto_activo():
        consulta += " AND COALESCE(es_demo, 0) = 1"
    return con.execute(consulta, (evento_id,)).fetchone()


def listar_viajes_de_evento(
    con: sqlite3.Connection, evento_id: str, fecha_actual: str
) -> list[Any]:
    consulta = """SELECT v.id,
                         CASE WHEN v.destino_evento_id = ? THEN 'IDA' ELSE 'VUELTA' END AS sentido
                  FROM viajes v
                  JOIN eventos e ON e.id = ?
                    AND COALESCE(e.estado_moderacion, 'aprobado') = 'aprobado'
                  WHERE v.estado = 'publicado' AND v.fecha_salida >= ?
                    AND (v.origen_evento_id = ? OR v.destino_evento_id = ?)"""
    if modo_piloto_activo():
        consulta += " AND COALESCE(v.es_demo, 0) = 1"
    consulta += " ORDER BY v.fecha_salida ASC"
    return con.execute(
        consulta,
        (evento_id, evento_id, fecha_actual, evento_id, evento_id),
    ).fetchall()


def insertar_evento(con: sqlite3.Connection, evento: dict[str, Any]) -> None:
    datos = {
        **evento,
        "estado_moderacion": evento.get("estado_moderacion", "aprobado"),
        "moderado_por": evento.get("moderado_por"),
        "moderado_en": evento.get("moderado_en"),
    }
    con.execute(
        """INSERT INTO eventos
           (id, creador_id, nombre, ubicacion, fecha_inicio, descripcion,
            imagen_url, icono, creado, estado_moderacion, moderado_por, moderado_en)
           VALUES (:id, :creador_id, :nombre, :ubicacion, :fecha_inicio,
                   :descripcion, :imagen_url, :icono, :creado,
                   :estado_moderacion, :moderado_por, :moderado_en)""",
        datos,
    )


def moderar_evento(
    con: sqlite3.Connection, evento_id: str, estado: str,
    actor_id: str, moderado_en: str,
) -> Any | None:
    cursor = con.execute(
        """UPDATE eventos
           SET estado_moderacion = ?, moderado_por = ?, moderado_en = ?
           WHERE id = ? AND estado_moderacion = 'pendiente'""",
        (estado, actor_id, moderado_en, evento_id),
    )
    if cursor.rowcount != 1:
        return None
    return obtener_evento(con, evento_id)
