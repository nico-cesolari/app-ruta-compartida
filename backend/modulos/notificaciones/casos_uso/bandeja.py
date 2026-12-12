# Archivo: backend/modulos/notificaciones/casos_uso/bandeja.py
"""Casos de uso de bandeja, tokens push e historial personal."""
from __future__ import annotations

from datetime import datetime, timezone
from itertools import islice
from typing import Any

from compartido.persistencia import conexion
from modulos.notificaciones.persistencia import bandeja as repositorio
from modulos.notificaciones.paginacion import (
    crear_cursor_notificaciones,
    leer_cursor_notificaciones,
)
from modulos.notificaciones.modelos import PushTokenBody, PushTokenBajaBody


class GestorBandejaNotificaciones:
    """Controlador de notificaciones personales, tokens e historial."""

    def __init__(self, abrir_conexion=None, repositorio_bandeja=None, reloj=None):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_bandeja or repositorio
        self._reloj = reloj or _ahora_iso

    def registrar_push_token(self, body: PushTokenBody, usuario: dict[str, Any]) -> None:
        with self._abrir_conexion() as con:
            self._repositorio.guardar_token(
                con, body.token, usuario["google_id"], body.plataforma, self._reloj(),
            )

    def dar_de_baja_push_token(
        self, body: PushTokenBajaBody, usuario: dict[str, Any],
    ) -> None:
        with self._abrir_conexion() as con:
            self._repositorio.eliminar_token(con, body.token, usuario["google_id"])

    def obtener_resumen_notificaciones(self, usuario: dict[str, Any]) -> dict[str, int]:
        """Devuelve solo el contador agrupado, sin consultar ni serializar la bandeja."""
        with self._abrir_conexion() as con:
            no_leidas = self._repositorio.contar_no_leidas(con, usuario["google_id"])
        return {"no_leidas": no_leidas}

    # CU-012: Recupera la bandeja de notificaciones del usuario autenticado.
    def listar_notificaciones(
        self, usuario: dict[str, Any], solo_no_leidas: bool,
        cursor: str | None = None, limite: int = 200,
    ) -> dict[str, Any]:
        if not 1 <= limite <= 200:
            raise ValueError("El límite debe estar entre 1 y 200.")
        posicion = leer_cursor_notificaciones(cursor)
        with self._abrir_conexion() as con:
            no_leidas, filas = self._repositorio.listar_notificaciones(
                con, usuario["google_id"], solo_no_leidas,
                cursor=posicion, limite=limite,
            )
        hay_mas = len(filas) > limite
        pagina = [dict(fila) for fila in filas[:limite]]
        for notificacion in pagina:
            if not notificacion.get("chat_conversacion_id"):
                vista_previa = _resumir_vista_previa_chat(
                    notificacion.get("vista_previa"),
                )
                notificacion["vista_previa"] = vista_previa
                notificacion["cantidad_agrupada"] = int(
                    notificacion.get("cantidad_agrupada") or 1
                )
                notificacion["cantidad_no_leidas"] = int(
                    notificacion.get("cantidad_no_leidas") or 0
                )
        siguiente = (
            crear_cursor_notificaciones(pagina[-1]["creado"], pagina[-1]["id"])
            if hay_mas and pagina else None
        )
        return {
            "no_leidas": no_leidas,
            "notificaciones": pagina,
            "siguiente_cursor": siguiente,
        }

    def marcar_todas_leidas(self, usuario: dict[str, Any]) -> dict[str, Any]:
        with self._abrir_conexion() as con:
            actualizadas = self._repositorio.marcar_todas_leidas(con, usuario["google_id"])
        return {"ok": True, "actualizadas": actualizadas}

    def marcar_leida(self, notificacion_id: str, usuario: dict[str, Any]) -> bool:
        with self._abrir_conexion() as con:
            return self._repositorio.marcar_leida(
                con, notificacion_id, usuario["google_id"],
            )

    def eliminar_todas(self, usuario: dict[str, Any]) -> dict[str, Any]:
        with self._abrir_conexion() as con:
            eliminadas = self._repositorio.eliminar_todas(con, usuario["google_id"])
        return {"ok": True, "eliminadas": eliminadas}

    def eliminar_una(self, notificacion_id: str, usuario: dict[str, Any]) -> bool:
        with self._abrir_conexion() as con:
            return self._repositorio.eliminar_una(
                con, notificacion_id, usuario["google_id"],
            )

    def listar_actividades(self, limite: int, usuario: dict[str, Any]) -> dict[str, Any]:
        with self._abrir_conexion() as con:
            filas = self._repositorio.iterar_actividades(
                con, usuario["google_id"], tamano_pagina=50,
            )
            actividades = [dict(fila) for fila in islice(filas, limite)]
        return {"actividades": actividades}

    def eliminar_actividades(self, usuario: dict[str, Any]) -> dict[str, Any]:
        with self._abrir_conexion() as con:
            eliminadas = self._repositorio.eliminar_actividades(con, usuario["google_id"])
        return {"ok": True, "eliminadas": eliminadas}


def _resumir_vista_previa_chat(contenido: str | None) -> str:
    """Convierte texto, archivos y ubicaciones en una vista previa breve y segura."""
    from modulos.mensajeria.formato_adjuntos import resumir_contenido_adjunto

    resumen = resumir_contenido_adjunto(contenido)
    if isinstance(resumen, str):
        import re

        respuesta_citada = re.match(
            r"^↪ ([^:\n]{1,80}): ([^\n]{1,120})\n\n([\s\S]+)$",
            resumen,
        )
        if respuesta_citada:
            resumen = respuesta_citada.group(3)
    resumen = " ".join(str(resumen or "").replace("\r", " ").replace("\n", " ").split())
    caracteres = list(resumen)
    if len(caracteres) > 150:
        return "".join(caracteres[:147]) + "…"
    return resumen


def _ahora_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def registrar_push_token(body: PushTokenBody, usuario: dict[str, Any]) -> None:
    GestorBandejaNotificaciones().registrar_push_token(body, usuario)


def dar_de_baja_push_token(body: PushTokenBajaBody, usuario: dict[str, Any]) -> None:
    GestorBandejaNotificaciones().dar_de_baja_push_token(body, usuario)


def listar_notificaciones(
    usuario: dict[str, Any], solo_no_leidas: bool,
    cursor: str | None = None, limite: int = 200,
) -> dict[str, Any]:
    return GestorBandejaNotificaciones().listar_notificaciones(
        usuario, solo_no_leidas, cursor, limite,
    )


def marcar_todas_leidas(usuario: dict[str, Any]) -> dict[str, Any]:
    return GestorBandejaNotificaciones().marcar_todas_leidas(usuario)


def marcar_leida(notificacion_id: str, usuario: dict[str, Any]) -> bool:
    return GestorBandejaNotificaciones().marcar_leida(notificacion_id, usuario)


def eliminar_todas(usuario: dict[str, Any]) -> dict[str, Any]:
    return GestorBandejaNotificaciones().eliminar_todas(usuario)


def eliminar_una(notificacion_id: str, usuario: dict[str, Any]) -> bool:
    return GestorBandejaNotificaciones().eliminar_una(notificacion_id, usuario)


def listar_actividades(limite: int, usuario: dict[str, Any]) -> dict[str, Any]:
    return GestorBandejaNotificaciones().listar_actividades(limite, usuario)


def eliminar_actividades(usuario: dict[str, Any]) -> dict[str, Any]:
    return GestorBandejaNotificaciones().eliminar_actividades(usuario)
