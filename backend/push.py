# Archivo: backend/push.py
# para que sirve? Entrega notificaciones push a dispositivos registrados.
# que hace? Consulta tokens Expo, envía lotes y propaga errores al worker outbox.
"""Adaptador síncrono de entrega de notificaciones mediante Expo Push Service."""
from __future__ import annotations

import json
import logging
import os
import urllib.request
from collections.abc import Callable, Iterator
from typing import Any

from compartido.persistencia import conexion

_LOG = logging.getLogger("ruta.push")
_EXPO_URL = "https://exp.host/--/api/v2/push/send"
_TAMANO_LOTE = 100
_MAX_BYTES_RESPUESTA_EXPO = 512 * 1024


def enviar_a_usuario_sincrono(
    usuario_id: str,
    titulo: str,
    cuerpo: str,
    datos: dict[str, Any] | None = None,
) -> None:
    """Envía a todos los dispositivos; conserva la interfaz histórica."""
    tokens = _obtener_tokens(usuario_id)
    fallos: list[dict[str, str]] = []
    for resultado in iterar_resultados_lotes(tokens, titulo, cuerpo, datos):
        fallos.extend(
            {"mensaje": fallo["mensaje"]}
            for fallo in resultado["fallos"]
        )
    if fallos:
        raise RuntimeError(
            "Expo rechazó uno o más mensajes: "
            + json.dumps(fallos[:3], ensure_ascii=False)
        )


def iterar_resultados_lotes(
    tokens: list[str],
    titulo: str,
    cuerpo: str,
    datos: dict[str, Any] | None = None,
    *,
    antes_de_enviar: Callable[[], None] | None = None,
) -> Iterator[dict[str, Any]]:
    """Entrega resultados por lote para poder confirmar cada uno durablemente.

    Los tokens exitosos nunca vuelven a aparecer en lotes posteriores de esta
    iteración. El worker persiste los éxitos antes de solicitar el siguiente
    lote, por lo que un fallo posterior no obliga a reenviarlos.
    """
    tokens_unicos = list(dict.fromkeys(token for token in tokens if token))
    for inicio in range(0, len(tokens_unicos), _TAMANO_LOTE):
        grupo = tokens_unicos[inicio:inicio + _TAMANO_LOTE]
        if antes_de_enviar is not None:
            antes_de_enviar()
        tickets = _enviar_lote(grupo, titulo, cuerpo, datos or {})
        enviados: list[str] = []
        invalidos: list[str] = []
        fallos: list[dict[str, str]] = []
        for token, ticket in zip(grupo, tickets, strict=True):
            if isinstance(ticket, dict) and ticket.get("status") == "ok":
                enviados.append(token)
                continue
            detalles = ticket.get("details") if isinstance(ticket, dict) else None
            error = detalles.get("error") if isinstance(detalles, dict) else None
            if error == "DeviceNotRegistered":
                invalidos.append(token)
                continue
            mensaje = (
                ticket.get("message", "Expo devolvió un ticket inválido.")
                if isinstance(ticket, dict)
                else "Expo devolvió un ticket inválido."
            )
            fallos.append({"token": token, "mensaje": str(mensaje)[:250]})
        _eliminar_tokens_invalidos(invalidos)
        yield {
            "enviados": enviados,
            "invalidos": invalidos,
            "fallos": fallos,
        }


def obtener_tokens_usuario(usuario_id: str) -> list[str]:
    """Expone los tokens activos al worker sin abrir una conexión durante el envío."""
    return _obtener_tokens(usuario_id)


def push_remoto_habilitado() -> bool:
    """Indica si el entorno permite despachar notificaciones remotas por Expo."""
    configuracion = os.getenv("RUTA_COMPARTIDA_PUSH_HABILITADO")
    if configuracion is not None:
        return configuracion.strip().lower() in {"1", "true", "yes", "si", "sí", "on"}
    entorno = os.getenv("APP_ENV", "development").strip().lower()
    return entorno in {"development", "dev", "test", "testing", "local"}


def _obtener_tokens(usuario_id: str) -> list[str]:
    """Obtiene los dispositivos activos sin mantener abierta la conexión al enviar."""
    if not push_remoto_habilitado():
        return []
    with conexion() as con:
        filas = con.execute(
            "SELECT token FROM tokens_push WHERE usuario_id = ?",
            (usuario_id,),
        ).fetchall()
    return [str(fila["token"]) for fila in filas]


def _enviar_lote(
    tokens: list[str], titulo: str, cuerpo: str, datos: dict[str, Any],
) -> list[dict[str, Any]]:
    """Envía hasta cien mensajes, el máximo admitido por cada petición Expo."""
    mensajes = [
        {
            "to": token,
            "title": titulo,
            "body": cuerpo,
            "data": datos,
            "sound": "default",
            "channelId": "default",
            "priority": "high",
        }
        for token in tokens
    ]
    cabeceras = {
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    acceso = os.getenv("EXPO_ACCESS_TOKEN")
    if acceso:
        cabeceras["Authorization"] = "Bearer " + acceso

    request = urllib.request.Request(
        _EXPO_URL,
        data=json.dumps(mensajes).encode("utf-8"),
        headers=cabeceras,
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=10) as respuesta:
        cuerpo_respuesta = respuesta.read(_MAX_BYTES_RESPUESTA_EXPO + 1)

    if len(cuerpo_respuesta) > _MAX_BYTES_RESPUESTA_EXPO:
        raise RuntimeError("Expo devolvió una respuesta demasiado grande.")
    try:
        resultado = json.loads(cuerpo_respuesta.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise RuntimeError("Expo devolvió una respuesta JSON inválida.") from error

    if not isinstance(resultado, dict):
        raise RuntimeError("Expo devolvió un formato de respuesta inválido.")
    tickets = resultado.get("data")
    if not isinstance(tickets, list) or len(tickets) != len(tokens):
        raise RuntimeError("Expo devolvió una cantidad inesperada de tickets.")
    return tickets


def _eliminar_tokens_invalidos(tokens: list[str]) -> None:
    """Retira tokens que Expo confirmó que ya no pertenecen a un dispositivo."""
    if not tokens:
        return
    try:
        tokens_unicos = list(dict.fromkeys(tokens))
        with conexion() as con:
            con.executemany(
                "DELETE FROM tokens_push WHERE token = ?",
                [(token,) for token in tokens_unicos],
            )
    except Exception:
        _LOG.exception("No se pudieron eliminar tokens push vencidos.")
