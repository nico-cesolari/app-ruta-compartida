# Archivo: backend/modulos/soporte/persistencia/resumen.py
"""Consultas agregadas para el resumen administrativo del producto."""
from __future__ import annotations

import sqlite3
from typing import Any

CONSULTAS_RESUMEN = {
    "usuarios": "SELECT COUNT(*) AS total FROM usuarios",
    "viajes": "SELECT COUNT(*) AS total FROM viajes",
    "viajes_activos": "SELECT COUNT(*) AS total FROM viajes WHERE estado IN ('publicado','completo')",
    "reservas": "SELECT COUNT(*) AS total FROM solicitudes_reserva",
    "reservas_pendientes": "SELECT COUNT(*) AS total FROM solicitudes_reserva WHERE estado = 'pendiente'",
    "reclamos_abiertos": "SELECT COUNT(*) AS total FROM tickets_soporte WHERE estado NOT IN ('resuelto','cerrado')",
    "reclamos_total": "SELECT COUNT(*) AS total FROM tickets_soporte",
    "reportes_chat": "SELECT COUNT(*) AS total FROM reportes_mensajes",
    "reportes_mensajes_pendientes": """SELECT COUNT(*) AS total FROM reportes_mensajes r
        LEFT JOIN revisiones_reportes rr ON rr.reporte_id = r.id
        WHERE COALESCE(rr.estado, 'pendiente') = 'pendiente'""",
    "licencias_pendientes": "SELECT COUNT(*) AS total FROM licencias_conducir WHERE estado = 'pendiente'",
    "conductores_esperando_verificacion": """SELECT COUNT(DISTINCT usuario_id) AS total
        FROM licencias_conducir WHERE estado = 'pendiente'""",
    "reintegros_sena_pendientes": """SELECT COUNT(*) AS total FROM pagos_sena_reintegros
        WHERE estado IN ('pendiente', 'solicitando', 'en_proceso', 'error_reintento', 'requiere_revision')""",
    "metodos_pago": "SELECT COUNT(*) AS total FROM metodos_pago",
    "paquetes": "SELECT COUNT(*) AS total FROM paquetes",
    "eventos": "SELECT COUNT(*) AS total FROM eventos",
}


def obtener_metricas(con: sqlite3.Connection, desde_hoy: str) -> dict[str, int]:
    resultado = {
        nombre: _contar(con, consulta)
        for nombre, consulta in CONSULTAS_RESUMEN.items()
    }
    resultado["acciones_hoy"] = _contar(
        con, "SELECT COUNT(*) AS total FROM actividad_sistema WHERE creado >= ?",
        (desde_hoy,),
    )
    return resultado


def _contar(con, consulta: str, parametros: tuple = ()) -> int:
    fila = con.execute(consulta, parametros).fetchone()
    return int(fila["total"] or 0)
