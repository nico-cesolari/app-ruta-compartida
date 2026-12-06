# Archivo: backend/modulos/mensajeria/formato_adjuntos.py
"""Serialización y presentación segura de adjuntos en mensajes de chat."""
from __future__ import annotations

import json
import re
from typing import Any

from modulos.mensajeria.almacenamiento import url_firmada_privada

PREFIJO_CONTENIDO = "__RUTA_CHAT_MEDIA_V1__:"
PREFIJO_UBICACION = "__RUTA_CHAT_LOCATION_V1__:"
PREFIJO_UBICACION_VIVA = "__RUTA_CHAT_LIVE_V1__:"

def serializar_adjunto(tipo: str, archivos: list[dict[str, Any]], pie: str | None = None) -> str:
    datos = {"version": 1, "tipo": tipo, "archivos": archivos, "pie": (pie or "").strip()[:500]}
    return PREFIJO_CONTENIDO + json.dumps(datos, ensure_ascii=False, separators=(",", ":"))

def es_contenido_adjunto(contenido: str | None) -> bool:
    return bool(contenido and contenido.startswith(PREFIJO_CONTENIDO))

def resumir_contenido_adjunto(contenido: str | None) -> str:
    if isinstance(contenido, str) and contenido.startswith(PREFIJO_UBICACION):
        return "Ubicación"
    if isinstance(contenido, str) and contenido.startswith(PREFIJO_UBICACION_VIVA):
        return "Ubicación en tiempo real"
    if not es_contenido_adjunto(contenido):
        return contenido or ""
    try:
        datos = json.loads(contenido[len(PREFIJO_CONTENIDO):])
        archivos = datos.get("archivos") or []
        if datos.get("tipo") == "image":
            return "Foto" if len(archivos) == 1 else f"{len(archivos)} fotos"
        if datos.get("tipo") == "audio":
            return "Mensaje de voz"
        if archivos:
            return f"Archivo: {archivos[0].get('nombre', 'adjunto')}"
    except (ValueError, TypeError, AttributeError):
        pass
    return "Adjunto"

def presentar_mensaje_adjunto(mensaje: dict[str, Any]) -> dict[str, Any]:
    """Presenta contenido interno; solo firma objetos del chat que lo contiene."""
    mensaje = dict(mensaje)
    contenido = mensaje.get("contenido")
    tipo_chat = mensaje.get("_chat_tipo")
    conversacion_id = mensaje.get("_chat_conversacion_id")
    if _es_mensaje_ubicacion(contenido):
        resultado = _presentar_ubicacion(mensaje, contenido)
    elif _es_mensaje_ubicacion_viva(contenido):
        resultado = _presentar_ubicacion_viva(mensaje, contenido)
    elif es_contenido_adjunto(contenido):
        resultado = _presentar_archivos(mensaje, contenido, tipo_chat, conversacion_id)
    else:
        resultado = mensaje
    resultado.pop("_chat_tipo", None)
    resultado.pop("_chat_conversacion_id", None)
    return resultado


def _es_mensaje_ubicacion(contenido: object) -> bool:
    return isinstance(contenido, str) and contenido.startswith(PREFIJO_UBICACION)


def _es_mensaje_ubicacion_viva(contenido: object) -> bool:
    return isinstance(contenido, str) and contenido.startswith(PREFIJO_UBICACION_VIVA)


def _presentar_ubicacion(mensaje: dict[str, Any], contenido: str) -> dict[str, Any]:
    try:
        datos = json.loads(contenido[len(PREFIJO_UBICACION):])
        return _crear_mensaje_ubicacion(mensaje, datos)
    except (KeyError, ValueError, TypeError):
        return _fallo_presentacion(mensaje, "Ubicación no disponible", "location")


def _crear_mensaje_ubicacion(mensaje: dict[str, Any], datos: dict) -> dict[str, Any]:
    resultado = dict(mensaje)
    resultado["contenido"] = datos.get("address") or "Ubicación compartida"
    resultado["tipo"] = "location"
    resultado["location"] = {
        "lat": datos["lat"], "lng": datos["lng"],
        "address": datos.get("address", ""),
    }
    resultado["estado_envio"] = "sent"
    return resultado


