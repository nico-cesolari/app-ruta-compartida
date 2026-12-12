# Archivo: backend/modulos/identidad/trabajador_storage.py
"""Worker durable para borrar objetos privados después de eliminar sus referencias."""

from __future__ import annotations

import logging
import threading

from compartido.almacenamiento_privado import eliminar_objetos_privados
from compartido.persistencia import conexion
from modulos.identidad.persistencia import storage_eliminaciones as repositorio

_LOG = logging.getLogger("ruta.identidad.storage")
_INTERVALO_SEGUNDOS = 60
_detener = threading.Event()
_hilo: threading.Thread | None = None


def procesar_eliminaciones_pendientes(limite: int = 50) -> int:
    """Elimina un lote por bucket y confirma cada entrada con su lease vigente."""
    with conexion() as con:
        pendientes = repositorio.tomar_pendientes(con, limite=limite)

    if not pendientes:
        return 0

    validos = [
        item for item in pendientes
        if repositorio.ruta_storage_valida(item["ruta"])
    ]
    invalidos = [
        item for item in pendientes
        if not repositorio.ruta_storage_valida(item["ruta"])
    ]

    correcto = False
    detalle_fallo = "El almacenamiento no confirmó la eliminación del lote."
    if validos:
        try:
            # El gateway agrupa por bucket y ejecuta una solicitud por grupo,
            # en lugar de una solicitud HTTP por cada objeto.
            correcto = eliminar_objetos_privados([
                item["ruta"] for item in validos
            ])
        except Exception as error:
            detalle_fallo = str(error)[:500]
            _LOG.exception(
                "Falló la eliminación en lote de %s objetos privados.",
                len(validos),
            )

    completadas = 0
    with conexion() as con:
        for item in invalidos:
            registrada = repositorio.registrar_fallo(
                con,
                item["id"],
                "La clave de Storage no pertenece a un namespace permitido.",
                lease_hasta=item["lease_hasta"],
            )
            if registrada:
                _LOG.error(
                    "Se rechazó una clave inválida en la cola de Storage: %s.",
                    item["id"],
                )

        for item in validos:
            if correcto:
                finalizada = repositorio.marcar_completada(
                    con, item["id"], lease_hasta=item["lease_hasta"],
                )
                if finalizada:
                    completadas += 1
                else:
                    _LOG.info(
                        "Se ignoró la finalización del objeto %s: el lease ya pertenece a otro worker.",
                        item["id"],
                    )
            else:
                registrada = repositorio.registrar_fallo(
                    con,
                    item["id"],
                    detalle_fallo,
                    lease_hasta=item["lease_hasta"],
                )
                if not registrada:
                    _LOG.info(
                        "Se ignoró el fallo del objeto %s: el lease ya pertenece a otro worker.",
                        item["id"],
                    )
    return completadas


def _ejecutar() -> None:
    while not _detener.is_set():
        try:
            completadas = procesar_eliminaciones_pendientes()
            if completadas:
                _LOG.info(
                    "Se eliminaron %s objetos privados pendientes.",
                    completadas,
                )
        except Exception:
            _LOG.exception("Falló el ciclo de limpieza de objetos privados.")
        _detener.wait(_INTERVALO_SEGUNDOS)


def iniciar_worker_storage() -> None:
    """Inicia una única tarea periódica de borrado en el proceso worker."""
    global _hilo
    if _hilo is not None and _hilo.is_alive():
        return
    _detener.clear()
    _hilo = threading.Thread(
        target=_ejecutar, name="limpieza-storage-privado", daemon=True,
    )
    _hilo.start()


def detener_worker_storage() -> None:
    """Detiene el worker y espera su finalización ordenada."""
    global _hilo
    _detener.set()
    if _hilo is None:
        return
    _hilo.join(timeout=15)
    if not _hilo.is_alive():
        _hilo = None
