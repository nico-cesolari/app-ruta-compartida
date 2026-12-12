# Archivo: backend/modulos/identidad/rutas/autenticacion.py
"""Fachada de autenticación: compone OAuth, correo y cierre de sesión."""
from __future__ import annotations

import hashlib

from fastapi import APIRouter, Depends, Request

from modulos.identidad.api import exigir_limite_ip, obtener_ip_cliente, obtener_usuario_actual
from modulos.identidad.rutas.oauth import registrar_rutas_oauth
from modulos.identidad.rutas.correo import registrar_rutas_correo
from modulos.identidad.casos_uso.sesiones import GestorSesiones
from modulos.identidad.modelos import RefreshSessionBody, RevocarRefreshBody
from modulos.identidad.limites import exigir_limite_identificador
from modulos.identidad.persistencia.sesiones import revocar_refresh_token

gestor_sesiones = GestorSesiones()


def renovar_sesion(refresh_token: str) -> dict:
    """Fachada estable que conserva la instancia configurada del gestor de sesiones."""
    return gestor_sesiones.renovar(refresh_token)


def crear_router() -> APIRouter:
    """Compone todos los endpoints de autenticación."""
    router = APIRouter(tags=["identidad"])
    registrar_rutas_oauth(router)
    registrar_rutas_correo(router)
    router.add_api_route("/auth/logout", cerrar_sesion_actual, methods=["POST"])
    router.add_api_route("/auth/refresh", refrescar_sesion, methods=["POST"])
    router.add_api_route("/auth/refresh/revoke", revocar_refresh, methods=["POST"])
    return router


def cerrar_sesion_actual(usuario: dict = Depends(obtener_usuario_actual)) -> dict:
    """Revoca todos los JWT activos de la cuenta autenticada."""
    gestor_sesiones.revocar_todas(usuario["google_id"])
    return {"ok": True, "mensaje": "Se cerraron las sesiones activas."}



def refrescar_sesion(body: RefreshSessionBody, request: Request) -> dict:
    """Rota un refresh token y entrega una nueva sesión de acceso."""
    _limitar_refresh(request, "auth_refresh", body.refresh_token, max_intentos_token=10)
    return renovar_sesion(body.refresh_token)


def revocar_refresh(body: RevocarRefreshBody, request: Request) -> dict:
    """Revoca la familia indicada para permitir logout aunque el access haya vencido."""
    _limitar_refresh(request, "auth_refresh_revoke", body.refresh_token, max_intentos_token=20)
    revocar_refresh_token(body.refresh_token)
    return {"ok": True, "mensaje": "La sesión local fue cerrada."}



def _limitar_refresh(
    request: Request, operacion: str, refresh_token: str,
    *, max_intentos_token: int,
) -> None:
    """Limita por token opaco y aplica una barrera IP amplia para NAT/CGNAT."""
    huella_token = hashlib.sha256(refresh_token.encode("utf-8")).hexdigest()
    exigir_limite_ip(
        operacion,
        obtener_ip_cliente(request),
        300,
        900,
    )
    exigir_limite_identificador(
        f"{operacion}:token", huella_token, max_intentos_token, 900,
    )
