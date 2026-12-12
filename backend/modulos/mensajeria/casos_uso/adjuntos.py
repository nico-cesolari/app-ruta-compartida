# Archivo: backend/modulos/mensajeria/casos_uso/adjuntos.py
"""Reglas para validar, guardar y reportar adjuntos de conversaciones."""
from __future__ import annotations

import asyncio
import logging
import uuid
from pathlib import Path
from typing import Any, Literal

from fastapi import HTTPException, UploadFile

import chat_media as media
from compartido.persistencia import conexion, bloquear_recurso
from modulos.mensajeria.persistencia import adjuntos as repositorio
from modulos.notificaciones.api import notificar
from modulos.social.api import bloqueo_activo, son_amigos
from modulos.viajes.api import ahora_iso


_LOG = logging.getLogger("ruta.mensajeria.adjuntos")


def encolar_objetos_para_eliminar(con, rutas: list[str]) -> int:
    """Resuelve la API pública de identidad solo si falla Storage."""
    from modulos.identidad.api import encolar_objetos_para_eliminar as encolar

    return encolar(con, rutas)


class GestorAdjuntosChat:
    """Controla validación, almacenamiento privado, persistencia y reportes."""

    def __init__(
        self, abrir_conexion=None, bloquear=None, repositorio_adjuntos=None,
        medios=None, notificar_usuario=None, bloqueo_activo_fn=None,
        son_amigos_fn=None, reloj=None, crear_id=None, ejecutar_en_hilo=None,
    ):
        self.abrir_conexion = abrir_conexion or conexion
        self.bloquear = bloquear or bloquear_recurso
        self.repositorio = repositorio_adjuntos or repositorio
        self.medios = medios or media
        self.notificar = notificar_usuario or notificar
        self.bloqueo_activo = bloqueo_activo_fn or bloqueo_activo
        self.son_amigos = son_amigos_fn or son_amigos
        self.reloj = reloj or ahora_iso
        self.crear_id = crear_id or (lambda: uuid.uuid4().hex)
        self.ejecutar_en_hilo = ejecutar_en_hilo or asyncio.to_thread

    async def guardar(self, conversacion_id, usuario, archivos, pie, es_chat_amigos):
        _validar_lote_archivos(archivos, self.medios)
        uid = usuario["google_id"]
        otro = await self.ejecutar_en_hilo(
            _consultar_otro_participante, conversacion_id, uid, es_chat_amigos, self,
        )
        preparados = await _preparar_adjuntos(
            archivos, self.medios, self.ejecutar_en_hilo,
        )
        filas = await self.ejecutar_en_hilo(
            _subir_y_persistir,
            preparados, conversacion_id, pie, es_chat_amigos,
            usuario, uid, otro, self,
        )
        tipo_chat = "amigo" if es_chat_amigos else "viaje"
        return await self.ejecutar_en_hilo(
            _presentar_mensajes_adjuntos,
            filas, tipo_chat, conversacion_id, self.medios,
        )

    # CU-015: Registra el reporte de un mensaje visible para el participante que lo denuncia.
    def registrar_reporte(self, conversacion_id, mensaje_id, usuario, tipo_chat, motivo):
        return _registrar_reporte_adjunto(
            conversacion_id, mensaje_id, usuario, tipo_chat, motivo, self
        )


async def guardar_adjuntos_chat(
    conversacion_id: str, usuario: dict, archivos: list[UploadFile],
    pie: str | None, es_chat_amigos: bool,
) -> list[dict]:
    """Fachada compatible del caso de uso."""
    return await GestorAdjuntosChat().guardar(
        conversacion_id, usuario, archivos, pie, es_chat_amigos
)


def _consultar_otro_participante(
    conversacion_id: str, usuario_id: str, es_chat_amigos: bool, gestor=None
) -> str:
    servicio = GestorAdjuntosChat() if gestor is None else gestor
    with servicio.abrir_conexion() as con:
        return _exigir_acceso_chat(con, conversacion_id, usuario_id, es_chat_amigos, servicio)


