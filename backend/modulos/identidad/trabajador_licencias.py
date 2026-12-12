# Archivo: backend/modulos/identidad/trabajador_licencias.py
"""Expiración periódica de licencias sin escrituras en consultas HTTP."""
from __future__ import annotations

import logging
import threading

from modulos.identidad.persistencia.licencias import expirar_licencias_conducir

_INTERVALO_SEGUNDOS = 15 * 60
_LOG = logging.getLogger("ruta.identidad.licencias")
_detener = threading.Event()
_hilo: threading.Thread | None = None


def _ejecutar() -> None:
    """Expira licencias vencidas y revoca roles en un proceso de fondo."""
    while not _detener.is_set():
        try:
            cantidad = expirar_licencias_conducir()
            if cantidad:
                _LOG.info("Se revocaron %s roles de conductor sin licencia vigente.", cantidad)
        except Exception:
            _LOG.exception("Falló la expiración periódica de licencias de conducir.")
        _detener.wait(_INTERVALO_SEGUNDOS)


def iniciar_expiracion_licencias() -> None:
    """Inicia una única tarea periódica de expiración."""
    global _hilo
    if _hilo is not None and _hilo.is_alive():
        return
    _detener.clear()
    _hilo = threading.Thread(
        target=_ejecutar,
        name="expiracion-licencias",
        daemon=True,
    )
    _hilo.start()


def detener_expiracion_licencias() -> None:
    """Solicita el cierre y espera la finalización de la tarea."""
    global _hilo
    _detener.set()
    if _hilo is None:
        return
    _hilo.join(timeout=15)
    if not _hilo.is_alive():
        _hilo = None
