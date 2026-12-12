# Archivo: backend/modulos/observabilidad/servicio_health.py
"""Comprobaciones de disponibilidad de dependencias críticas."""
from __future__ import annotations

import logging

from compartido.persistencia import conexion

_LOG = logging.getLogger("ruta.health")


def verificar_base_de_datos() -> bool:
    """Comprueba conectividad SQL sin modificar el estado de la aplicación."""
    try:
        with conexion() as con:
            con.execute("SELECT 1").fetchone()
    except Exception:
        _LOG.warning("La comprobación de readiness no pudo acceder a la base de datos.", exc_info=True)
        return False
    return True
