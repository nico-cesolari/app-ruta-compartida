# Archivo: backend/lifespan.py
"""Ciclo de vida HTTP y recursos compartidos por instancia API."""
from __future__ import annotations

from contextlib import asynccontextmanager

from modulos.identidad.api import validar_configuracion_proxy

from modulos.mensajeria.pubsub import (
    detener_pubsub_chat,
    iniciar_pubsub_chat,
)
from modulos.observabilidad.solicitudes_recientes import (
    detener_worker_solicitudes,
    iniciar_worker_solicitudes,
)


@asynccontextmanager
async def lifespan_aplicacion(_app):
    """Inicia solo recursos propios de la API y libera todo durante el apagado.

    Los trabajos periódicos y durables (expiración de licencias, limpieza de
    almacenamiento, ubicaciones y outbox) pertenecen al proceso dedicado
    `worker.py`. No deben iniciarse desde cada worker Gunicorn: hacerlo
    multiplica consumidores, consultas y conexiones al escalar HTTP_WORKERS.
    """
    tarea_pubsub = None
    telemetria_iniciada = False
    try:
        # No iniciar tráfico/recursos si la IP de origen no puede resolverse
        # detrás de proxies explícitamente confiables.
        validar_configuracion_proxy()
        # La cola de telemetría es local a cada proceso HTTP y se drena al cerrar.
        iniciar_worker_solicitudes()
        telemetria_iniciada = True
        # Cada proceso API mantiene su propia suscripción al bus de chat.
        tarea_pubsub = await iniciar_pubsub_chat()
        yield
    finally:
        # Se drena primero la telemetría y se mantiene la base disponible
        # mientras se cierran los demás recursos de esta instancia.
        try:
            if telemetria_iniciada:
                detener_worker_solicitudes()
        finally:
            if tarea_pubsub is not None:
                await detener_pubsub_chat(tarea_pubsub)
