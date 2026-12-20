# Archivo: backend/worker.py
"""Proceso dedicado para tareas asíncronas durables del backend."""
from __future__ import annotations

import logging
import os
import signal
import threading

from compartido.persistencia import cerrar
from modulos.identidad.trabajador_licencias import (
    detener_expiracion_licencias,
    iniciar_expiracion_licencias,
)
from modulos.viajes.trabajador_propuestas_parciales import (
    detener_expiracion_propuestas,
    iniciar_expiracion_propuestas,
)
from modulos.identidad.trabajador_storage import (
    detener_worker_storage,
    iniciar_worker_storage,
)
from modulos.mensajeria.trabajador_limpieza_ubicaciones import (
    detener_limpieza_ubicaciones,
    iniciar_limpieza_ubicaciones,
)
from modulos.notificaciones.trabajador_outbox import (
    detener_worker_outbox,
    iniciar_worker_outbox,
)

_LOG = logging.getLogger("ruta.worker")
_detener = threading.Event()


def _solicitar_detencion(_signum, _frame) -> None:
    """Solicita apagado ordenado ante SIGTERM o SIGINT."""
    _detener.set()


def _configurar_presupuesto_persistencia() -> None:
    """Limita las conexiones del worker sin sobreescribir su configuración explícita."""
    os.environ.setdefault("DATABASE_POOL_MIN_SIZE", "0")
    os.environ.setdefault("DATABASE_POOL_MAX_SIZE", "1")
    os.environ.setdefault("DATABASE_POOL_MAX_TOTAL", "1")
    os.environ.setdefault("DATABASE_POOL_TIMEOUT", "8")
    os.environ.setdefault("CHAT_PUBSUB_POOL_MAX_SIZE", "1")
    os.environ.setdefault("CHAT_PUBSUB_POOL_MAX_TOTAL", "1")


def ejecutar() -> None:
    """Ejecuta workers sobre el esquema que la API ya inicializó."""
    _configurar_presupuesto_persistencia()
    _detener.clear()
    signal.signal(signal.SIGTERM, _solicitar_detencion)
    signal.signal(signal.SIGINT, _solicitar_detencion)

    try:
        iniciar_limpieza_ubicaciones()
        iniciar_expiracion_licencias()
        iniciar_expiracion_propuestas()
        iniciar_worker_storage()
        iniciar_worker_outbox()

        _LOG.info("Proceso de workers iniciado.")
        _detener.wait()
    finally:
        # Cada cierre es independiente: un error no debe impedir
        # detener los demás trabajadores ni liberar la conexión.
        try:
            detener_worker_outbox()
        finally:
            try:
                detener_expiracion_propuestas()
            finally:
                try:
                    detener_expiracion_licencias()
                finally:
                    try:
                        detener_worker_storage()
                    finally:
                        try:
                            detener_limpieza_ubicaciones()
                        finally:
                            cerrar()
                            _LOG.info("Proceso de workers detenido.")


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    ejecutar()
