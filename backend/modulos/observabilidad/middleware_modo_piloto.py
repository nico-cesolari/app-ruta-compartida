# Archivo: backend/modulos/observabilidad/middleware_modo_piloto.py
"""Bloqueo transversal de operaciones reales durante el piloto."""
from __future__ import annotations

import json
from collections.abc import Callable

from compartido.modo_piloto import modo_piloto_activo


_MENSAJE_PILOTO = (
    "Ruta Compartida está en período de prueba. Podés gestionar tu cuenta, "
    "roles y vehículos, y conocer perfiles de conductores de muestra. "
    "Durante el piloto no se crean ni se guardan recorridos, viajes, reservas, "
    "mensajes, pagos ni actividad real."
)


def _mutacion_identidad_permitida(ruta: str, metodo: str) -> bool:
    """Lista positiva de cambios personales que sí se persisten en el piloto."""
    rutas_exactas = {
        ("POST", "/mobile/auth/google"),
        ("POST", "/mobile/auth/apple"),
        ("POST", "/mobile/auth/register"),
        ("POST", "/mobile/auth/register/confirmar"),
        ("POST", "/mobile/auth/register/reenviar"),
        ("POST", "/mobile/auth/password/recovery"),
        ("POST", "/mobile/auth/password/reset"),
        ("POST", "/mobile/auth/login"),
        ("POST", "/mobile/auth/logout"),
        ("POST", "/mobile/auth/refresh"),
        ("POST", "/mobile/auth/refresh/revoke"),
        ("PUT", "/mobile/me"),
        ("DELETE", "/mobile/me"),
        ("POST", "/mobile/me/licencia-conducir"),
        ("PUT", "/mobile/me/perfil-conductor"),
        ("POST", "/mobile/me/push-token"),
        ("POST", "/mobile/me/push-token/baja"),
        ("PUT", "/mobile/roles"),
        ("PUT", "/mobile/me/preferencias"),
        ("PATCH", "/mobile/me/preferencias"),
        ("PUT", "/mobile/preferencias"),
        ("PATCH", "/mobile/preferencias"),
    }
    if (metodo, ruta) in rutas_exactas:
        return True

    if ruta == "/mobile/me/vehiculos" and metodo == "POST":
        return True

    if ruta.startswith("/mobile/me/vehiculos/"):
        partes = ruta.strip("/").split("/")
        if len(partes) == 4 and metodo in {"PUT", "DELETE"}:
            return True
        if (
            len(partes) == 5
            and partes[-1] in {"principal", "reactivar"}
            and metodo == "POST"
        ):
            return True

    return False


async def _enviar_bloqueo(send) -> None:
    payload = json.dumps({"detail": _MENSAJE_PILOTO}, ensure_ascii=False).encode("utf-8")
    await send({
        "type": "http.response.start",
        "status": 423,
        "headers": [
            (b"content-type", b"application/json; charset=utf-8"),
            (b"content-length", str(len(payload)).encode("ascii")),
            (b"cache-control", b"no-store"),
            (b"x-ruta-compartida-modo", b"piloto"),
        ],
    })
    await send({"type": "http.response.body", "body": payload, "more_body": False})


class MiddlewareModoPiloto:
    """Evita que clientes antiguos o llamadas directas creen datos operativos."""

    def __init__(self, app: Callable):
        self.app = app

    async def __call__(self, scope, receive, send) -> None:
        if not modo_piloto_activo():
            await self.app(scope, receive, send)
            return

        tipo = scope.get("type")
        ruta = str(scope.get("path") or "")
        metodo = str(scope.get("method") or "").upper()

        if tipo == "websocket":
            if ruta.startswith("/mobile/"):
                await send({
                    "type": "websocket.close",
                    "code": 4403,
                    "reason": _MENSAJE_PILOTO,
                })
                return
            await self.app(scope, receive, send)
            return

        if tipo != "http":
            await self.app(scope, receive, send)
            return

        es_ruta_admin = (
            ruta.startswith("/mobile/soporte/admin/")
            or ruta.startswith("/mobile/soporte/tickets/admin")
            or ruta.startswith("/tickets/admin")
        )
        if metodo in {"GET", "HEAD"}:
            if es_ruta_admin or (metodo == "GET" and ruta == "/mobile/me/actividades"):
                # El historial existente es de solo lectura; el piloto sigue bloqueando
                # su creación y su borrado mediante los métodos de escritura.
                await self.app(scope, receive, send)
                return
            rutas_de_datos_reales = (
                "/viajes", "/eventos",
                "/solicitudes-viaje", "/solicitudes", "/reservas",
                "/chat", "/mensajes", "/conversaciones", "/adjuntos",
                "/notificaciones", "/me/actividades", "/historial",
                "/paquetes", "/pagos", "/checkout", "/seguimiento",
                "/ubicacion", "/mis-viajes-conductor",
                "/soporte/mis-tickets", "/soporte/tickets",
            )
            if any(fragmento in ruta for fragmento in rutas_de_datos_reales):
                await _enviar_bloqueo(send)
                return
            await self.app(scope, receive, send)
            return

        if metodo not in {"POST", "PUT", "PATCH", "DELETE"}:
            await self.app(scope, receive, send)
            return

        # El equipo interno conserva sus herramientas de operación y moderación.
        if es_ruta_admin:
            await self.app(scope, receive, send)
            return

        # Los cobros externos y los tickets reales también quedan suspendidos.
        es_webhook_pago = ruta == "/webhooks/mercadopago"
        es_ticket_usuario = ruta == "/tickets" or (
            ruta.startswith("/tickets/") and not ruta.startswith("/tickets/admin/")
        )
        if es_webhook_pago or es_ticket_usuario:
            await _enviar_bloqueo(send)
            return

        if ruta.startswith("/mobile/"):
            if _mutacion_identidad_permitida(ruta, metodo):
                await self.app(scope, receive, send)
                return
            await _enviar_bloqueo(send)
            return

        await self.app(scope, receive, send)
