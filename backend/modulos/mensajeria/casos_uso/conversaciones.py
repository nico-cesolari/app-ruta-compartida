# Archivo: backend/modulos/mensajeria/casos_uso/conversaciones.py
"""Casos de uso de bandejas y lectura paginada de conversaciones."""
from __future__ import annotations

import asyncio
import uuid
from collections import defaultdict
from typing import Any

from compartido.persistencia import conexion
import chat_media as media
from modulos.mensajeria.persistencia import conversaciones as repositorio
from modulos.mensajeria.persistencia import mensajes as repositorio_mensajes
from modulos.mensajeria.errores import ErrorMensaje
from modulos.mensajeria.tiempo_real import hub_chat
from modulos.mensajeria.participantes import obtener_ids_participantes
from modulos.mensajeria.persistencia.tablas_chat import TABLAS_CHAT
from modulos.social.api import bloqueo_activo, son_amigos
from modulos.viajes.api import ahora_iso


def asegurar_conversacion_viaje(
    con, viaje, pasajero_id: str, creada: str,
) -> str:
    """Asegura el chat de un viaje sin exponer su SQL a otros dominios."""
    existente = repositorio.obtener_conversacion_viaje(
        con, viaje["id"], pasajero_id,
    )
    if existente:
        return existente["id"]
    conversacion_id = uuid.uuid4().hex
    repositorio.insertar_conversacion_viaje(
        con, conversacion_id, viaje, pasajero_id, creada,
    )
    return conversacion_id


