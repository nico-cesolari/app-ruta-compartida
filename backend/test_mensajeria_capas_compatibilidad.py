# Archivo: backend/test_mensajeria_capas_compatibilidad.py
"""Verifica las fachadas históricas de rutas y casos de uso de Mensajería."""

from importlib import import_module

from modulos.mensajeria.casos_uso import (
    adjuntos,
    conversaciones,
    mensajes,
    ubicaciones,
    websocket,
)
from modulos.mensajeria.rutas import (
    adjuntos as rutas_adjuntos,
    amigos,
    router,
    ubicaciones as rutas_ubicaciones,
    viajes,
    websocket as rutas_websocket,
)


def test_servicios_historicos_delegan_en_casos_de_uso_canonicos() -> None:
    assert import_module("modulos.mensajeria.adjuntos") is adjuntos
    assert import_module("modulos.mensajeria.servicio_conversaciones") is conversaciones
    assert import_module("modulos.mensajeria.servicio_mensajes") is mensajes
    assert import_module("modulos.mensajeria.servicio_ubicaciones") is ubicaciones
    assert import_module("modulos.mensajeria.servicio_websocket") is websocket


def test_routers_historicos_delegan_en_rutas_canonicas() -> None:
    assert import_module("modulos.mensajeria.router") is router
    assert import_module("modulos.mensajeria.router_adjuntos") is rutas_adjuntos
    assert import_module("modulos.mensajeria.router_amigos") is amigos
    assert import_module("modulos.mensajeria.router_ubicaciones") is rutas_ubicaciones
    assert import_module("modulos.mensajeria.router_viajes") is viajes
    assert import_module("modulos.mensajeria.router_websocket") is rutas_websocket


def test_composition_historico_delega_en_composition_canonica() -> None:
    from modulos.mensajeria.rutas import composicion

    assert import_module("modulos.mensajeria.composicion") is composicion

def test_websocket_reutiliza_validacion_de_sesion_de_identidad(monkeypatch) -> None:
    from modulos.mensajeria.casos_uso import websocket

    def token_revocado(_token):
        return None, "Tu sesión fue cerrada. Iniciá sesión de nuevo."

    monkeypatch.setattr(websocket, "autenticar_usuario_por_token", token_revocado)
    usuario, motivo = websocket._resolver_usuario("access-revocado")

    assert usuario is None
    assert "sesión fue cerrada" in motivo


def test_gestor_websocket_inyecta_politicas_sociales():
    from modulos.mensajeria.casos_uso.websocket import GestorWebSocketChat, _motivo_acceso

    gestor = GestorWebSocketChat(
        consultar_bloqueo=lambda con, usuario, otro: True,
        consultar_amistad=lambda con, usuario, otro: True,
    )
    resultado = ("chat-1", ("usuario-1", "usuario-2"))

    motivo = _motivo_acceso(
        object(), "viaje", resultado, "usuario-1",
        gestor._consultar_bloqueo, gestor._consultar_amistad,
    )

    assert motivo == (4403, "La conversación está bloqueada")

def test_gestor_websocket_limpia_hub_al_desconectarse_el_cliente():
    import asyncio
    from contextlib import contextmanager

    from starlette.websockets import WebSocketDisconnect
    from modulos.mensajeria.casos_uso.websocket import GestorWebSocketChat

    acciones = []

    class WebSocketFalso:
        def __init__(self):
            self.recibidos = 0

        async def accept(self):
            acciones.append("accept")

        async def receive_json(self):
            self.recibidos += 1
            if self.recibidos == 1:
                return {"token": "token-valido"}
            raise WebSocketDisconnect()

        async def send_json(self, datos):
            acciones.append(("send", datos["type"]))

        async def close(self, code, reason):
            acciones.append(("close", code))

    class HubFalso:
        def registrar(self, tipo, conversacion, usuario, websocket):
            acciones.append(("registrar", usuario))

        def quitar(self, tipo, conversacion, websocket):
            acciones.append("quitar")

    @contextmanager
    def abrir():
        yield object()

    gestor = GestorWebSocketChat(
        abrir_conexion=abrir,
        buscar_chat=lambda con, tipo, conversacion: (
            conversacion, ("usuario-1", "usuario-2")
        ),
        resolver_usuario=lambda token: (
            {"google_id": "usuario-1", "nombre": "Ana"}, None,
        ),
        consultar_bloqueo=lambda con, usuario, otro: False,
        consultar_amistad=lambda con, usuario, otro: True,
        hub=HubFalso(),
    )

    try:
        asyncio.run(gestor.manejar(WebSocketFalso(), "viaje", "chat-1"))
    except WebSocketDisconnect:
        pass

    assert acciones == [
        "accept", ("registrar", "usuario-1"), ("send", "auth"), "quitar",
    ]

def test_gestores_comparten_error_sin_dependencia_entre_casos_de_uso():
    from modulos.mensajeria.adaptadores_http import ErrorMensaje as ErrorHTTP
    from modulos.mensajeria.errores import ErrorMensaje

    assert mensajes.ErrorMensaje is ErrorMensaje
    assert conversaciones.ErrorMensaje is ErrorMensaje
    assert ErrorHTTP is ErrorMensaje
    assert ErrorMensaje.__module__ == "modulos.mensajeria.errores"
