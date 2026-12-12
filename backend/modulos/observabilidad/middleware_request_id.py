# Archivo: backend/modulos/observabilidad/middleware_request_id.py
"""Contexto de correlación y registro estructurado de solicitudes HTTP."""
from __future__ import annotations

import asyncio
import contextvars
import json
import logging
import re
import time
import uuid
from datetime import datetime, timezone
from collections.abc import Callable

from .solicitudes_recientes import encolar_solicitud
from compartido.modo_piloto import modo_piloto_activo
from .eventos_seguridad import (
    clasificar_solicitud_sospechosa,
    registrar_evento_http,
    origen_hmac_bloqueado,
    huella_origen_para_correlacion,
)
from .origen_http import obtener_ip_origen

_REQUEST_ID = contextvars.ContextVar("ruta_request_id", default=None)
_LOG = logging.getLogger("ruta.http")
_PATRON_REQUEST_ID = re.compile(r"^[A-Za-z0-9._-]{1,128}$")


def request_id_actual() -> str | None:
    """Devuelve el identificador de la solicitud en el contexto actual."""
    return _REQUEST_ID.get()


class MiddlewareRequestId:
    """Propaga un request ID seguro y registra duración y resultado HTTP."""

    def __init__(self, app: Callable):
        self.app = app

    async def __call__(self, scope, receive, send) -> None:
        """Enriquece el ciclo ASGI sin interceptar ni almacenar el cuerpo."""
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        request_id = _obtener_request_id(scope.get("headers", []))
        contexto = _REQUEST_ID.set(request_id)
        inicio = time.perf_counter()
        estado = 500

        async def enviar_con_request_id(mensaje):
            nonlocal estado
            if mensaje["type"] == "http.response.start":
                estado = int(mensaje["status"])
                cabeceras = [
                    (nombre, valor)
                    for nombre, valor in mensaje.get("headers", [])
                    if nombre.lower() != b"x-request-id"
                ]
                cabeceras.append((b"x-request-id", request_id.encode("ascii")))
                mensaje = {**mensaje, "headers": cabeceras}
            await send(mensaje)

        try:
            ruta = str(scope.get("path") or "")
            rutas_exentas_bloqueo = {
                "/health", "/health/live", "/health/ready",
                "/mobile/health", "/mobile/app-version",
            }
            es_panel_admin = ruta.startswith("/mobile/soporte/admin/")
            origen_bloqueado = False
            if ruta not in rutas_exentas_bloqueo and not es_panel_admin:
                try:
                    ip_cliente = obtener_ip_origen(scope)
                    origen_bloqueado = await asyncio.to_thread(
                        origen_hmac_bloqueado, ip_cliente,
                    )
                except Exception:
                    # La indisponibilidad de persistencia no debe derribar la API.
                    _LOG.exception("No se pudo consultar el bloqueo de origen")
            if origen_bloqueado:
                scope["ruta_seguridad_origen_bloqueado"] = True
                await enviar_con_request_id({
                    "type": "http.response.start",
                    "status": 403,
                    "headers": [(b"content-type", b"application/json; charset=utf-8")],
                })
                await send({
                    "type": "http.response.body",
                    "body": b'{"detail":"Este origen fue bloqueado temporalmente por seguridad."}',
                })
            else:
                await self.app(scope, receive, enviar_con_request_id)
        finally:
            try:
                if not modo_piloto_activo():
                    await _registrar_solicitud(
                        request_id,
                        scope,
                        estado,
                        (time.perf_counter() - inicio) * 1000,
                    )
                ruta_recibida = str(scope.get("path") or "")
                ruta_registrada = getattr(scope.get("route"), "path", None)
                rutas_internas = {
                    "/health", "/health/live", "/health/ready",
                    "/mobile/health", "/mobile/app-version",
                }
                es_login_admin = ruta_recibida.rstrip("/") == "/mobile/soporte/admin/login"
                tipo_senal = None
                if ruta_recibida not in rutas_internas and not es_login_admin:
                    # La clasificación es local y barata. Solo enviamos trabajo al
                    # threadpool y abrimos otra conexión SQL cuando hay una señal.
                    tipo_senal = clasificar_solicitud_sospechosa(
                        ruta_recibida,
                        ruta_registrada if isinstance(ruta_registrada, str) else None,
                        estado,
                    )
                if tipo_senal and not scope.get("ruta_seguridad_origen_bloqueado"):
                    try:
                        await asyncio.to_thread(
                            registrar_evento_http, scope, estado, request_id,
                        )
                    except Exception:
                        _LOG.exception("No se pudo registrar actividad HTTP sospechosa")
            finally:
                # El contexto no debe contaminar la siguiente tarea ASGI ni
                # quedar asociado a un request tras un fallo del middleware.
                _REQUEST_ID.reset(contexto)


def _obtener_request_id(cabeceras: list[tuple[bytes, bytes]]) -> str:
    """Reutiliza solo IDs acotados y seguros; reemplaza valores arbitrarios."""
    valor = next(
        (contenido.decode("ascii", errors="ignore") for nombre, contenido in cabeceras
         if nombre.lower() == b"x-request-id"),
        "",
    )
    return valor if _PATRON_REQUEST_ID.fullmatch(valor) else uuid.uuid4().hex


async def _registrar_solicitud(
    request_id: str, scope, estado: int, duracion_ms: float,
) -> None:
    """Emite un registro JSON sin query strings ni datos del cuerpo."""
    ruta_registrada = getattr(scope.get("route"), "path", scope.get("path", ""))
    # Nunca persistimos el path crudo si el router no pudo resolverlo:
    # podría contener identificadores o datos personales en segmentos.
    ruta_segura = ruta_registrada if scope.get("route") is not None else "<unmatched>"
    registro = {
        "event": "http_request",
        "request_id": request_id,
        "method": scope.get("method", ""),
        "path": ruta_segura,
        "status_code": estado,
        "duration_ms": round(duracion_ms, 2),
        "created_at": datetime.now(timezone.utc).isoformat(timespec="microseconds"),
    }
    _LOG.info(json.dumps(registro, ensure_ascii=False, separators=(",", ":")))

    # La IP se transforma y solo su HMAC truncado entra en una tabla lateral
    # de telemetría. Nunca se añade al log ni se persiste la dirección original.
    registro_telemetria = dict(registro)
    cabeceras = {
        nombre.lower(): valor
        for nombre, valor in scope.get("headers", [])
    }
    registro_telemetria["app_version"] = cabeceras.get(
        b"x-app-version", b"",
    ).decode("ascii", errors="ignore")[:40]
    registro_telemetria["plataforma"] = cabeceras.get(
        b"x-app-platform", b"",
    ).decode("ascii", errors="ignore")[:10].lower()
    try:
        registro_telemetria["origen_hmac"] = huella_origen_para_correlacion(
            obtener_ip_origen(scope)
        )
    except Exception:
        _LOG.exception("No se pudo calcular la huella HMAC para correlación HTTP")

    # Excluimos consultas internas/sondas para que no contaminen el tráfico funcional.
    rutas_internas = {
        "/health",
        "/health/live",
        "/health/ready",
        "/mobile/health",
        "/mobile/app-version",
    }
    ruta_texto = str(ruta_registrada)
    es_panel_admin = ruta_texto.startswith("/mobile/soporte/admin/")
    if ruta_texto not in rutas_internas and not es_panel_admin:
        try:
            if not encolar_solicitud(registro_telemetria):
                _LOG.warning("Cola de telemetría HTTP llena; se omitió un registro.")
        except Exception:
            _LOG.exception("No se pudo encolar la solicitud en el buffer de diagnóstico")
