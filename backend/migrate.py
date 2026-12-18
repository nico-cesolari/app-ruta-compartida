# Archivo: backend/migrate.py
"""Comando único de migraciones del backend.

Inicializa el DDL idempotente de los módulos y ejecuta las migraciones de datos
versionadas, registrando cada versión aplicada en `migraciones_esquema`.
El lanzador local y el despliegue ejecutan este proceso una vez antes de iniciar la API.
"""

from __future__ import annotations

import logging

from compartido.persistencia import cerrar, inicializar
from modulos.observabilidad.eventos_seguridad import inicializar_tabla_eventos_seguridad
from modulos.observabilidad.esquema import inicializar_tabla_solicitudes_http
from modulos.soporte.api import inicializar_tablas_admin


def ejecutar() -> None:
    """Aplica el DDL modular y las migraciones pendientes en una transacción."""
    try:
        inicializar()
        inicializar_tablas_admin()
        inicializar_tabla_eventos_seguridad()
        inicializar_tabla_solicitudes_http()
    finally:
        cerrar()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    ejecutar()
