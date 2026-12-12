# Archivo: backend/modulos/viajes/casos_uso/actividades.py
"""Caso de uso para registrar actividad de un usuario."""
from __future__ import annotations

import uuid

from modulos.viajes.utilidades import ahora_iso
from modulos.notificaciones.api import registrar_actividad_usuario as insertar_actividad_usuario


class GestorRegistroActividad:
    """Coordina la creación de una actividad dentro de la transacción origen."""

    def __init__(self, insertar=None, generar_id=None, reloj=None):
        self._insertar = insertar or insertar_actividad_usuario
        self._generar_id = generar_id or (lambda: uuid.uuid4().hex)
        self._reloj = reloj or ahora_iso

    def registrar(
        self, con, usuario_id: str, tipo: str, titulo: str,
        detalle: str = "", referencia_id: str | None = None,
    ) -> None:
        actividad = self._construir(usuario_id, tipo, titulo, detalle, referencia_id)
        self._insertar(con, actividad)

    def _construir(self, usuario_id, tipo, titulo, detalle, referencia_id):
        return {
            "id": self._generar_id(),
            "usuario_id": usuario_id,
            "tipo": tipo,
            "titulo": titulo,
            "detalle": detalle[:500],
            "referencia_id": referencia_id,
            "creado": self._reloj(),
        }


def registrar_actividad(
    con, usuario_id: str, tipo: str, titulo: str,
    detalle: str = "", referencia_id: str | None = None,
) -> None:
    """Fachada compatible; la transacción sigue perteneciendo al caso origen."""
    GestorRegistroActividad().registrar(
        con, usuario_id, tipo, titulo, detalle, referencia_id
    )
