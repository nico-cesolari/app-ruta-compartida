# Archivo: backend/modulos/viajes/trabajador_propuestas_parciales.py
"""Expiración periódica de propuestas parciales fuera del proceso HTTP."""

from __future__ import annotations

import logging
import threading

from modulos.viajes.casos_uso.propuestas_parciales import (
    expirar_propuestas_parciales,
)

_INTERVALO_SEGUNDOS = 60
_LOG = logging.getLogger("ruta.viajes.propuestas_parciales")
_detener = threading.Event()
_hilo: threading.Thread | None = None


def _ejecutar() -> None:
    """Expira propuestas vencidas y registra la cantidad procesada."""
    while not _detener.is_set():
        try:
            cantidad = expirar_propuestas_parciales()
            if cantidad:
                _LOG.info(
                    "Se cancelaron %s propuestas parciales vencidas.",
                    cantidad,
                )
        except Exception:
            _LOG.exception(
                "Falló la expiración periódica de propuestas parciales."
            )

        _detener.wait(_INTERVALO_SEGUNDOS)


def iniciar_expiracion_propuestas() -> None:
    """Inicia una única tarea periódica de expiración."""
    global _hilo

    if _hilo is not None and _hilo.is_alive():
        return

    _detener.clear()
    _hilo = threading.Thread(
        target=_ejecutar,
        name="expiracion-propuestas-parciales",
        daemon=True,
    )
    _hilo.start()


def detener_expiracion_propuestas() -> None:
    """Solicita el cierre y espera la finalización del worker."""
    global _hilo

    _detener.set()
    if _hilo is None:
        return

    _hilo.join(timeout=15)
    if not _hilo.is_alive():
        _hilo = None
