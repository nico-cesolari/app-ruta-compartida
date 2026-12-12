# Archivo: backend/modulos/soporte/casos_uso/reservas_panel.py
"""Caso de uso de consulta administrativa de reservas."""
from __future__ import annotations

from typing import Any

from compartido.persistencia import conexion
from modulos.soporte.seguridad import _autorizar_admin
from modulos.soporte.persistencia import reservas_panel as repositorio
from modulos.soporte.utilidades import normalizar_paginacion
from modulos.identidad.api import correo_legible


class GestorReservasPanel:
    """Controlador de consulta paginada de reservas para el panel."""

    def __init__(self, abrir_conexion=None, repositorio_reservas=None,
                 autorizar_admin=None, normalizar=None):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_reservas or repositorio
        self._autorizar = autorizar_admin or _autorizar_admin
        self._normalizar = normalizar or normalizar_paginacion

    def listar(
        self, consulta: str, limite: int, offset: int, admin_token: str | None,
        estado: str = "todos",
    ):
        self._autorizar(admin_token)
        limite, offset = self._normalizar(limite, offset)
        with self._abrir_conexion() as con:
            filas, total = self._repositorio.listar_reservas(
                con, consulta, limite, offset, estado,
            )
        items = []
        for fila in filas:
            item = dict(fila)
            item["pasajero_email"] = correo_legible(item.get("pasajero_email"))
            item.pop("pasajero_email_hash", None)
            items.append(item)
        return {"items": items, "total": total, "limit": limite, "offset": offset}


def listar_reservas(
    consulta: str, limite: int, offset: int, admin_token: str | None,
    estado: str = "todos",
) -> dict[str, Any]:
    """Fachada compatible de consulta de reservas."""
    return GestorReservasPanel().listar(
        consulta, limite, offset, admin_token, estado,
    )