def _presentar_mensajes_adjuntos(
    filas: list[dict[str, Any]], tipo_chat: str, conversacion_id: str, medios=None,
) -> list[dict[str, Any]]:
    """Firma y presenta URLs de archivos fuera del event loop."""
    presentador = media if medios is None else medios
    mensajes = []
    for fila in filas:
        mensaje = {
            **fila,
            "_chat_tipo": tipo_chat,
            "_chat_conversacion_id": conversacion_id,
        }
        presentado = presentador.presentar_mensaje_adjunto(mensaje)
        if isinstance(presentado, dict):
            presentado.pop("_chat_tipo", None)
            presentado.pop("_chat_conversacion_id", None)
        mensajes.append(presentado)
    return mensajes


def _subir_y_persistir(
    preparados, conversacion_id, pie, es_chat_amigos, usuario, uid, otro, gestor=None,
) -> list[dict[str, Any]]:
    servicio = GestorAdjuntosChat() if gestor is None else gestor
    objetos_subidos = []
    try:
        payloads = _subir_adjuntos(preparados, conversacion_id, es_chat_amigos, pie, objetos_subidos, servicio)
        return _persistir_adjuntos(conversacion_id, uid, otro, usuario, payloads, es_chat_amigos, servicio)
    except Exception:
        _compensar_adjuntos_subidos(objetos_subidos, servicio)
        raise


def _compensar_adjuntos_subidos(objetos_subidos: list[str], gestor) -> None:
    """Borra objetos subidos o los deja en la cola durable de limpieza."""
    rutas = sorted(set(objetos_subidos))
    if not rutas:
        return

    try:
        eliminados = gestor.medios.eliminar_objetos_privados(rutas)
    except Exception:
        eliminados = False
        _LOG.exception(
            "Falló la compensación inmediata de %s adjuntos de chat.",
            len(rutas),
        )

    if eliminados:
        return

    try:
        with gestor.abrir_conexion() as con:
            encolados = encolar_objetos_para_eliminar(con, rutas)
        if encolados < len(rutas):
            _LOG.warning(
                "La cola de Storage aceptó %s de %s adjuntos huérfanos.",
                encolados, len(rutas),
            )
    except Exception:
        # No se enmascara el error original del envío. La causa queda registrada
        # y los objetos permanecen en un bucket privado hasta poder recuperarlos.
        _LOG.exception(
            "No se pudo encolar la limpieza de %s adjuntos huérfanos.",
            len(rutas),
        )


def _validar_lote_archivos(archivos: list[UploadFile], medios=None) -> None:
    recursos = media if medios is None else medios
    if not archivos:
        raise HTTPException(status_code=422, detail="Elegí al menos un archivo.")
    if len(archivos) > recursos.MAX_ARCHIVOS_LOTE:
        raise HTTPException(status_code=422, detail="Podés enviar hasta 10 adjuntos por vez.")


def _exigir_acceso_chat(con, conversacion_id: str, uid: str, es_chat_amigos: bool, gestor=None) -> str:
    servicio = GestorAdjuntosChat() if gestor is None else gestor
    chat = servicio.repositorio.obtener_conversacion(con, conversacion_id, es_chat_amigos)
    if not chat:
        raise HTTPException(status_code=404, detail="Conversación no encontrada.")
    participantes = _participantes_chat(chat, es_chat_amigos)
    # RN-040: Solo los participantes de la conversación pueden consultar o enviar adjuntos.
    if uid not in participantes:
        raise HTTPException(status_code=403, detail="No tenés acceso a esta conversación.")
    otro = participantes[1] if participantes[0] == uid else participantes[0]
    _exigir_sin_bloqueo(con, uid, otro, servicio)
    # RN-041: Los adjuntos en chats de amistad requieren que el vínculo siga activo.
    if es_chat_amigos and not servicio.son_amigos(con, uid, otro):
        raise HTTPException(status_code=403, detail="Solo podés compartir archivos con una amistad activa.")
    return otro


