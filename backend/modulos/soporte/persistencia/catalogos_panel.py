# Archivo: backend/modulos/soporte/persistencia/catalogos_panel.py
"""Consultas de lectura para los catálogos administrativos de Soporte."""
from __future__ import annotations

import sqlite3
from typing import Any

from modulos.soporte.utilidades import buscar_patron
from modulos.identidad.api import indice_correo

SQL_EVENTOS = """SELECT e.id, e.nombre, e.ubicacion, e.fecha_inicio,
    e.descripcion, e.imagen_url, e.icono, e.creado, e.es_demo,
    e.estado_moderacion, e.moderado_por, e.moderado_en,
    e.creador_id, u.nombre AS creador
    FROM eventos e LEFT JOIN usuarios u ON u.google_id = e.creador_id"""
SQL_METODOS = """SELECT m.id, m.usuario_id, u.nombre AS usuario, u.email, u.email_hash,
    m.tipo, m.finalidad, m.titular, m.marca, m.ultimos4, m.principal, m.creado
    FROM metodos_pago m LEFT JOIN usuarios u ON u.google_id = m.usuario_id"""
SQL_PAQUETES = """SELECT p.id, p.usuario_id, u.nombre AS usuario, u.email,
    u.email_hash, p.viaje_id, p.viaje_resumen, p.descripcion, p.tamano, p.peso_kg,
    p.estado, p.sena_seguridad, p.estado_pago_sena, p.metodo_pago_sena, p.creado
    FROM paquetes p LEFT JOIN usuarios u ON u.google_id = p.usuario_id"""
SQL_LICENCIAS = """SELECT l.usuario_id, u.nombre AS usuario, u.email, u.email_hash,
    l.nombre_completo, l.estado, l.vencimiento, l.motivo, l.validada_en,
    l.imagen AS imagen_privada, l.revision_manual_por,
    l.revision_manual_en, l.revision_manual_motivo
    FROM licencias_conducir l LEFT JOIN usuarios u ON u.google_id = l.usuario_id"""
SQL_PAGOS_SENA_EXCEDENTES = """SELECT x.id, x.pago_id, x.paquete_id,
    x.importe_centavos, x.moneda_codigo, x.estado_conciliacion, x.registrado_en,
    p.usuario_id, u.nombre AS usuario, u.email, u.email_hash, p.estado AS estado_paquete,
    p.estado_pago_sena, p.pago_sena_id AS pago_principal_id
    FROM pagos_sena_excedentes x
    JOIN paquetes p ON p.id = x.paquete_id
    LEFT JOIN usuarios u ON u.google_id = p.usuario_id"""
SQL_PAGOS_SENA_REINTEGROS = """SELECT r.id, r.pago_id, r.paquete_id,
    r.importe_centavos, r.moneda_codigo, r.motivo, r.estado,
    r.registrado_en, r.resuelto_en, r.referencia_reintegro,
    r.solicitado_por, r.solicitado_en, r.estado_proveedor,
    r.ultimo_error, r.detalle_estado, r.lease_hasta,
    p.usuario_id, u.nombre AS usuario, u.email, u.email_hash, p.estado AS estado_paquete
    FROM pagos_sena_reintegros r
    JOIN paquetes p ON p.id = r.paquete_id
    LEFT JOIN usuarios u ON u.google_id = p.usuario_id"""


def listar_eventos(con, consulta: str, limite: int, offset: int):
    return _listar(
        con, SQL_EVENTOS, consulta, ("nombre", "ubicacion", "creador"),
        "creado DESC", limite, offset,
    )


def listar_metodos_pago(con, consulta: str, limite: int, offset: int):
    return _listar(
        con, SQL_METODOS, consulta, ("usuario", "email_hash", "marca", "finalidad"),
        "creado DESC", limite, offset,
    )


def listar_paquetes(con, consulta: str, limite: int, offset: int):
    return _listar(
        con, SQL_PAQUETES, consulta,
        ("usuario", "email_hash", "estado", "viaje_resumen", "id"), "creado DESC", limite, offset,
    )


