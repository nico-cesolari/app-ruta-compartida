# Archivo: backend/modulos/soporte/casos_uso/viajes_panel.py
"""Caso de uso de consulta administrativa de viajes."""
from __future__ import annotations

from typing import Any

from compartido.persistencia import conexion
from modulos.soporte.seguridad import _autorizar_admin
from modulos.soporte.persistencia import viajes_panel as repositorio
from modulos.soporte.utilidades import normalizar_paginacion


class GestorViajesPanel:
    """Controlador de consulta paginada de viajes para el panel."""

    def __init__(self, abrir_conexion=None, repositorio_viajes=None,
                 autorizar_admin=None, normalizar=None):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_viajes or repositorio
        self._autorizar = autorizar_admin or _autorizar_admin
        self._normalizar = normalizar or normalizar_paginacion

    def listar(self, consulta: str, limite: int, offset: int, admin_token: str | None):
        self._autorizar(admin_token)
        limite, offset = self._normalizar(limite, offset)
        with self._abrir_conexion() as con:
            filas, total = self._repositorio.listar_viajes(con, consulta, limite, offset)
        return {"items": [dict(f) for f in filas], "total": total, "limit": limite, "offset": offset}


def listar_viajes(
    consulta: str, limite: int, offset: int, admin_token: str | None,
) -> dict[str, Any]:
    """Fachada compatible de consulta de viajes."""
    return GestorViajesPanel().listar(consulta, limite, offset, admin_token)
