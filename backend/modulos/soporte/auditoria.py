# Archivo: backend/modulos/soporte/auditoria.py
"""Middleware de auditoría de mutaciones de la aplicación móvil."""
from __future__ import annotations

from datetime import datetime, timezone
import asyncio
import logging
import uuid

import jwt
from fastapi import Request

from compartido.persistencia import conexion
from compartido.modo_piloto import modo_piloto_activo
from compartido.secretos import obtener_secreto
from modulos.soporte.seguridad import _autorizar_admin

_LOG = logging.getLogger("ruta.admin")


def _ahora() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def instalar_auditoria(app) -> None:
    """Registra el middleware de auditoría HTTP."""
    app.middleware("http")(registrar_mutaciones_de_la_app)


async def registrar_mutaciones_de_la_app(request: Request, call_next):
    """Registra las mutaciones móviles exitosas sin datos sensibles."""
    if not _debe_auditar(request):
        return await call_next(request)
    respuesta = await call_next(request)
    if respuesta.status_code < 200 or respuesta.status_code >= 400:
        return respuesta
    # La validación de sesiones administrativas consulta persistencia; no debe
    # ejecutarse en el event loop del middleware ASGI.
    actor = await asyncio.to_thread(_actor_auditado, request)
    if actor:
        await asyncio.to_thread(
            _guardar_actividad, request, actor, respuesta.status_code,
        )
    return respuesta


def _debe_auditar(request: Request) -> bool:
    metodo, ruta = request.method.upper(), request.url.path
    if not ruta.startswith("/mobile/"):
        return False
    es_ruta_admin = (
        ruta.startswith("/mobile/soporte/admin/")
        or ruta.startswith("/mobile/soporte/tickets/admin")
    )
    if modo_piloto_activo() and not es_ruta_admin:
        return False
    # Las lecturas del panel exponen datos personales; se auditan igual que sus mutaciones.
    es_ruta_admin = (
        ruta.startswith("/mobile/soporte/admin/")
        or ruta.startswith("/mobile/soporte/tickets/admin")
    )
    es_lectura_admin = metodo == "GET" and es_ruta_admin
    es_mutacion = metodo in {"POST", "PUT", "PATCH", "DELETE"}
    if not es_lectura_admin and not es_mutacion:
        return False
    return not _es_ruta_sensible(ruta)


def _es_ruta_sensible(ruta: str) -> bool:
    exclusiones = (
        "/auth/", "/soporte/admin/login", "/chat/media/",
        "/ubicacion", "/ws/",
    )
    return (
        any(fragmento in ruta for fragmento in exclusiones)
        or ruta == "/mobile/soporte/tickets"
        or ruta.endswith("/seguimiento")
    )


def _actor_auditado(request: Request) -> dict | None:
    ruta = request.url.path
    if (
        ruta.startswith("/mobile/soporte/admin/")
        or ruta.startswith("/mobile/soporte/tickets/admin")
    ):
        token_admin = request.headers.get("x-support-admin-token", "")
        if not token_admin:
            return None
        try:
            datos = _autorizar_admin(token_admin)
        except Exception:
            return None
        identificador = datos.get("sub")
        if not identificador:
            return None
        return {
            "usuario_id": None,
            "actor_tipo": "admin",
            "actor_identificador": str(identificador),
        }

    encabezado = request.headers.get("authorization", "")
    if not encabezado.lower().startswith("bearer "):
        return None
    try:
        datos = _decodificar_token_auditoria(encabezado[7:].strip())
    except Exception:
        return None
    usuario_id = datos.get("sub")
    if not usuario_id or datos.get("role") == "dashboard_admin":
        return None
    return {
        "usuario_id": str(usuario_id),
        "actor_tipo": "usuario",
        "actor_identificador": str(usuario_id),
    }


def _decodificar_token_auditoria(token: str) -> dict:
    """Valida access JWT K1 y conserva los tokens heredados hasta su expiración."""
    clave_dedicada = obtener_secreto("ACCESS_TOKEN_SIGNING_KEY_K1")
    secreto_legado = obtener_secreto("JWT_SECRET")
    try:
        return jwt.decode(
            token, clave_dedicada or secreto_legado, algorithms=["HS256"],
        )
    except jwt.InvalidSignatureError:
        if not clave_dedicada:
            raise
        return jwt.decode(token, secreto_legado, algorithms=["HS256"])


def _guardar_actividad(request: Request, actor: dict, estado_http: int) -> None:
    metodo = request.method.upper()
    plantilla = getattr(request.scope.get("route"), "path", request.url.path)
    accion = f"{metodo} {plantilla}"
    try:
        _insertar_actividad(actor, metodo, plantilla, accion, estado_http)
    except Exception:
        _LOG.exception("No se pudo registrar una actividad administrativa de la app")


def _insertar_actividad(
    actor: dict, metodo: str, plantilla: str, accion: str, estado_http: int
) -> None:
    with conexion() as con:
        con.execute(
            """INSERT INTO actividad_sistema
               (id, usuario_id, metodo, ruta, accion, estado_http, creado,
                actor_tipo, actor_identificador)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                uuid.uuid4().hex, actor.get("usuario_id"), metodo,
                plantilla[:300], accion[:300], estado_http, _ahora(),
                actor.get("actor_tipo", "usuario"),
                actor.get("actor_identificador"),
            ),
        )