def _presentar_ubicacion_viva(mensaje: dict[str, Any], contenido: str) -> dict[str, Any]:
    try:
        datos = json.loads(contenido[len(PREFIJO_UBICACION_VIVA):])
        return _crear_mensaje_ubicacion_viva(mensaje, datos)
    except (KeyError, ValueError, TypeError):
        return _fallo_presentacion(
            mensaje, "Ubicación en tiempo real no disponible", "live_location"
        )


def _crear_mensaje_ubicacion_viva(mensaje: dict[str, Any], datos: dict) -> dict[str, Any]:
    resultado = dict(mensaje)
    resultado["contenido"] = "Ubicación en tiempo real"
    resultado["tipo"] = "live_location"
    resultado["liveLocation"] = datos
    resultado["estado_envio"] = "sent"
    return resultado


def _presentar_archivos(
    mensaje: dict[str, Any], contenido: str,
    tipo_chat: str | None, conversacion_id: str | None,
) -> dict[str, Any]:
    try:
        datos = json.loads(contenido[len(PREFIJO_CONTENIDO):])
        archivos = datos.get("archivos")
        if not isinstance(archivos, list) or not archivos:
            raise ValueError("El adjunto no contiene archivos.")
        if not all(
            _rutas_adjuntos_pertenecen_al_chat(item, tipo_chat, conversacion_id)
            for item in archivos
        ):
            raise ValueError("El adjunto referencia un objeto ajeno al chat.")
        adjuntos = [_presentar_archivo(item) for item in archivos]
        return _crear_mensaje_archivos(mensaje, contenido, datos, adjuntos)
    except (KeyError, ValueError, TypeError, AttributeError):
        return _fallo_presentacion(mensaje, "Adjunto no disponible", "file", [])


def _rutas_adjuntos_pertenecen_al_chat(
    item: object, tipo_chat: str | None, conversacion_id: str | None,
) -> bool:
    """Limita objetos y miniaturas al namespace y al ID de la conversación."""
    if not isinstance(item, dict):
        return False
    namespace = {"viaje": "viajes", "amigo": "amigos"}.get(tipo_chat)
    if (
        namespace is None
        or not isinstance(conversacion_id, str)
        or re.fullmatch(r"[A-Za-z0-9_-]{1,128}", conversacion_id) is None
    ):
        return False
    prefijo = f"{namespace}/{conversacion_id}/"

    def nombre_local(ruta: object) -> str | None:
        if not isinstance(ruta, str) or not ruta.startswith(prefijo):
            return None
        partes = ruta.split("/")
        if len(partes) != 3 or partes[0] != namespace or partes[1] != conversacion_id:
            return None
        nombre = partes[2]
        if re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,127}\.[a-z0-9]{1,10}", nombre) is None:
            return None
        return nombre

    objeto = nombre_local(item.get("objeto"))
    if objeto is None:
        return False
    miniatura = item.get("miniatura")
    if miniatura is None:
        return True
    miniatura_local = nombre_local(miniatura)
    if miniatura_local is None:
        return False
    stem = objeto.rsplit(".", 1)[0]
    return miniatura_local == f"{stem}_mini.jpg"


def _presentar_archivo(item: dict[str, Any]) -> dict[str, Any]:
    adjunto = {
        "url": url_firmada_privada(item["objeto"]),
        "fileName": item.get("nombre"),
        "fileSize": item.get("bytes"),
        "mimeType": item.get("mime"),
        "width": item.get("ancho"),
        "height": item.get("alto"),
    }
    if item.get("miniatura"):
        adjunto["thumbnailUrl"] = url_firmada_privada(item["miniatura"])
    return adjunto


def _crear_mensaje_archivos(
    mensaje: dict[str, Any], contenido: str, datos: dict, adjuntos: list[dict]
) -> dict[str, Any]:
    resultado = dict(mensaje)
    resultado["contenido"] = datos.get("pie") or resumir_contenido_adjunto(contenido)
    resultado["tipo"] = datos.get("tipo")
    resultado["adjuntos"] = adjuntos
    resultado["pie_foto"] = datos.get("pie") or ""
    resultado["estado_envio"] = "sent"
    return resultado


def _fallo_presentacion(
    mensaje: dict[str, Any], texto: str, tipo: str, adjuntos: list | None = None
) -> dict[str, Any]:
    resultado = dict(mensaje)
    resultado["contenido"] = texto
    resultado["tipo"] = tipo
    resultado["estado_envio"] = "failed"
    if adjuntos is not None:
        resultado["adjuntos"] = adjuntos
    return resultado
