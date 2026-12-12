# Archivo: backend/modulos/soporte/casos_uso/actividad_panel.py
"""Casos de uso de lectura administrativa de actividad y notificaciones."""
from __future__ import annotations

from typing import Any

from compartido.persistencia import conexion
from modulos.soporte.seguridad import _autorizar_admin
from modulos.soporte.persistencia import actividad_panel as repositorio
from modulos.soporte.utilidades import normalizar_paginacion
from modulos.identidad.api import correo_legible


class GestorActividadPanel:
    """Controlador de consultas administrativas de actividad y notificaciones."""

    def __init__(
        self, abrir_conexion=None, repositorio_actividad=None,
        autorizar_admin=None, normalizar=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_actividad or repositorio
        self._autorizar = autorizar_admin or _autorizar_admin
        self._normalizar = normalizar or normalizar_paginacion

    def listar_actividad(
        self, consulta: str, limite: int, offset: int, admin_token: str | None,
    ) -> dict[str, Any]:
        return self._listar(
            self._repositorio.listar_actividad, consulta, limite, offset, admin_token,
        )

    def listar_notificaciones(
        self, consulta: str, limite: int, offset: int, admin_token: str | None,
    ) -> dict[str, Any]:
        return self._listar(
            self._repositorio.listar_notificaciones, consulta, limite, offset, admin_token,
        )

    def _listar(self, operacion, consulta, limite, offset, admin_token):
        self._autorizar(admin_token)
        limite, offset = self._normalizar(limite, offset)
        with self._abrir_conexion() as con:
            filas, total = operacion(con, consulta, limite, offset)
        return _presentar_resultado(filas, total, limite, offset)


def listar_actividad(
    consulta: str, limite: int, offset: int, admin_token: str | None,
) -> dict[str, Any]:
    """Fachada compatible de consulta de actividad."""
    return GestorActividadPanel().listar_actividad(consulta, limite, offset, admin_token)


def listar_notificaciones(
    consulta: str, limite: int, offset: int, admin_token: str | None,
) -> dict[str, Any]:
    """Fachada compatible de consulta administrativa de notificaciones."""
    return GestorActividadPanel().listar_notificaciones(
        consulta, limite, offset, admin_token,
    )


def _presentar_resultado(filas, total: int, limite: int, offset: int) -> dict[str, Any]:
    items = []
    for fila in filas:
        item = dict(fila)
        if "email" in item:
            item["email"] = correo_legible(item.get("email"))
        item.pop("email_hash", None)
        items.append(item)
    return {
        "items": items,
        "total": total, "limit": limite, "offset": offset,
    }