def _participantes_chat(chat, es_chat_amigos: bool) -> tuple[str, str]:
    if es_chat_amigos:
        return chat["usuario_1_id"], chat["usuario_2_id"]
    return chat["pasajero_id"], chat["conductor_id"]


async def _preparar_adjuntos(
    archivos: list[UploadFile], medios=None, ejecutar_en_hilo=None,
) -> list[dict[str, Any]]:
    recursos = media if medios is None else medios
    ejecutar = asyncio.to_thread if ejecutar_en_hilo is None else ejecutar_en_hilo
    preparados = []
    for archivo in archivos:
        preparados.append(await _preparar_adjunto(archivo, recursos, ejecutar))
    _exigir_tipo_homogeneo(preparados)
    return preparados


async def _preparar_adjunto(
    archivo: UploadFile, medios=None, ejecutar_en_hilo=None,
) -> dict[str, Any]:
    recursos = media if medios is None else medios
    ejecutar = asyncio.to_thread if ejecutar_en_hilo is None else ejecutar_en_hilo
    bruto, info = await recursos.leer_y_validar_archivo(archivo)
    if info["tipo"] == "image":
        return await ejecutar(_preparar_imagen, bruto, info, recursos)
    return _preparar_archivo_no_visual(bruto, info)


def _preparar_imagen(bruto: bytes, info: dict[str, Any], medios=None) -> dict[str, Any]:
    recursos = media if medios is None else medios
    principal, miniatura, ancho, alto = recursos.procesar_imagen(bruto)
    return {
        "tipo": "image", "principal": principal, "miniatura_bytes": miniatura,
        "nombre": f"{Path(info['nombre']).stem}.jpg", "mime": "image/jpeg",
        "bytes": len(principal), "ancho": ancho, "alto": alto,
    }


def _preparar_archivo_no_visual(bruto: bytes, info: dict[str, Any]) -> dict[str, Any]:
    return {
        "tipo": info["tipo"], "principal": bruto, "miniatura_bytes": None,
        "nombre": info["nombre"], "mime": info["mime"], "bytes": info["bytes"],
        "ancho": None, "alto": None,
    }


def _exigir_tipo_homogeneo(preparados: list[dict[str, Any]]) -> None:
    if len({item["tipo"] for item in preparados}) > 1:
        raise HTTPException(status_code=422, detail="Enviá fotos o documentos por separado.")


def _subir_adjuntos(
    preparados: list[dict[str, Any]], conversacion_id: str,
    es_chat_amigos: bool, pie: str | None, objetos_subidos: list[str], gestor=None,
) -> list[dict[str, Any]]:
    servicio = GestorAdjuntosChat() if gestor is None else gestor
    prefijo = f"{'amigos' if es_chat_amigos else 'viajes'}/{conversacion_id}"
    if preparados[0]["tipo"] == "image":
        return _subir_imagenes(preparados, prefijo, pie, objetos_subidos, servicio)
    return _subir_archivos(preparados, prefijo, objetos_subidos, servicio)


def _subir_imagenes(
    preparados: list[dict[str, Any]], prefijo: str,
    pie: str | None, objetos_subidos: list[str], gestor=None,
) -> list[dict[str, Any]]:
    servicio = GestorAdjuntosChat() if gestor is None else gestor
    adjuntos = []
    for item in preparados:
        identificador = servicio.crear_id()
        objeto, miniatura = _rutas_imagen(prefijo, identificador)
        _subir_objeto(objeto, item["principal"], item["mime"], objetos_subidos, servicio)
        _subir_objeto(miniatura, item["miniatura_bytes"], "image/jpeg", objetos_subidos, servicio)
        adjuntos.append(_datos_imagen_subida(item, objeto, miniatura))
    return [{"tipo": "image", "archivos": adjuntos, "pie": (pie or "").strip()[:500]}]


def _rutas_imagen(prefijo: str, identificador: str) -> tuple[str, str]:
    return f"{prefijo}/{identificador}.jpg", f"{prefijo}/{identificador}_mini.jpg"