class GestorConversaciones:
    """Coordina bandejas, lecturas paginadas y eventos de lectura."""

    def __init__(
        self, abrir_conexion=None, repositorio_conversaciones=None,
        bloqueo_activo_fn=None, son_amigos_fn=None, hub=None,
        medios=None, reloj=None, ejecutar_en_hilo=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_conversaciones or repositorio
        self._bloqueo_activo = bloqueo_activo_fn or bloqueo_activo
        self._son_amigos = son_amigos_fn or son_amigos
        self._hub = hub or hub_chat
        self._medios = medios or media
        self._reloj = reloj or ahora_iso
        self._ejecutar_en_hilo = ejecutar_en_hilo or asyncio.to_thread
        self._dependencias_lectura = (
            self._abrir_conexion, self._repositorio,
            self._bloqueo_activo, self._son_amigos,
        )

    def listar_conversaciones(self, tipo: str, usuario: dict[str, Any]):
        with self._abrir_conexion() as con:
            filas = self._repositorio.listar_conversaciones(con, tipo, usuario["google_id"])
        return {"conversaciones": [
            _presentar_conversacion(fila, self._medios) for fila in filas
        ]}

    async def listar_mensajes(
        self, tipo: str, conversacion_id: str, before: str | None,
        limit: int, usuario: dict[str, Any], around: str | None = None,
    ) -> dict[str, Any]:
        try:
            filas = await self._ejecutar_en_hilo(
                _listar_mensajes_db,
                tipo, conversacion_id, before, limit + 1, usuario["google_id"],
                self._dependencias_lectura, around,
            )
        except ValueError as error:
            raise ErrorMensaje(422, "El cursor de paginación no es válido.") from error
        return await self._ejecutar_en_hilo(
            _presentar_pagina_mensajes,
            filas, limit, self._medios, tipo, conversacion_id,
        )

    async def marcar_mensajes_como_leidos(
        self, tipo: str, conversacion_id: str, usuario: dict[str, Any],
    ) -> dict[str, Any]:
        """Registra la lectura solo cuando el cliente confirma que mostró el chat."""
        leido_en = self._reloj()
        no_leidos = await self._ejecutar_en_hilo(
            _marcar_mensajes_leidos_db,
            tipo, conversacion_id, usuario["google_id"], leido_en,
            self._dependencias_lectura,
        )
        await _notificar_lecturas(tipo, conversacion_id, no_leidos, leido_en, self._hub)
        return {"ok": True, "mensaje_ids": [fila["id"] for fila in no_leidos]}

    def eliminar_conversacion(
        self, tipo: str, conversacion_id: str, usuario: dict[str, Any],
    ) -> dict[str, bool]:
        """Oculta un chat solo para el usuario actual, sin borrar el historial compartido."""
        _eliminar_conversacion_db(
            tipo, conversacion_id, usuario["google_id"], self._reloj(),
            self._abrir_conexion, self._repositorio,
        )
        return {"ok": True}

    def eliminar_mensaje(
        self, tipo: str, conversacion_id: str, mensaje_id: str,
        usuario: dict[str, Any],
    ) -> dict[str, bool]:
        """Oculta un mensaje para el usuario actual sin afectar al otro participante."""
        _eliminar_mensaje_db(
            tipo, conversacion_id, mensaje_id, usuario["google_id"], self._reloj(),
            self._abrir_conexion, self._repositorio,
        )
        return {"ok": True}

    def validar_amistad_para_reporte(self, conversacion_id: str, usuario: dict[str, Any]) -> None:
        _validar_amistad_para_reporte(
            conversacion_id, usuario, self._abrir_conexion,
            self._repositorio, self._son_amigos,
        )


def listar_conversaciones(tipo: str, usuario: dict[str, Any]) -> dict[str, list[dict[str, Any]]]:
    """Fachada compatible del caso de uso de listado."""
    return GestorConversaciones().listar_conversaciones(tipo, usuario)


def _presentar_conversacion(fila, medios=None) -> dict[str, Any]:
    presentador = media if medios is None else medios
    conversacion = dict(fila)
    conversacion["ultimo_mensaje"] = presentador.resumir_contenido_adjunto(
        conversacion["ultimo_mensaje"]
    )
    return conversacion


async def listar_mensajes(
    tipo: str, conversacion_id: str, before: str | None,
    limit: int, usuario: dict[str, Any], around: str | None = None,
) -> dict[str, Any]:
    """Fachada compatible del caso de uso de lectura paginada."""
    return await GestorConversaciones().listar_mensajes(
        tipo, conversacion_id, before, limit, usuario, around,
    )


async def marcar_mensajes_como_leidos(
    tipo: str, conversacion_id: str, usuario: dict[str, Any],
) -> dict[str, Any]:
    """Fachada compatible de confirmación explícita de lectura."""
    return await GestorConversaciones().marcar_mensajes_como_leidos(
        tipo, conversacion_id, usuario,
    )


def _listar_mensajes_db(
    tipo, conversacion_id, before, limit, uid, dependencias=None, around=None,
):
    """Consulta el historial sin modificar estados ni recibos de lectura."""
    valores = dependencias or (conexion, repositorio, bloqueo_activo, son_amigos)
    abrir, destino, validar_bloqueo = valores[:3]
    validar_amistad = valores[3] if len(valores) > 3 else son_amigos
    with abrir() as con:
        _validar_acceso_lectura(
            con, tipo, conversacion_id, uid, destino, validar_bloqueo, validar_amistad,
        )
        hay_mas_contextual = None
        if around:
            filas_contexto, hay_mas_contextual = (
                repositorio_mensajes.listar_mensajes_alrededor(
                    con, tipo, conversacion_id, around, uid, max(1, limit - 1),
                )
            )
        else:
            filas_contexto = []
        filas = filas_contexto or destino.listar_pagina_mensajes(
            con, tipo, conversacion_id, before, limit, uid,
        )
        reacciones = repositorio_mensajes.listar_reacciones_pagina(
            con, tipo, [fila["id"] for fila in filas], uid,
        )
        presentados = [
            {**dict(fila), "reacciones": reacciones.get(fila["id"], [])}
            for fila in filas
        ]
        if hay_mas_contextual is not None and filas_contexto:
            return presentados, hay_mas_contextual
        return presentados


def _marcar_mensajes_leidos_db(
    tipo, conversacion_id, uid, leido_en, dependencias=None,
):
    """Registra lectura mediante una operación explícita y autorizada."""
    valores = dependencias or (conexion, repositorio, bloqueo_activo, son_amigos)
    abrir, destino, validar_bloqueo = valores[:3]
    validar_amistad = valores[3] if len(valores) > 3 else son_amigos
    with abrir() as con:
        _validar_acceso_lectura(
            con, tipo, conversacion_id, uid, destino, validar_bloqueo, validar_amistad,
        )
        no_leidos = destino.listar_no_leidos(con, tipo, conversacion_id, uid)
        if no_leidos:
            destino.marcar_mensajes_leidos(con, tipo, conversacion_id, uid, leido_en)
        destino.marcar_notificaciones_leidas(con, tipo, conversacion_id, uid)
    return no_leidos


def _validar_acceso_lectura(
    con, tipo: str, conversacion_id: str, usuario_id: str,
    repositorio_conversaciones=None, bloqueo_activo_fn=None, son_amigos_fn=None,
) -> None:
    destino = repositorio if repositorio_conversaciones is None else repositorio_conversaciones
    validar_bloqueo = bloqueo_activo if bloqueo_activo_fn is None else bloqueo_activo_fn
    validar_amistad = son_amigos if son_amigos_fn is None else son_amigos_fn
    chat = destino.obtener_conversacion(con, tipo, conversacion_id)
    if not chat:
        raise ErrorMensaje(404, "Conversación no encontrada.")
    participantes = obtener_ids_participantes(chat, tipo)
    # RN-040: Solo los participantes de una conversación pueden leer sus mensajes.
    if usuario_id not in participantes:
        raise ErrorMensaje(403, "No tenés acceso a esta conversación.")
    otro = participantes[1] if participantes[0] == usuario_id else participantes[0]
    # RN-041: REST y WebSocket aplican el mismo bloqueo para cualquier tipo de chat.
    if validar_bloqueo(con, usuario_id, otro):
        raise ErrorMensaje(403, "La conversación está bloqueada.")
    if tipo == "amigo" and not validar_amistad(con, usuario_id, otro):
        raise ErrorMensaje(403, "Solo podés leer mensajes de una amistad activa.")


def _agrupar_no_leidos(filas) -> dict[str, list[str]]:
    agrupados: dict[str, list[str]] = defaultdict(list)
    for fila in filas:
        agrupados[fila["autor_id"]].append(fila["id"])
    return dict(agrupados)


async def _notificar_lecturas(
    tipo: str, conversacion_id: str, filas, leido_en: str, hub=None
) -> None:
    destino = hub_chat if hub is None else hub
    for autor_id, ids in _agrupar_no_leidos(filas).items():
        await destino.enviar_a_usuario(
            tipo, conversacion_id, autor_id,
            {"type": "messages_read", "message_ids": ids, "leido_en": leido_en},
        )


def _presentar_pagina_mensajes(
    filas, limit: int, medios=None, tipo_chat: str | None = None,
    conversacion_id: str | None = None,
) -> dict[str, Any]:
    presentador = media if medios is None else medios
    hay_mas_contextual = None
    if (
        isinstance(filas, tuple) and len(filas) == 2
        and isinstance(filas[1], bool)
    ):
        filas, hay_mas_contextual = filas
    # Se consulta un registro adicional para saber con certeza si hay otra
    # página. Así evitamos mostrar un indicador de "más mensajes" cuando la
    # página contiene exactamente el límite, pero ya no quedan resultados.
    hay_mas = (
        hay_mas_contextual if hay_mas_contextual is not None
        else len(filas) > limit
    )
    pagina = filas[:limit]

    def presentar(fila):
        mensaje = dict(fila)
        if tipo_chat is not None and conversacion_id is not None:
            mensaje["_chat_tipo"] = tipo_chat
            mensaje["_chat_conversacion_id"] = conversacion_id
        resultado = presentador.presentar_mensaje_adjunto(mensaje)
        if isinstance(resultado, dict):
            resultado.pop("_chat_tipo", None)
            resultado.pop("_chat_conversacion_id", None)
        return resultado

    return {
        "mensajes": [presentar(fila) for fila in pagina],
        "hay_mas_anteriores": hay_mas,
        "cursor_anterior": (
            repositorio.codificar_cursor_mensajes(
                pagina[0]["creado"], pagina[0]["id"]
            ) if pagina else None
        ),
    }



def validar_amistad_para_reporte(
    conversacion_id: str, usuario: dict[str, Any]
) -> None:
    """Fachada compatible para validar reportes de chats entre amistades."""
    GestorConversaciones().validar_amistad_para_reporte(conversacion_id, usuario)


def _validar_amistad_para_reporte(
    conversacion_id: str, usuario: dict[str, Any],
    abrir_conexion=None, repositorio_conversaciones=None, son_amigos_fn=None,
) -> None:
    abrir = conexion if abrir_conexion is None else abrir_conexion
    destino = repositorio if repositorio_conversaciones is None else repositorio_conversaciones
    validar_amistad = son_amigos if son_amigos_fn is None else son_amigos_fn
    with abrir() as con:
        chat = destino.obtener_conversacion(con, "amigo", conversacion_id)
        if chat:
            participantes = obtener_ids_participantes(chat, "amigo")
            otro = participantes[1] if participantes[0] == usuario["google_id"] else participantes[0]
            # RN-041: Solo se puede reportar contenido de una conversación de amistad activa.
            if not validar_amistad(con, usuario["google_id"], otro):
                raise ErrorMensaje(
                    403, "Solo podés reportar contenido de un chat de amistad activa."
                )


def _eliminar_conversacion_db(
    tipo: str, conversacion_id: str, usuario_id: str, oculto_en: str,
    abrir_conexion=None, repositorio_conversaciones=None,
) -> None:
    abrir = conexion if abrir_conexion is None else abrir_conexion
    destino = repositorio if repositorio_conversaciones is None else repositorio_conversaciones
    if tipo not in TABLAS_CHAT:
        raise ErrorMensaje(422, "Tipo de conversación no válido.")
    with abrir() as con:
        chat = destino.obtener_conversacion(con, tipo, conversacion_id)
        if not chat:
            raise ErrorMensaje(404, "Conversación no encontrada.")
        participantes = obtener_ids_participantes(chat, tipo)
        if usuario_id not in participantes:
            raise ErrorMensaje(403, "No tenés acceso a esta conversación.")
        destino.ocultar_conversacion(con, tipo, conversacion_id, usuario_id, oculto_en)


def _eliminar_mensaje_db(
    tipo: str, conversacion_id: str, mensaje_id: str, usuario_id: str, oculto_en: str,
    abrir_conexion=None, repositorio_conversaciones=None,
) -> None:
    abrir = conexion if abrir_conexion is None else abrir_conexion
    destino = repositorio if repositorio_conversaciones is None else repositorio_conversaciones
    if tipo not in TABLAS_CHAT:
        raise ErrorMensaje(422, "Tipo de conversación no válido.")
    tabla_mensajes = TABLAS_CHAT[tipo][1]
    with abrir() as con:
        chat = destino.obtener_conversacion(con, tipo, conversacion_id)
        if not chat:
            raise ErrorMensaje(404, "Conversación no encontrada.")
        participantes = obtener_ids_participantes(chat, tipo)
        if usuario_id not in participantes:
            raise ErrorMensaje(403, "No tenés acceso a esta conversación.")
        mensaje = con.execute(
            f"SELECT id FROM {tabla_mensajes} WHERE id = ? AND conversacion_id = ?",
            (mensaje_id, conversacion_id),
        ).fetchone()
        if not mensaje:
            raise ErrorMensaje(404, "Mensaje no encontrado en esta conversación.")
        destino.ocultar_mensaje(
            con, tipo, conversacion_id, mensaje_id, usuario_id, oculto_en,
        )
