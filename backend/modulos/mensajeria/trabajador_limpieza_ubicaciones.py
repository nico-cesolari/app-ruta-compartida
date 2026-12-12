# Archivo: backend/modulos/mensajeria/trabajador_limpieza_ubicaciones.py
"""Ciclo de vida del proceso periódico de limpieza de ubicaciones."""
from __future__ import annotations

import logging
import threading
from contextlib import asynccontextmanager

from modulos.mensajeria.casos_uso.ubicaciones import expirar_sesiones

_INTERVALO_SEGUNDOS = 30
_logger = logging.getLogger(__name__)
_evento_detencion = threading.Event()
_hilo: threading.Thread | None = None


def iniciar_limpieza_ubicaciones() -> None:
    """Arranca un único trabajador; el esquema ya fue inicializado por el bootstrap."""
    global _hilo
    if _hilo is not None and _hilo.is_alive():
        return
    _evento_detencion.clear()
    _hilo = threading.Thread(
        target=_ejecutar_limpieza,
        name="limpieza-ubicaciones-chat",
        daemon=True,
    )
    _hilo.start()


def detener_limpieza_ubicaciones() -> None:
    """Solicita la detención y espera el cierre del trabajador."""
    global _hilo
    _evento_detencion.set()
    if _hilo is None:
        return
    _hilo.join(timeout=_INTERVALO_SEGUNDOS)
    if not _hilo.is_alive():
        _hilo = None


def _ejecutar_limpieza() -> None:
    """Ejecuta la limpieza y registra fallos sin ocultarlos."""
    while not _evento_detencion.is_set():
        try:
            expirar_sesiones()
        except Exception:
            _logger.exception("Falló la limpieza periódica de ubicaciones compartidas.")
        _evento_detencion.wait(_INTERVALO_SEGUNDOS)


@asynccontextmanager
async def lifespan_mensajeria(_app):
    """Vincula el trabajador de ubicaciones al ciclo de vida de FastAPI."""
    iniciar_limpieza_ubicaciones()
    try:
        yield
    finally:
        detener_limpieza_ubicaciones()
