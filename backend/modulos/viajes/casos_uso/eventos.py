# Archivo: backend/modulos/viajes/casos_uso/eventos.py
"""Casos de uso del catálogo de eventos."""
from __future__ import annotations

import ipaddress
import os
import sqlite3
import uuid
from typing import Any
from urllib.parse import urlsplit

from compartido.persistencia import conexion
from modulos.viajes.consultas_viajes import obtener_viajes
from modulos.viajes.utilidades import ahora_iso
from modulos.viajes.persistencia import eventos as repositorio


class ErrorEvento(Exception):
    """Error de aplicación traducido por el adaptador HTTP."""

    def __init__(self, codigo: str, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje


class GestorEventos:
    """Controlador GRASP del catálogo, detalle y alta de eventos."""

    def __init__(
        self, abrir_conexion=None, repositorio_eventos=None,
        consultar_viaje=None, reloj=None, generar_id=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_eventos or repositorio
        self._consultar_viaje = consultar_viaje
        self._reloj = reloj or ahora_iso
        self._generar_id = generar_id or (lambda: uuid.uuid4().hex)

    def listar(
        self, buscar: str | None, desde: str | None, hasta: str | None,
        usuario_id: str | None = None,
    ) -> dict[str, Any]:
        _validar_rango_fechas(desde, hasta)
        with self._abrir_conexion() as con:
            filas = self._repositorio.listar_eventos(
                con, buscar, desde, hasta, usuario_id,
            )
        return {"eventos": [_presentar_evento(fila) for fila in filas]}

    def viajes_asociados(
        self, evento_id: str, usuario_id: str | None = None,
    ) -> dict[str, Any]:
        with self._abrir_conexion() as con:
            evento = self._repositorio.obtener_evento(con, evento_id)
            if not evento:
                raise ErrorEvento("no_encontrado", "Evento no encontrado.")
            datos_evento = dict(evento)
            estado = datos_evento.get("estado_moderacion", "aprobado")
            es_pendiente_propio = (
                estado == "pendiente"
                and usuario_id
                and datos_evento.get("creador_id") == usuario_id
            )
            if estado != "aprobado" and not es_pendiente_propio:
                raise ErrorEvento("no_encontrado", "Evento no encontrado.")
            filas = (
                [] if es_pendiente_propio
                else self._repositorio.listar_viajes_de_evento(
                    con, evento_id, self._reloj(),
                )
            )
            viajes = _presentar_viajes_evento(con, filas, self._consultar_viaje)
        return {"evento": _presentar_evento(evento), "viajes": viajes}

    def crear(self, body, usuario: dict[str, Any], fecha_inicio: str | None):
        evento = _construir_evento(
            body, usuario["google_id"], fecha_inicio, self._generar_id, self._reloj,
        )
        evento["estado_moderacion"] = "pendiente"
        _validar_imagen(evento["imagen_url"])
        with self._abrir_conexion() as con:
            self._repositorio.insertar_evento(con, evento)
        return _presentar_evento(evento)


    def moderar(self, evento_id: str, estado: str, actor_id: str) -> dict[str, Any]:
        if estado not in {"aprobado", "rechazado"}:
            raise ErrorEvento(
                "dato_invalido", "El estado de moderación debe ser aprobado o rechazado.",
            )
        if not actor_id or not actor_id.strip():
            raise ErrorEvento("dato_invalido", "No se pudo identificar al administrador.")
        with self._abrir_conexion() as con:
            actualizado = self._repositorio.moderar_evento(
                con, evento_id, estado, actor_id.strip(), self._reloj(),
            )
        if actualizado is None:
            with self._abrir_conexion() as con:
                existente = self._repositorio.obtener_evento(con, evento_id)
            if existente is None:
                raise ErrorEvento("no_encontrado", "Evento no encontrado.")
            raise ErrorEvento(
                "conflicto", "El evento ya fue moderado y no admite otra decisión.",
            )
        return dict(actualizado)


def moderar_evento(evento_id: str, estado: str, actor_id: str) -> dict[str, Any]:
    """Fachada pública para moderar eventos desde el módulo Soporte."""
    return GestorEventos().moderar(evento_id, estado, actor_id)


def listar_eventos(
    buscar: str | None, desde: str | None, hasta: str | None,
    usuario_id: str | None = None,
) -> dict[str, Any]:
    """Fachada compatible de consulta de eventos."""
    return GestorEventos().listar(buscar, desde, hasta, usuario_id)


def _presentar_evento(fila) -> dict[str, Any]:
    """Oculta la marca interna de seeds cuando se ejecuta en producción."""
    resultado = dict(fila)
    # Los campos internos de moderación solo se exponen en el panel de Soporte.
    resultado.pop("estado_moderacion", None)
    resultado.pop("moderado_por", None)
    resultado.pop("moderado_en", None)
    if (os.getenv("APP_ENV") or "production").strip().lower() not in {"development", "test"}:
        resultado.pop("es_demo", None)
    return resultado


def _validar_rango_fechas(desde: str | None, hasta: str | None) -> None:
    if desde and hasta and desde > hasta:
        raise ErrorEvento("dato_invalido", "'desde' no puede ser posterior a 'hasta'.")


def viajes_asociados_evento(
    evento_id: str, usuario_id: str | None = None,
) -> dict[str, Any]:
    """Fachada compatible de consulta de viajes de un evento."""
    return GestorEventos().viajes_asociados(evento_id, usuario_id)


def _presentar_viajes_evento(
    con: sqlite3.Connection, filas: list[Any], consultar_viaje=None,
) -> list[dict[str, Any]]:
    ids = [str(fila["id"]) for fila in filas]
    if consultar_viaje is None:
        detalles = obtener_viajes(con, ids)
        viajes = []
        for fila in filas:
            viaje = detalles.get(str(fila["id"]))
            if viaje is not None:
                viaje["sentido_evento"] = fila["sentido"]
                viajes.append(viaje)
        return viajes

    # Conserva la inyección histórica usada por dobles de prueba.
    viajes = []
    for fila in filas:
        viaje = consultar_viaje(con, fila["id"])
        viaje["sentido_evento"] = fila["sentido"]
        viajes.append(viaje)
    return viajes


def crear_evento(body, usuario: dict[str, Any], fecha_inicio: str | None) -> dict[str, Any]:
    """Fachada compatible del caso de uso de alta."""
    return GestorEventos().crear(body, usuario, fecha_inicio)


def _construir_evento(
    body, creador_id: str, fecha_inicio: str | None, generar_id=None, reloj=None,
) -> dict[str, Any]:
    identificador = uuid.uuid4().hex if generar_id is None else generar_id()
    ahora = ahora_iso if reloj is None else reloj
    return {
        "id": identificador,
        "creador_id": creador_id,
        "nombre": body.nombre.strip(),
        "ubicacion": body.ubicacion.strip(),
        "fecha_inicio": fecha_inicio,
        "descripcion": body.descripcion.strip(),
        "imagen_url": body.imagen_url.strip() if body.imagen_url else None,
        "icono": body.icono.strip() if body.icono else None,
        "creado": ahora(),
        "estado_moderacion": "pendiente",
        "moderado_por": None,
        "moderado_en": None,
    }


def _validar_imagen(imagen_url: str | None) -> None:
    """Acepta imágenes HTTPS únicamente desde dominios configurados explícitamente."""
    if not imagen_url:
        return
    try:
        url = urlsplit(imagen_url)
        puerto = url.port
    except ValueError as error:
        raise ErrorEvento(
            "dato_invalido",
            "La imagen del evento debe usar una URL HTTPS y un dominio autorizado.",
        ) from error
    permitidos = {
        dominio.strip().lower().rstrip(".")
        for dominio in (os.getenv("EVENT_IMAGE_ALLOWED_HOSTS") or "").split(",")
        if dominio.strip()
    }
    host = (url.hostname or "").lower().rstrip(".")
    try:
        ipaddress.ip_address(host)
        host_es_ip = True
    except ValueError:
        host_es_ip = False
    if (
        url.scheme.lower() != "https"
        or not host
        or host_es_ip
        or "." not in host
        or host not in permitidos
        or url.username is not None
        or url.password is not None
        or puerto not in {None, 443}
        or not url.path
    ):
        raise ErrorEvento(
            "dato_invalido",
            "La imagen del evento debe usar HTTPS y un dominio autorizado.",
        )
