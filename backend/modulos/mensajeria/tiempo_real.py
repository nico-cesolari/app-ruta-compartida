# Archivo: backend/modulos/mensajeria/tiempo_real.py
"""Hub local de sockets con publicación opcional entre procesos."""
from __future__ import annotations

import asyncio
import logging
from collections.abc import Awaitable, Callable

from fastapi import WebSocket

_LOG = logging.getLogger("ruta.chat.websocket")
PublicadorEvento = Callable[[dict], Awaitable[bool | None]]


class HubChat:
    """Entrega local y confirma entregas remotas mediante el transporte compartido."""

    def __init__(self) -> None:
        self._conexiones: dict[tuple[str, str], list[tuple[str, WebSocket]]] = {}
        self._publicador: PublicadorEvento | None = None
        self._tareas_publicacion: set[asyncio.Task] = set()

    def configurar_publicador(self, publicador: PublicadorEvento | None) -> None:
        self._publicador = publicador

    def registrar(
        self, tipo: str, conversacion_id: str, usuario_id: str, websocket: WebSocket,
    ) -> None:
        clave = (tipo, conversacion_id)
        conexiones = self._conexiones.setdefault(clave, [])
        if not any(ws is websocket for _, ws in conexiones):
            conexiones.append((usuario_id, websocket))

    def quitar(self, tipo: str, conversacion_id: str, websocket: WebSocket) -> None:
        clave = (tipo, conversacion_id)
        conexiones = self._conexiones.get(clave, [])
        restantes = [(uid, ws) for uid, ws in conexiones if ws is not websocket]
        if restantes:
            self._conexiones[clave] = restantes
        else:
            self._conexiones.pop(clave, None)

    async def enviar_a_usuario(
        self, tipo: str, conversacion_id: str, usuario_id: str, evento: dict,
    ) -> bool:
        enviado_local = await self.enviar_local_a_usuario(
            tipo, conversacion_id, usuario_id, evento,
        )
        mensaje = {
            "modo": "usuario", "tipo": tipo,
            "conversacion_id": conversacion_id,
            "usuario_id": usuario_id, "evento": evento,
        }
        if enviado_local:
            # Notifica también sesiones del mismo usuario conectadas en otros workers
            # sin agregar la latencia de una confirmación remota al envío local.
            if self._publicador is not None:
                tarea = asyncio.create_task(self._publicar(mensaje))
                self._tareas_publicacion.add(tarea)
                tarea.add_done_callback(self._tareas_publicacion.discard)
            return True
        return await self._publicar(mensaje)

    async def difundir(
        self, tipo: str, conversacion_id: str, evento: dict,
        excluir_usuario_id: str | None = None,
    ) -> None:
        await self.difundir_local(tipo, conversacion_id, evento, excluir_usuario_id)
        await self._publicar({
            "modo": "difusion", "tipo": tipo,
            "conversacion_id": conversacion_id,
            "excluir_usuario_id": excluir_usuario_id, "evento": evento,
        })

    async def enviar_local_a_usuario(
        self, tipo: str, conversacion_id: str, usuario_id: str, evento: dict,
    ) -> bool:
        conexiones = list(self._conexiones.get((tipo, conversacion_id), []))
        enviado = False
        for uid, websocket in conexiones:
            if uid != usuario_id:
                continue
            try:
                await websocket.send_json(evento)
                enviado = True
            except Exception:
                self.quitar(tipo, conversacion_id, websocket)
        return enviado

    async def difundir_local(
        self, tipo: str, conversacion_id: str, evento: dict,
        excluir_usuario_id: str | None = None,
    ) -> None:
        conexiones = list(self._conexiones.get((tipo, conversacion_id), []))
        for uid, websocket in conexiones:
            if excluir_usuario_id is not None and uid == excluir_usuario_id:
                continue
            try:
                await websocket.send_json(evento)
            except Exception:
                self.quitar(tipo, conversacion_id, websocket)

    async def entregar_evento_remoto(self, mensaje: dict) -> bool:
        """Entrega un evento remoto y devuelve si el socket receptor lo aceptó."""
        modo = mensaje.get("modo")
        tipo = mensaje.get("tipo")
        conversacion_id = mensaje.get("conversacion_id")
        evento = mensaje.get("evento")
        if (
            modo not in {"usuario", "difusion"}
            or tipo not in {"viaje", "amigo"}
            or not isinstance(conversacion_id, str)
            or not conversacion_id
            or not isinstance(evento, dict)
        ):
            return False

        if modo == "usuario":
            usuario_id = mensaje.get("usuario_id")
            if not isinstance(usuario_id, str) or not usuario_id:
                return False
            return await self.enviar_local_a_usuario(
                tipo, conversacion_id, usuario_id, evento,
            )

        excluir = mensaje.get("excluir_usuario_id")
        await self.difundir_local(
            tipo, conversacion_id, evento,
            excluir if isinstance(excluir, str) else None,
        )
        return True

    async def _publicar(self, mensaje: dict) -> bool:
        if self._publicador is None:
            return False
        try:
            return bool(await self._publicador(mensaje))
        except Exception:
            _LOG.warning(
                "No se pudo publicar un evento de chat entre instancias.",
                exc_info=True,
            )
            return False


hub_chat = HubChat()