def _datos_imagen_subida(item, objeto: str, miniatura: str) -> dict[str, Any]:
    return {
        "objeto": objeto, "miniatura": miniatura, "nombre": item["nombre"],
        "bytes": item["bytes"], "mime": item["mime"],
        "ancho": item["ancho"], "alto": item["alto"],
    }


def _subir_archivos(
    preparados: list[dict[str, Any]], prefijo: str, objetos_subidos: list[str], gestor=None,
) -> list[dict[str, Any]]:
    servicio = GestorAdjuntosChat() if gestor is None else gestor
    payloads = []
    for item in preparados:
        objeto = f"{prefijo}/{servicio.crear_id()}{Path(item['nombre']).suffix.lower()}"
        _subir_objeto(objeto, item["principal"], item["mime"], objetos_subidos, servicio)
        payloads.append(_payload_archivo(item, objeto))
    return payloads


def _payload_archivo(item, objeto: str) -> dict[str, Any]:
    archivo = {
        "objeto": objeto, "nombre": item["nombre"], "bytes": item["bytes"],
        "mime": item["mime"], "ancho": None, "alto": None,
    }
    return {"tipo": item["tipo"], "archivos": [archivo], "pie": ""}


def _subir_objeto(objeto: str, contenido: bytes, mime: str, objetos_subidos: list[str], gestor=None) -> None:
    servicio = GestorAdjuntosChat() if gestor is None else gestor
    servicio.medios.subir_objeto_privado(objeto, contenido, mime)
    objetos_subidos.append(objeto)


def _persistir_adjuntos(
    conversacion_id: str, uid: str, otro: str, usuario: dict[str, Any],
    payloads: list[dict[str, Any]], es_chat_amigos: bool, gestor=None,
) -> list[dict[str, Any]]:
    servicio = GestorAdjuntosChat() if gestor is None else gestor
    with servicio.abrir_conexion() as con:
        tipo = "amigo" if es_chat_amigos else "viaje"
        servicio.bloquear(con, f"conversacion:{tipo}:{conversacion_id}")
        otro_actual = _exigir_acceso_chat(con, conversacion_id, uid, es_chat_amigos, servicio)
        return _guardar_payloads(con, conversacion_id, uid, otro_actual or otro, usuario, payloads, es_chat_amigos, servicio)


def _guardar_payloads(
    con, conversacion_id: str, uid: str, otro: str, usuario: dict[str, Any],
    payloads: list[dict[str, Any]], es_chat_amigos: bool, gestor=None,
) -> list[dict[str, Any]]:
    servicio = GestorAdjuntosChat() if gestor is None else gestor
    filas = []
    for payload in payloads:
        filas.append(_guardar_payload(con, conversacion_id, uid, otro, usuario, payload, es_chat_amigos, servicio))
    return filas


def _guardar_payload(
    con, conversacion_id: str, uid: str, otro: str, usuario: dict[str, Any],
    payload: dict[str, Any], es_chat_amigos: bool, gestor=None,
) -> dict[str, Any]:
    servicio = GestorAdjuntosChat() if gestor is None else gestor
    mensaje_id, creado = servicio.crear_id(), servicio.reloj()
    contenido = servicio.medios.serializar_adjunto(payload["tipo"], payload["archivos"], payload["pie"])
    fila = servicio.repositorio.insertar_mensaje(
        con, mensaje_id, conversacion_id, uid, contenido, creado, es_chat_amigos,
    )
    _notificar_adjunto(con, otro, mensaje_id, contenido, usuario, es_chat_amigos, servicio)
    return dict(fila)


def _notificar_adjunto(
    con, otro: str, mensaje_id: str, contenido: str, usuario, es_chat_amigos: bool, gestor=None
) -> None:
    servicio = GestorAdjuntosChat() if gestor is None else gestor
    tipo = "mensaje_amigo" if es_chat_amigos else "mensaje"
    referencia = "amigo_mensaje" if es_chat_amigos else "mensaje"
    resumen = servicio.medios.resumir_contenido_adjunto(contenido)
    servicio.notificar(
        con, otro, tipo, "Nuevo mensaje",
        f"{usuario.get('nombre') or 'Un usuario'} te envió: {resumen}.",
        referencia, mensaje_id,
    )


