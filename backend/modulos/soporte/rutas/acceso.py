# Archivo: backend/modulos/soporte/rutas/acceso.py
"""Autenticación administrativa y redirección del panel."""
from __future__ import annotations

import os
import time
import uuid

import jwt
from fastapi import HTTPException, Request
from fastapi.responses import RedirectResponse

from modulos.observabilidad.eventos_seguridad import registrar_intento_login_admin
from modulos.soporte.base import AdminLoginBody, router
from modulos.soporte.seguridad import (
    _autorizar_admin,
    _exigir_secreto_jwt,
    _limitar_login,
    registrar_sesion_admin,
    revocar_sesion_admin,
    verificar_credenciales_admin,
)


@router.post("/mobile/soporte/admin/login", summary="Iniciar sesión administrativa")
def iniciar_sesion_admin(body: AdminLoginBody, request: Request) -> dict:
    try:
        _limitar_login(request)
    except HTTPException as error:
        if error.status_code == 429:
            registrar_intento_login_admin(request, limitado=True)
        raise

    try:
        credenciales_validas = verificar_credenciales_admin(
            body.usuario, body.contrasena, body.codigo_mfa,
        )
    except RuntimeError as error:
        raise HTTPException(
            status_code=503,
            detail="El acceso administrativo no está configurado de forma segura.",
        ) from error

    if not credenciales_validas:
        registrar_intento_login_admin(request)
        raise HTTPException(status_code=401, detail="Credenciales o código de autenticación incorrectos.")

    ahora = int(time.time())
    expira = ahora + 60 * 60 * 8
    identificador_sesion = uuid.uuid4().hex
    secreto_admin = _exigir_secreto_jwt()
    registrar_sesion_admin(body.usuario.strip(), identificador_sesion, ahora, expira)
    token = jwt.encode(
        {
            "sub": body.usuario.strip(),
            "role": "dashboard_admin",
            "iat": ahora,
            "exp": expira,
            "jti": identificador_sesion,
        },
        secreto_admin,
        algorithm="HS256",
        headers={"kid": "k1"},
    )
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in": expira - ahora,
        "usuario": body.usuario.strip(),
    }


@router.post("/mobile/soporte/admin/logout", summary="Cerrar sesión administrativa")
def cerrar_sesion_admin(request: Request) -> dict[str, bool]:
    token = request.headers.get("x-support-admin-token", "")
    datos = _autorizar_admin(token)
    revocar_sesion_admin(datos["sub"], datos["jti"])
    return {"ok": True}


@router.get("/soporte", include_in_schema=False)
def pagina_soporte() -> RedirectResponse:
    destino = os.getenv("WEB_FRONTEND_URL", "http://localhost:5173").strip().rstrip("/")
    if not destino.startswith(("http://", "https://")):
        raise HTTPException(status_code=500, detail="La URL de la web no está configurada correctamente.")
    return RedirectResponse(url=f"{destino}/", status_code=307)
