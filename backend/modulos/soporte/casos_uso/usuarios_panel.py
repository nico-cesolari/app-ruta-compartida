# Archivo: backend/modulos/soporte/casos_uso/usuarios_panel.py
"""Caso de uso de consulta administrativa de usuarios."""
from __future__ import annotations

from collections import defaultdict
from typing import Any

from compartido.persistencia import conexion
from modulos.soporte.seguridad import _autorizar_admin
from modulos.soporte.persistencia import usuarios_panel as repositorio
from modulos.soporte.utilidades import normalizar_paginacion
from modulos.soporte.presentadores import presentar_usuario_admin


class GestorUsuariosPanel:
    """Controlador de consulta y presentación de cuentas para administración."""

    def __init__(self, abrir_conexion=None, repositorio_usuarios=None,
                 autorizar_admin=None, normalizar=None, presentar=None):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_usuarios or repositorio
        self._autorizar = autorizar_admin or _autorizar_admin
        self._normalizar = normalizar or normalizar_paginacion
        self._presentar = presentar or presentar_usuario_admin

    def listar(self, consulta: str, limite: int, offset: int, admin_token: str | None):
        self._autorizar(admin_token)
        limite, offset = self._normalizar(limite, offset)
        with self._abrir_conexion() as con:
            filas, total = self._repositorio.listar_usuarios(con, consulta, limite, offset)
            usuarios_pagina = [str(fila["id"]) for fila in filas]
            roles = self._repositorio.listar_roles(con, usuarios_pagina)
        return _presentar_usuarios(filas, roles, total, limite, offset, self._presentar)


def listar_usuarios(
    consulta: str, limite: int, offset: int, admin_token: str | None,
) -> dict[str, Any]:
    """Fachada compatible de consulta administrativa de usuarios."""
    return GestorUsuariosPanel().listar(consulta, limite, offset, admin_token)


def _presentar_usuarios(filas, roles, total: int, limite: int, offset: int, presentar=None):
    convertir = presentar_usuario_admin if presentar is None else presentar
    roles_por_usuario = defaultdict(list)
    for fila in roles:
        roles_por_usuario[fila["usuario_id"]].append(fila["rol"])
    return {
        "items": [convertir(fila, roles_por_usuario) for fila in filas],
        "total": total, "limit": limite, "offset": offset,
    }