def registrar_reporte_adjunto(
    conversacion_id: str, mensaje_id: str, usuario: dict,
    tipo_chat: Literal["viaje", "amigo"], motivo: str,
) -> dict:
    """Fachada compatible del registro de reportes."""
    return GestorAdjuntosChat().registrar_reporte(
        conversacion_id, mensaje_id, usuario, tipo_chat, motivo
    )


def _registrar_reporte_adjunto(conversacion_id, mensaje_id, usuario, tipo_chat, motivo, gestor):
    uid = usuario["google_id"]
    es_chat_amigos = tipo_chat == "amigo"
    with gestor.abrir_conexion() as con:
        _validar_participacion_reporte(con, conversacion_id, uid, es_chat_amigos, gestor)
        _validar_mensaje_reportable(con, conversacion_id, mensaje_id, uid, es_chat_amigos, gestor)
        if gestor.repositorio.existe_reporte(con, uid, tipo_chat, mensaje_id):
            raise HTTPException(status_code=409, detail="Ya reportaste este adjunto.")
        reporte_id = gestor.crear_id()
        _guardar_reporte(con, reporte_id, uid, tipo_chat, conversacion_id, mensaje_id, motivo, gestor)
    return {"ok": True, "reporte_id": reporte_id}


def _validar_participacion_reporte(con, conversacion_id: str, uid: str, es_chat_amigos: bool, gestor=None) -> None:
    servicio = GestorAdjuntosChat() if gestor is None else gestor
    chat = servicio.repositorio.obtener_conversacion(con, conversacion_id, es_chat_amigos)
    if not chat:
        raise HTTPException(status_code=404, detail="Conversación no encontrada.")
    # RN-040: Solo un participante de la conversación puede reportar contenido de ese chat.
    if uid not in _participantes_chat(chat, es_chat_amigos):
        raise HTTPException(status_code=403, detail="No tenés acceso a esta conversación.")


def _validar_mensaje_reportable(con, conversacion_id, mensaje_id, uid, es_chat_amigos, gestor=None) -> None:
    servicio = GestorAdjuntosChat() if gestor is None else gestor
    mensaje = servicio.repositorio.obtener_mensaje(con, mensaje_id, conversacion_id, es_chat_amigos)
    if not mensaje:
        raise HTTPException(status_code=404, detail="Mensaje no encontrado.")
    if not servicio.medios.es_contenido_adjunto(mensaje["contenido"]):
        raise HTTPException(status_code=422, detail="Solo se pueden reportar fotos y archivos.")
    if mensaje["autor_id"] == uid:
        raise HTTPException(status_code=422, detail="No podés reportar un adjunto que enviaste vos.")


def _guardar_reporte(con, reporte_id, uid, tipo_chat, conversacion_id, mensaje_id, motivo, gestor=None) -> None:
    servicio = GestorAdjuntosChat() if gestor is None else gestor
    servicio.repositorio.insertar_reporte(con, {
        "id": reporte_id, "reportador_id": uid, "chat_tipo": tipo_chat,
        "conversacion_id": conversacion_id, "mensaje_id": mensaje_id,
        "motivo": motivo.strip(), "creado": servicio.reloj(),
    })


def _exigir_sin_bloqueo(con, usuario_id: str, otro_usuario_id: str, gestor=None) -> None:
    servicio = GestorAdjuntosChat() if gestor is None else gestor
    # RN-041: No se pueden enviar adjuntos cuando existe un bloqueo entre las cuentas.
    if servicio.bloqueo_activo(con, usuario_id, otro_usuario_id):
        raise HTTPException(
            status_code=403,
            detail="No podés enviar adjuntos porque existe un bloqueo entre las cuentas.",
        )
