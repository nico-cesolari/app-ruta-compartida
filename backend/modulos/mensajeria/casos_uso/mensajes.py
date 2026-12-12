# Archivo: backend/modulos/mensajeria/casos_uso/mensajes.py
"""Caso de uso común para enviar mensajes en viajes y amistades."""
from __future__ import annotations

import asyncio
import uuid
from typing import Any

from compartido.persistencia import conexion, bloquear_recurso
from modulos.mensajeria.persistencia import mensajes as repositorio
from modulos.mensajeria.persistencia import conversaciones as repositorio_conversaciones
from modulos.mensajeria.errores import ErrorMensaje
from modulos.mensajeria.tiempo_real import hub_chat
from modulos.notificaciones.api import notificar
from modulos.social.api import bloqueo_activo, son_amigos
from modulos.viajes.api import ahora_iso
from modulos.mensajeria.modelos import EditarMensajeBody, MensajeBody, ReaccionMensajeBody
from modulos.mensajeria.formato_adjuntos import (
    PREFIJO_CONTENIDO, PREFIJO_UBICACION, PREFIJO_UBICACION_VIVA,
)
from modulos.mensajeria.participantes import obtener_ids_participantes



class GestorMensajes:
    """Coordina el envío, la entrega y la consulta de mensajes."""

    def __init__(
        self, abrir_conexion=None, bloquear=None, repositorio_mensajes=None,
        notificar_usuario=None, bloqueo_activo_fn=None, son_amigos_fn=None,
        hub=None, reloj=None, crear_id=None, ejecutar_en_hilo=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._bloquear = bloquear or bloquear_recurso
        self._repositorio = repositorio_mensajes or repositorio
        self._notificar = notificar_usuario or notificar
        self._bloqueo_activo = bloqueo_activo_fn or bloqueo_activo
        self._son_amigos = son_amigos_fn or son_amigos
        self._hub = hub or hub_chat
        self._reloj = reloj or ahora_iso
        self._crear_id = crear_id or (lambda: uuid.uuid4().hex)
        self._ejecutar_en_hilo = ejecutar_en_hilo or asyncio.to_thread
        self._dependencias_persistencia = (
            self._abrir_conexion, self._bloquear, self._repositorio,
            self._bloqueo_activo, self._son_amigos, self._notificar,
        )

    # CU-009: Coordina el envío de un mensaje a una conversación autorizada y su entrega en tiempo real.
    async def enviar(
        self, tipo: str, conversacion_id: str, body: MensajeBody, usuario: dict[str, Any]
    ) -> dict[str, Any]:
        datos = _preparar_mensaje(conversacion_id, body, usuario["google_id"], self._crear_id, self._reloj)
        fila, otro = await self._ejecutar_en_hilo(
            _guardar_mensaje, tipo, datos, usuario, self._dependencias_persistencia
        )
        if otro is None:
            return fila
        return await _confirmar_entrega(
            tipo, conversacion_id, datos["id"], otro, usuario["google_id"], fila,
            self._hub, self._ejecutar_en_hilo, self._abrir_conexion, self._repositorio,
        )

    async def editar(
        self, tipo: str, conversacion_id: str, mensaje_id: str,
        body: EditarMensajeBody, usuario: dict[str, Any],
    ) -> dict[str, Any]:
        contenido = body.contenido.strip()
        if not contenido:
            raise ErrorMensaje(422, "El mensaje no puede quedar vacío.")
        if contenido.startswith((PREFIJO_CONTENIDO, PREFIJO_UBICACION, PREFIJO_UBICACION_VIVA)):
            raise ErrorMensaje(422, "Solo se pueden editar mensajes de texto.")
        editado_en = self._reloj()
        fila = await self._ejecutar_en_hilo(
            _editar_mensaje_db, tipo, conversacion_id, mensaje_id,
            usuario["google_id"], contenido, editado_en,
            self._abrir_conexion, self._bloquear, self._repositorio,
            self._bloqueo_activo, self._son_amigos,
        )
        await self._hub.difundir(tipo, conversacion_id, {
            "type": "message_edited",
            "message_id": mensaje_id,
            "contenido": fila["contenido"],
            "editado_en": fila["editado_en"],
        })
        return dict(fila)

    async def reaccionar(
        self, tipo: str, conversacion_id: str, mensaje_id: str,
        body: ReaccionMensajeBody, usuario: dict[str, Any],
    ) -> dict[str, Any]:
        resultado = await self._ejecutar_en_hilo(
            _actualizar_reaccion_db, tipo, conversacion_id, mensaje_id,
            usuario["google_id"], body.emoji, self._reloj(),
            self._abrir_conexion, self._bloquear, self._repositorio,
            self._bloqueo_activo, self._son_amigos,
        )
        await self._hub.difundir(tipo, conversacion_id, {
            "type": "message_reactions_updated",
            "message_id": mensaje_id,
        })
        return {"mensaje_id": mensaje_id, "reacciones": resultado}

    def obtener_conversacion(
        self, tipo: str, mensaje_id: str, usuario: dict[str, Any]
    ) -> dict[str, str]:
        with self._abrir_conexion() as con:
            fila = self._repositorio.obtener_conversacion_de_mensaje(con, tipo, mensaje_id)
        if not fila:
            raise ErrorMensaje(404, "Mensaje no encontrado.")
        participantes = obtener_ids_participantes(fila, tipo)
        # RN-040: Solo los participantes de la conversación pueden consultar su identificador.
        if usuario["google_id"] not in participantes:
            raise ErrorMensaje(403, "No tenés acceso a esta conversación.")
        return {"conversacion_id": fila["id"]}


async def enviar_mensaje(
    tipo: str, conversacion_id: str, body: MensajeBody, usuario: dict[str, Any]
) -> dict[str, Any]:
    return await GestorMensajes().enviar(tipo, conversacion_id, body, usuario)


def _preparar_mensaje(
    conversacion_id: str, body: MensajeBody, autor_id: str, crear_id=None, reloj=None
) -> dict[str, Any]:
    identificador = crear_id or (lambda: uuid.uuid4().hex)
    ahora = reloj or ahora_iso
    contenido = body.contenido.strip()
    if not contenido:
        raise ErrorMensaje(422, "El mensaje no puede estar vacío.")
    if contenido.startswith((
        PREFIJO_CONTENIDO, PREFIJO_UBICACION, PREFIJO_UBICACION_VIVA,
    )):
        raise ErrorMensaje(422, "El mensaje usa un prefijo interno reservado.")
    return {
        "id": identificador(), "conversacion_id": conversacion_id,
        "autor_id": autor_id, "contenido": contenido,
        "creado": ahora(), "client_id": body.client_id.strip() if body.client_id else None,
    }


def _guardar_mensaje(tipo: str, datos: dict[str, Any], usuario: dict[str, Any], dependencias=None):
    valores = dependencias or (conexion, bloquear_recurso, repositorio, bloqueo_activo, son_amigos, notificar)
    abrir, bloquear, destino, validar_bloqueo, validar_amistad, enviar = valores
    with abrir() as con:
        bloquear(con, f"conversacion:{tipo}:{datos['conversacion_id']}")
        chat = destino.obtener_conversacion(con, tipo, datos["conversacion_id"])
        otro = _validar_acceso(con, tipo, chat, datos["autor_id"], validar_bloqueo, validar_amistad)
        repositorio_conversaciones.mostrar_conversacion_en_bandejas(
            con, tipo, datos["conversacion_id"],
        )
        existente = _buscar_reintento(con, tipo, datos, destino)
        if existente:
            return dict(existente), None
        fila = _insertar_y_notificar(con, tipo, datos, usuario, otro, destino, enviar)
    return dict(fila), otro


def _validar_acceso(
    con, tipo: str, chat, autor_id: str, bloqueo_activo_fn=None, son_amigos_fn=None
) -> str:
    validar_bloqueo = bloqueo_activo if bloqueo_activo_fn is None else bloqueo_activo_fn
    validar_amistad = son_amigos if son_amigos_fn is None else son_amigos_fn
    if not chat:
        raise ErrorMensaje(404, "Conversación no encontrada.")
    participantes = obtener_ids_participantes(chat, tipo)
    # RN-040: Solo un participante de la conversación puede enviar mensajes.
    if autor_id not in participantes:
        raise ErrorMensaje(403, "No tenés acceso a esta conversación.")
    otro = participantes[1] if participantes[0] == autor_id else participantes[0]
    # RN-041: Un bloqueo entre las cuentas impide el envío de mensajes.
    if validar_bloqueo(con, autor_id, otro):
        raise ErrorMensaje(403, "No podés enviar mensajes porque hay un bloqueo entre las cuentas.")
    # RN-041: Los mensajes de amistad solo se permiten mientras exista una amistad activa.
    if tipo == "amigo" and not validar_amistad(con, autor_id, otro):
        raise ErrorMensaje(403, "Solo podés escribir a tus amigos.")
    return otro


def _buscar_reintento(con, tipo: str, datos: dict[str, Any], repositorio_mensajes=None):
    destino = repositorio if repositorio_mensajes is None else repositorio_mensajes
    client_id = datos["client_id"]
    if not client_id:
        return None
    return destino.buscar_reintento(
        con, tipo, datos["conversacion_id"], datos["autor_id"], client_id
    )


def _insertar_y_notificar(
    con, tipo: str, datos, usuario: dict[str, Any], otro: str,
    repositorio_mensajes=None, notificar_usuario=None,
):
    destino = repositorio if repositorio_mensajes is None else repositorio_mensajes
    destino.insertar_mensaje(con, tipo, datos)
    _notificar_nuevo_mensaje(con, tipo, datos, usuario, otro, notificar_usuario)
    return destino.obtener_mensaje(con, tipo, datos["id"])


def _notificar_nuevo_mensaje(
    con, tipo: str, datos, usuario: dict[str, Any], otro: str, notificar_usuario=None
) -> None:
    enviar = notificar if notificar_usuario is None else notificar_usuario
    amigo = tipo == "amigo"
    nombre = usuario.get("nombre") or ("Un amigo" if amigo else "Un usuario")
    enviar(
        con, otro, "mensaje_amigo" if amigo else "mensaje",
        "Nuevo mensaje", f"{nombre} te envió un mensaje.",
        "amigo_mensaje" if amigo else "mensaje", datos["id"],
    )


async def _confirmar_entrega(
    tipo: str, conversacion_id: str, mensaje_id: str, destinatario: str,
    autor_id: str, fila: dict[str, Any], hub=None, ejecutar_en_hilo=None,
    abrir_conexion=None, repositorio_mensajes=None,
) -> dict[str, Any]:
    destino = hub_chat if hub is None else hub
    ejecutar = asyncio.to_thread if ejecutar_en_hilo is None else ejecutar_en_hilo
    recibido = await destino.enviar_a_usuario(
        tipo, conversacion_id, destinatario,
        {"type": "message_new", "message_id": mensaje_id},
    )
    if not recibido:
        return fila
    return await _marcar_y_notificar_entrega(
        tipo, conversacion_id, mensaje_id, destinatario, autor_id,
        destino, ejecutar, abrir_conexion, repositorio_mensajes,
    )


async def _marcar_y_notificar_entrega(
    tipo: str, conversacion_id: str, mensaje_id: str, destinatario: str, autor_id: str,
    hub=None, ejecutar_en_hilo=None, abrir_conexion=None, repositorio_mensajes=None,
) -> dict[str, Any]:
    destino = hub_chat if hub is None else hub
    ejecutar = asyncio.to_thread if ejecutar_en_hilo is None else ejecutar_en_hilo
    fila = await ejecutar(
        _marcar_entrega_db, tipo, mensaje_id, abrir_conexion, repositorio_mensajes
    )
    await destino.enviar_a_usuario(
        tipo, conversacion_id, autor_id,
        {"type": "message_delivered", "message_id": mensaje_id},
    )
    return fila


def _marcar_entrega_db(
    tipo: str, mensaje_id: str, abrir_conexion=None, repositorio_mensajes=None
) -> dict[str, Any]:
    abrir = conexion if abrir_conexion is None else abrir_conexion
    destino = repositorio if repositorio_mensajes is None else repositorio_mensajes
    with abrir() as con:
        destino.marcar_entregado(con, tipo, mensaje_id)
        return dict(destino.obtener_mensaje(con, tipo, mensaje_id))


def obtener_conversacion_de_mensaje(
    tipo: str, mensaje_id: str, usuario: dict[str, Any]
) -> dict[str, str]:
    """Fachada compatible de consulta de conversación por mensaje."""
    return GestorMensajes().obtener_conversacion(tipo, mensaje_id, usuario)



def _editar_mensaje_db(
    tipo: str, conversacion_id: str, mensaje_id: str, usuario_id: str,
    contenido: str, editado_en: str, abrir_conexion=None, bloquear=None,
    repositorio_mensajes=None, bloqueo_activo_fn=None, son_amigos_fn=None,
) -> dict[str, Any]:
    abrir = conexion if abrir_conexion is None else abrir_conexion
    bloquear_recurso_fn = bloquear_recurso if bloquear is None else bloquear
    destino = repositorio if repositorio_mensajes is None else repositorio_mensajes
    validar_bloqueo = bloqueo_activo if bloqueo_activo_fn is None else bloqueo_activo_fn
    validar_amistad = son_amigos if son_amigos_fn is None else son_amigos_fn
    if tipo not in {"viaje", "amigo"}:
        raise ErrorMensaje(422, "Tipo de conversación no válido.")
    with abrir() as con:
        bloquear_recurso_fn(con, f"conversacion:{tipo}:{conversacion_id}")
        chat = destino.obtener_conversacion(con, tipo, conversacion_id)
        _validar_acceso(con, tipo, chat, usuario_id, validar_bloqueo, validar_amistad)
        mensaje = destino.obtener_mensaje(con, tipo, mensaje_id)
        if not mensaje or mensaje["conversacion_id"] != conversacion_id:
            raise ErrorMensaje(404, "Mensaje no encontrado en esta conversación.")
        if mensaje["autor_id"] != usuario_id:
            raise ErrorMensaje(403, "Solo podés editar tus propios mensajes.")
        original = str(mensaje["contenido"] or "")
        if original.startswith((PREFIJO_CONTENIDO, PREFIJO_UBICACION, PREFIJO_UBICACION_VIVA)):
            raise ErrorMensaje(422, "Solo se pueden editar mensajes de texto.")
        actualizado = destino.editar_mensaje(
            con, tipo, conversacion_id, mensaje_id, usuario_id, contenido, editado_en,
        )
        if not actualizado:
            raise ErrorMensaje(409, "El mensaje cambió mientras intentabas editarlo.")
        return dict(actualizado)


def _actualizar_reaccion_db(
    tipo: str, conversacion_id: str, mensaje_id: str, usuario_id: str,
    emoji: str, actualizada_en: str, abrir_conexion=None, bloquear=None,
    repositorio_mensajes=None, bloqueo_activo_fn=None, son_amigos_fn=None,
) -> list[dict[str, Any]]:
    permitidos = {"👍", "❤️", "😂", "😮", "😢", "🙏"}
    if emoji not in permitidos:
        raise ErrorMensaje(422, "La reacción no está permitida.")
    abrir = conexion if abrir_conexion is None else abrir_conexion
    bloquear_recurso_fn = bloquear_recurso if bloquear is None else bloquear
    destino = repositorio if repositorio_mensajes is None else repositorio_mensajes
    validar_bloqueo = bloqueo_activo if bloqueo_activo_fn is None else bloqueo_activo_fn
    validar_amistad = son_amigos if son_amigos_fn is None else son_amigos_fn
    if tipo not in {"viaje", "amigo"}:
        raise ErrorMensaje(422, "Tipo de conversación no válido.")
    with abrir() as con:
        bloquear_recurso_fn(con, f"conversacion:{tipo}:{conversacion_id}")
        chat = destino.obtener_conversacion(con, tipo, conversacion_id)
        _validar_acceso(con, tipo, chat, usuario_id, validar_bloqueo, validar_amistad)
        mensaje = destino.obtener_mensaje(con, tipo, mensaje_id)
        if not mensaje or mensaje["conversacion_id"] != conversacion_id:
            raise ErrorMensaje(404, "Mensaje no encontrado en esta conversación.")
        return destino.actualizar_reaccion(
            con, tipo, conversacion_id, mensaje_id, usuario_id, emoji, actualizada_en,
        )
