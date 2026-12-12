# Archivo: backend/modulos/observabilidad/middleware_seguridad.py
"""Cabeceras defensivas para las respuestas HTTP de Ruta Compartida."""
from __future__ import annotations

from collections.abc import Callable


def validar_hosts_permitidos(
    valor: str | None,
    entorno: str | None = None,
) -> list[str]:
    """Exige hosts explícitos en producción y rechaza comodines globales."""
    hosts = list(dict.fromkeys(
        host.strip().lower()
        for host in (valor or "").split(",")
        if host.strip()
    ))
    entorno_actual = (entorno or "production").strip().lower()

    if any(host == "*" or "*" in host for host in hosts):
        raise RuntimeError(
            "ALLOWED_HOSTS debe contener nombres de host o IP explícitos; no se permiten comodines."
        )
    if entorno_actual in {"production", "prod"} and not hosts:
        raise RuntimeError(
            "ALLOWED_HOSTS es obligatorio en producción. "
            "Configurá los dominios o IP exactos que recibe la API."
        )
    if any("://" in host or "/" in host or "?" in host or "#" in host for host in hosts):
        raise RuntimeError(
            "ALLOWED_HOSTS recibe solo hosts, sin esquema, ruta, query ni fragmento."
        )
    return hosts


class MiddlewareCabecerasSeguridad:
    """Agrega cabeceras defensivas sin inspeccionar ni modificar cuerpos."""

    def __init__(self, app: Callable):
        self.app = app

    async def __call__(self, scope, receive, send) -> None:
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return

        ruta = str(scope.get("path") or "")
        cabeceras_seguras = [
            (b"x-content-type-options", b"nosniff"),
            (b"x-frame-options", b"DENY"),
            (b"referrer-policy", b"no-referrer"),
            (b"permissions-policy", b"camera=(), microphone=(), geolocation=()"),
            (b"cross-origin-resource-policy", b"same-origin"),
            (b"cross-origin-opener-policy", b"same-origin"),
        ]
        if (
            ruta.startswith(("/mobile/", "/auth/", "/me"))
            or ruta in {"/health", "/health/live", "/health/ready"}
        ):
            cabeceras_seguras.append((b"cache-control", b"no-store"))

        if scope.get("scheme") == "https":
            cabeceras_seguras.append(
                (b"strict-transport-security", b"max-age=31536000; includeSubDomains")
            )

        async def enviar_con_cabeceras(mensaje):
            if mensaje.get("type") == "http.response.start":
                existentes = {
                    nombre.lower()
                    for nombre, _ in mensaje.get("headers", [])
                }
                nuevas = [
                    (nombre, valor)
                    for nombre, valor in cabeceras_seguras
                    if nombre not in existentes
                ]
                mensaje = {
                    **mensaje,
                    "headers": list(mensaje.get("headers", [])) + nuevas,
                }
            await send(mensaje)

        await self.app(scope, receive, enviar_con_cabeceras)
