# Archivo: backend/modulos/soporte/persistencia/reservas_panel.py
"""Consultas administrativas de solicitudes y reservas de pasajeros."""
from __future__ import annotations

import sqlite3
from typing import Any

from modulos.soporte.utilidades import buscar_patron
from modulos.identidad.api import indice_correo

SQL_RESERVAS = """SELECT r.id, r.viaje_id, r.pasajero_id,
    p.nombre AS pasajero, p.email AS pasajero_email,
    p.email_hash AS pasajero_email_hash,
    v.conductor_id, c.nombre AS conductor, v.origen, v.destino,
    v.fecha_salida, r.cantidad_asientos, r.asientos_ids, r.estado,
    r.creado, r.actualizado, r.metodo_pago
    FROM solicitudes_reserva r
    JOIN viajes v ON v.id = r.viaje_id
    JOIN usuarios p ON p.google_id = r.pasajero_id
    JOIN usuarios c ON c.google_id = v.conductor_id"""


def listar_reservas(
    con: sqlite3.Connection, consulta: str, limite: int, offset: int,
    estado: str = "todos",
) -> tuple[list[Any], int]:
    where, parametros = _filtro_reservas(consulta, estado)
    total = con.execute(
        "SELECT COUNT(*) AS total FROM solicitudes_reserva r "
        "JOIN viajes v ON v.id = r.viaje_id "
        "JOIN usuarios p ON p.google_id = r.pasajero_id "
        "JOIN usuarios c ON c.google_id = v.conductor_id" + where,
        parametros,
    ).fetchone()["total"]
    orden = (
        " ORDER BY r.creado ASC, r.id ASC"
        if estado == "pendiente"
        else " ORDER BY r.actualizado DESC"
    )
    filas = con.execute(
        SQL_RESERVAS + where + orden + " LIMIT ? OFFSET ?",
        [*parametros, limite, offset],
    ).fetchall()
    return filas, int(total or 0)


def _filtro_reservas(
    consulta: str, estado: str = "todos",
) -> tuple[str, list[str]]:
    condiciones: list[str] = []
    parametros: list[str] = []
    if consulta.strip():
        columnas = (
            "COALESCE(p.nombre,'')", "COALESCE(c.nombre,'')",
            "v.origen", "v.destino", "r.estado",
            "COALESCE(r.id,'')", "COALESCE(r.viaje_id,'')",
        )
        condiciones.append(
            "(" + " OR ".join(
                f"LOWER({columna}) LIKE ? ESCAPE '\\'" for columna in columnas
            ) + ") OR p.email_hash = ? OR c.email_hash = ?"
        )
        indice = indice_correo(consulta) if "@" in consulta else ""
        parametros.extend([buscar_patron(consulta)] * len(columnas) + [indice, indice])
    if estado != "todos":
        condiciones.append("r.estado = ?")
        parametros.append(estado)
    where = " WHERE " + " AND ".join(f"({condicion})" for condicion in condiciones) if condiciones else ""
    return where, parametros