def listar_pagos_sena_reintegros(
    con, consulta: str, limite: int, offset: int, estado: str | None = None,
):
    """Lista la cola con filtro de estado aplicado antes de paginar."""
    columnas = ("pago_id", "paquete_id", "usuario", "email_hash", "motivo", "estado")
    where, parametros = _filtro_catalogo(consulta, columnas)
    if estado:
        where += (" AND " if where else " WHERE ") + "estado = ?"
        parametros.append(estado)
    base = "SELECT * FROM (" + SQL_PAGOS_SENA_REINTEGROS + ") catalogo"
    total = con.execute(
        "SELECT COUNT(*) AS total FROM (" + SQL_PAGOS_SENA_REINTEGROS
        + ") catalogo" + where,
        parametros,
    ).fetchone()["total"]
    orden = (
        "registrado_en DESC, id DESC"
        if estado is not None
        else "CASE WHEN estado = 'pendiente' THEN 0 ELSE 1 END, "
             "registrado_en DESC, id DESC"
    )
    filas = con.execute(
        base + where + " ORDER BY " + orden + " LIMIT ? OFFSET ?",
        [*parametros, limite, offset],
    ).fetchall()
    return filas, int(total or 0)


def resumen_pagos_sena_reintegros(con, consulta: str = "") -> dict[str, int]:
    """Cuenta todos los estados de la cola respetando el filtro de búsqueda."""
    columnas = ("pago_id", "paquete_id", "usuario", "email_hash", "motivo", "estado")
    where, parametros = _filtro_catalogo(consulta, columnas)
    filas = con.execute(
        "SELECT estado, COUNT(*) AS total FROM ("
        + SQL_PAGOS_SENA_REINTEGROS + ") catalogo" + where
        + " GROUP BY estado",
        parametros,
    ).fetchall()
    return {str(fila["estado"]): int(fila["total"] or 0) for fila in filas}


def listar_pagos_sena_excedentes(con, consulta: str, limite: int, offset: int):
    """Lista movimientos de seña duplicados que requieren conciliación/reintegro."""
    return _listar(
        con, SQL_PAGOS_SENA_EXCEDENTES, consulta,
        ("pago_id", "paquete_id", "usuario", "email_hash", "estado_conciliacion"),
        "registrado_en DESC, id DESC", limite, offset,
    )


def listar_licencias(con, consulta: str, limite: int, offset: int):
    return _listar(
        con, SQL_LICENCIAS, consulta,
        ("usuario", "email_hash", "nombre_completo", "estado"),
        "CASE WHEN estado='pendiente' THEN 0 ELSE 1 END, validada_en DESC",
        limite, offset,
    )


def _listar(
    con: sqlite3.Connection, sql: str, consulta: str,
    columnas: tuple[str, ...], orden: str, limite: int, offset: int,
) -> tuple[list[Any], int]:
    where, parametros = _filtro_catalogo(consulta, columnas)
    total = con.execute(
        "SELECT COUNT(*) AS total FROM (" + sql + ") catalogo" + where,
        parametros,
    ).fetchone()["total"]
    filas = con.execute(
        "SELECT * FROM (" + sql + ") catalogo" + where
        + " ORDER BY " + orden + " LIMIT ? OFFSET ?",
        [*parametros, limite, offset],
    ).fetchall()
    return filas, int(total or 0)


def _filtro_catalogo(
    consulta: str, columnas: tuple[str, ...]
) -> tuple[str, list[str]]:
    if not consulta.strip():
        return "", []
    columnas_texto = [columna for columna in columnas if columna != "email_hash"]
    condiciones = [
        f"LOWER(COALESCE({columna},'')) LIKE ? ESCAPE '\\'"
        for columna in columnas_texto
    ]
    parametros = [buscar_patron(consulta)] * len(columnas_texto)
    if "email_hash" in columnas:
        condiciones.append("email_hash = ?")
        parametros.append(indice_correo(consulta) if "@" in consulta else "")
    return " WHERE " + " OR ".join(condiciones), parametros
