# Archivo: backend/modulos/identidad/rutas/dependencias.py
"""Dependencias HTTP de autenticación; no forman parte de los casos de uso."""
from __future__ import annotations

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

_esquema_bearer = HTTPBearer()


def obtener_usuario_actual(
    credenciales: HTTPAuthorizationCredentials = Depends(_esquema_bearer),
) -> dict:
    """Valida el JWT recibido por HTTP y recupera la cuenta autenticada."""
    # La sesión se importa al resolver la petición, no al importar el router.
    from modulos.identidad.casos_uso.sesiones import obtener_usuario_por_token
    # RN-001: Las operaciones privadas requieren una sesión autenticada válida; no existe acceso como invitado.
    return obtener_usuario_por_token(credenciales.credentials)
