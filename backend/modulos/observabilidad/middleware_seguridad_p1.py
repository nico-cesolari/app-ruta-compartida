# Archivo: backend/modulos/observabilidad/middleware_seguridad_p1.py
"""CORS, límites de cuerpo y rate limiting transversal para la API."""

from __future__ import annotations

import json
import os
from starlette.requests import Request
from starlette.concurrency import run_in_threadpool

from fastapi import HTTPException
from modulos.identidad.api import exigir_limite_ip, obtener_ip_cliente

_MAX_DIGITOS_CONTENT_LENGTH = 20


def _entero_entorno(nombre: str, defecto: int, minimo: int, maximo: int) -> int:
    try:
        valor = int(os.getenv(nombre, str(defecto)))
    except (TypeError, ValueError):
        valor = defecto
    return max(minimo, min(valor, maximo))


def _limite_cuerpo(content_type: str) -> int:
    if content_type.lower().startswith("multipart/form-data"):
        return _entero_entorno("MAX_MULTIPART_BODY_BYTES", 16 * 1024 * 1024, 1024, 64 * 1024 * 1024)
    if content_type.lower().startswith("application/json"):
        return _entero_entorno("MAX_JSON_BODY_BYTES", 5 * 1024 * 1024, 1024, 16 * 1024 * 1024)
    return _entero_entorno("MAX_OTHER_BODY_BYTES", 1024 * 1024, 1024, 8 * 1024 * 1024)


def _categoria_rate_limit(path: str, method: str) -> tuple[str, int] | None:
    escritura = method in {"POST", "PUT", "PATCH", "DELETE"}
    lectura = method in {"GET", "HEAD"}
    if not (escritura or lectura):
        return None
    normal = path.lower()
    if any(fragment in normal for fragment in ("/chat", "/mensajes", "/conversaciones", "/adjuntos")):
        return ("chat", 60) if escritura else ("chat_lectura", 180)
    if any(fragment in normal for fragment in ("/ubicacion", "/seguimiento")):
        return ("seguimiento_gps", 90) if escritura else ("seguimiento_gps_lectura", 300)
    if any(fragment in normal for fragment in ("/solicitudes", "/reservas", "/viajes")):
        return ("reservas", 30) if escritura else ("reservas_lectura", 120)
    if "/paquetes" in normal:
        return ("paquetes", 15) if escritura else ("paquetes_lectura", 60)
    if "/eventos" in normal:
        return ("eventos", 12) if escritura else ("eventos_lectura", 60)

    # Cobertura por defecto para rutas móviles que no pertenecen a un grupo
    # específico. Auth y health conservan sus propios límites/contratos.
    if normal.startswith("/mobile/"):
        if (
            normal.startswith("/mobile/auth/")
            or normal in {"/mobile/auth", "/mobile/health", "/mobile/app-version"}
            or normal == "/mobile/soporte/admin/login"
        ):
            return None
        return ("api_general_escritura", 120) if escritura else ("api_general_lectura", 600)
    return None


async def _responder(
    send, status: int, detalle: str, headers: dict[str, str] | None = None,
) -> None:
    payload = json.dumps({"detail": detalle}, ensure_ascii=False).encode("utf-8")
    cabeceras = [(b"content-type", b"application/json; charset=utf-8"),
                 (b"content-length", str(len(payload)).encode("ascii"))]
    for clave, valor in (headers or {}).items():
        cabeceras.append((clave.lower().encode("latin-1"), valor.encode("latin-1")))
    await send({"type": "http.response.start", "status": status, "headers": cabeceras})
    await send({"type": "http.response.body", "body": payload, "more_body": False})


class MiddlewareSeguridadP1:
    """Aplica límites de request y rate limits a grupos de escritura de negocio."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return

        # Un único Content-Type evita que el proxy y la aplicación
        # interpreten tipos distintos y apliquen límites de cuerpo diferentes.
        valores_tipo = [
            valor for nombre, valor in scope.get("headers", [])
            if nombre.lower() == b"content-type"
        ]
        if len(valores_tipo) > 1:
            await _responder(send, 400, "El tipo de contenido no es válido.")
            return
        headers = {
            clave.decode("latin-1").lower(): valor.decode("latin-1")
            for clave, valor in scope.get("headers", [])
        }
        method = str(scope.get("method") or "GET").upper()
        path = str(scope.get("path") or "")
        categoria = _categoria_rate_limit(path, method)
        if categoria:
            nombre, maximo = categoria
            request = Request(scope, receive=receive)
            try:
                ip = await run_in_threadpool(obtener_ip_cliente, request)
                await run_in_threadpool(
                    exigir_limite_ip, f"api_{nombre}", ip, maximo, 60,
                )
            except HTTPException as error:
                await _responder(
                    send, error.status_code, str(error.detail), error.headers,
                )
                return

        limite = _limite_cuerpo(headers.get("content-type", ""))
        # Rechaza longitudes duplicadas o con sintaxis inválida para evitar
        # interpretaciones distintas del mismo request entre proxies y servidor.
        valores_longitud = [
            valor for nombre, valor in scope.get("headers", [])
            if nombre.lower() == b"content-length"
        ]
        if len(valores_longitud) > 1:
            await _responder(send, 400, "La longitud del cuerpo no es válida.")
            return
        if valores_longitud:
            try:
                texto_longitud = valores_longitud[0].decode("ascii")
            except UnicodeDecodeError:
                await _responder(send, 400, "La longitud del cuerpo no es válida.")
                return
            if not texto_longitud.isascii() or not texto_longitud.isdigit():
                await _responder(send, 400, "La longitud del cuerpo no es válida.")
                return
            # Evita convertir cabeceras arbitrariamente grandes: int() puede
            # lanzar ValueError por el límite de dígitos de Python (error 500).
            # Veinte dígitos cubren el rango práctico de Content-Length.
            if len(texto_longitud) > _MAX_DIGITOS_CONTENT_LENGTH:
                await _responder(send, 400, "La longitud del cuerpo no es válida.")
                return
            content_length = int(texto_longitud)
        else:
            content_length = 0
        if content_length > limite:
            await _responder(send, 413, "El cuerpo de la solicitud supera el máximo permitido.")
            return

        # No almacenamos el cuerpo completo en memoria. El parser de FastAPI
        # recibe los chunks originales y el middleware solo contabiliza bytes.
        # Así se evita duplicar hasta 16 MB por request multipart concurrente.
        bytes_recibidos = 0
        limite_excedido = False
        respuesta_iniciada = False
        respuesta_413_emitida = False

        async def recibir_limitado():
            nonlocal bytes_recibidos, limite_excedido, respuesta_413_emitida
            if limite_excedido:
                return {"type": "http.disconnect"}
            mensaje = await receive()
            if mensaje["type"] == "http.request":
                bytes_recibidos += len(mensaje.get("body", b""))
                if bytes_recibidos > limite:
                    limite_excedido = True
                    if not respuesta_iniciada:
                        await _responder(
                            send, 413,
                            "El cuerpo de la solicitud supera el máximo permitido.",
                        )
                        respuesta_413_emitida = True
                    return {"type": "http.disconnect"}
            return mensaje

        async def enviar_si_valido(mensaje):
            nonlocal respuesta_iniciada
            # El handler puede reaccionar al disconnect con un error propio.
            # Si ya se envió 413, no debe emitir un segundo response.start.
            if respuesta_413_emitida:
                return
            if mensaje["type"] == "http.response.start":
                respuesta_iniciada = True
            await send(mensaje)

        await self.app(scope, recibir_limitado, enviar_si_valido)
