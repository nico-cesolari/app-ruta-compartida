# Archivo: backend/modulos/soporte/persistencia/tickets.py
"""Persistencia de tickets de soporte y su rastro de actividad."""
from __future__ import annotations

import sqlite3
from typing import Any

from modulos.soporte.persistencia.actividad import insertar_actividad
from modulos.identidad.api import correo_legible
from modulos.soporte.utilidades import buscar_patron, normalizar_paginacion


def obtener_usuario(con: sqlite3.Connection, usuario_id: str):
    fila = con.execute(
        """SELECT google_id, email, nombre FROM usuarios
           WHERE google_id = ? LIMIT 1""",
        (usuario_id,),
    ).fetchone()
    if fila is None:
        return None
    usuario = dict(fila)
    usuario["email"] = correo_legible(usuario.get("email"))
    return usuario


def insertar_ticket(con: sqlite3.Connection, ticket: dict[str, Any]) -> None:
    con.execute(
        """INSERT INTO tickets_soporte
           (id, usuario_id, nombre, email, tipo, asunto, descripcion, estado,
            prioridad, origen, notas_internas, creado, actualizado,
            respuesta_usuario, motivo_estado)
           VALUES (:id, :usuario_id, :nombre, :email, :tipo, :asunto, :descripcion,
                   'nuevo', 'normal', :origen, '', :creado, :actualizado, '', '')""",
        ticket,
    )


def listar_tickets(
    con: sqlite3.Connection, estado: str, consulta: str, limite: int, offset: int
) -> tuple[list[Any], int]:
    where, parametros = _filtros(estado, consulta)
    orden = (
        " ORDER BY CASE prioridad WHEN 'urgente' THEN 0 "
        "WHEN 'alta' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END, creado ASC, id ASC"
        if estado == "abiertos"
        else " ORDER BY creado DESC"
    )
    filas = con.execute(
        "SELECT * FROM tickets_soporte" + where + orden + " LIMIT ? OFFSET ?",
        [*parametros, limite, offset],
    ).fetchall()
    total = con.execute(
        "SELECT COUNT(*) AS total FROM tickets_soporte" + where, parametros
    ).fetchone()["total"]
    return filas, int(total or 0)


def _filtros(estado: str, consulta: str) -> tuple[str, list[str]]:
    condiciones, parametros = [], []
    if estado == "abiertos":
        condiciones.append("estado IN ('nuevo', 'en_revision', 'en_progreso')")
    elif estado != "todos":
        condiciones.append("estado = ?")
        parametros.append(estado)
    if consulta.strip():
        condiciones.append(_condicion_busqueda())
        parametros.extend([buscar_patron(consulta)] * 5)
    where = " WHERE " + " AND ".join(condiciones) if condiciones else ""
    return where, parametros


def _condicion_busqueda() -> str:
    return (
        "(LOWER(asunto) LIKE ? ESCAPE '\\' OR LOWER(nombre) LIKE ? ESCAPE '\\' "
        "OR LOWER(email) LIKE ? ESCAPE '\\' OR LOWER(descripcion) LIKE ? ESCAPE '\\' "
        "OR LOWER(id) LIKE ? ESCAPE '\\')"
    )


def obtener_estado_ticket(con: sqlite3.Connection, ticket_id: str):
    return con.execute(
        "SELECT id, estado, prioridad FROM tickets_soporte WHERE id = ?",
        (ticket_id,),
    ).fetchone()


def actualizar_ticket(
    con: sqlite3.Connection, ticket_id: str, cambios: dict[str, Any], actualizado: str
) -> None:
    columnas = {
        "estado": "estado", "prioridad": "prioridad",
        "notas_internas": "notas_internas",
        "respuesta_usuario": "respuesta_usuario", "motivo_estado": "motivo_estado",
    }
    asignaciones = [columnas[campo] + " = ?" for campo in cambios]
    valores = [*cambios.values(), actualizado, ticket_id]
    asignaciones.append("actualizado = ?")
    con.execute(
        "UPDATE tickets_soporte SET " + ", ".join(asignaciones) + " WHERE id = ?",
        valores,
    )


def obtener_ticket(con: sqlite3.Connection, ticket_id: str):
    return con.execute(
        "SELECT * FROM tickets_soporte WHERE id = ?", (ticket_id,)
    ).fetchone()

def listar_tickets_usuario(con: sqlite3.Connection, usuario_id: str) -> list[Any]:
    """Lista únicamente los tickets pertenecientes a la cuenta autenticada."""
    return con.execute(
        """SELECT * FROM tickets_soporte
           WHERE usuario_id = ? ORDER BY creado DESC""",
        (usuario_id,),
    ).fetchall()


def listar_historial_ticket(con: sqlite3.Connection, ticket_id: str) -> list[Any]:
    """Obtiene el historial cronológico de un ticket sin notas internas."""
    return con.execute(
        """SELECT estado_anterior, estado_nuevo, respuesta_usuario, motivo_estado,
                  actor_tipo, creado
           FROM historial_tickets_soporte
           WHERE ticket_id = ? ORDER BY creado ASC, id ASC""",
        (ticket_id,),
    ).fetchall()


def insertar_historial_ticket(con: sqlite3.Connection, evento: dict[str, Any]) -> None:
    """Guarda un evento de trazabilidad dentro de la transacción del ticket."""
    con.execute(
        """INSERT INTO historial_tickets_soporte
           (id, ticket_id, estado_anterior, estado_nuevo, respuesta_usuario,
            motivo_estado, actor_id, actor_tipo, creado)
           VALUES (:id, :ticket_id, :estado_anterior, :estado_nuevo,
                   :respuesta_usuario, :motivo_estado, :actor_id, :actor_tipo, :creado)""",
        evento,
    )




def resumen_tickets(con: sqlite3.Connection) -> dict[str, int]:
    """Resume la bandeja de reclamos sin atribuir la denuncia al denunciado."""
    fila = con.execute(
        """SELECT
             COUNT(*) AS total,
             SUM(CASE WHEN estado IN ('nuevo', 'en_revision', 'en_progreso')
                      THEN 1 ELSE 0 END) AS abiertos,
             SUM(CASE WHEN tipo = 'seguridad'
                        AND estado IN ('nuevo', 'en_revision', 'en_progreso')
                      THEN 1 ELSE 0 END) AS seguridad_abiertos,
             SUM(CASE WHEN prioridad IN ('alta', 'urgente')
                        AND estado IN ('nuevo', 'en_revision', 'en_progreso')
                      THEN 1 ELSE 0 END) AS prioridad_alta_abiertos
           FROM tickets_soporte"""
    ).fetchone()
    return {
        "total": int(fila["total"] or 0),
        "abiertos": int(fila["abiertos"] or 0),
        "seguridad_abiertos": int(fila["seguridad_abiertos"] or 0),
        "prioridad_alta_abiertos": int(fila["prioridad_alta_abiertos"] or 0),
    }
