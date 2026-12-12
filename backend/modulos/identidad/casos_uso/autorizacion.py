# Archivo: backend/modulos/identidad/casos_uso/autorizacion.py
"""Caso de uso de autorización de roles dentro de una transacción activa."""
from __future__ import annotations

import sqlite3

from modulos.identidad.persistencia import licencias, roles, vehiculos
from modulos.identidad.politicas.roles import ContextoRol, seleccionar_politica


def exigir_rol(con: sqlite3.Connection, usuario_id: str, rol: str) -> None:
    licencia_vigente, perfil_completo = _requisitos_conductor(con, usuario_id, rol)
    contexto = ContextoRol(
        rol=rol,
        habilitado=rol in roles.listar_roles(con, usuario_id),
        licencia_vigente=licencia_vigente,
        perfil_conductor_completo=perfil_completo,
    )
    seleccionar_politica(rol).validar(contexto)


def _requisitos_conductor(
    con: sqlite3.Connection, usuario_id: str, rol: str
) -> tuple[bool, bool]:
    if rol != "conductor":
        return True, True
    licencia_vigente = licencias.licencia_vigente_en_transaccion(con, usuario_id)
    perfil_completo = vehiculos.tiene_vehiculo_activo_verificado(con, usuario_id)
    # Autorizar es una lectura: nunca debe modificar la asignación de roles.
    return licencia_vigente, perfil_completo
