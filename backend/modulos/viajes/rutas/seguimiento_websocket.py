# Archivo: backend/modulos/viajes/rutas/seguimiento_websocket.py
"""Transporte WebSocket del seguimiento de ubicación de viajes."""
from __future__ import annotations

import asyncio
import time

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from fastapi.exceptions import HTTPException

from modulos.identidad.api import (
    autenticar_usuario_por_token, autenticar_websocket,
    exigir_limite_eventos_websocket, exigir_limite_identificador,
)
from modulos.viajes.modelos import PosicionGPSBody
from modulos.viajes.casos_uso.seguimiento import (
    ErrorSeguimiento, actualizar_ubicacion_viaje, obtener_seguimiento,
    obtener_viaje_autorizado,
)
from modulos.viajes.utilidades import ahora_iso


def crear_router(usuario_actual=None) -> APIRouter:
    router = APIRouter()

    @router.websocket("/ws/viajes/{viaje_id}/ubicacion")
    async def websocket_ubicacion_viaje(websocket: WebSocket, viaje_id: str):
        await websocket.accept()
        usuario = await _autenticar(websocket)
        if usuario:
            await _atender_sesion(websocket, viaje_id, usuario)

    return router


async def _autenticar(websocket: WebSocket) -> dict | None:
    """Valida token y usuario con el mismo contrato que el canal de chat."""
    return await autenticar_websocket(websocket, _resolver_token)

def _resolver_token(token: str) -> tuple[dict | None, str | None]:
    """Reutiliza la autenticación central, incluida la revocación de sesiones."""
    return autenticar_usuario_por_token(token)


async def _atender_sesion(websocket: WebSocket, viaje_id: str, usuario: dict) -> None:
    try:
        await asyncio.to_thread(
            exigir_limite_identificador,
            "websocket_seguimiento_conexiones", usuario["google_id"], 20, 60,
        )
        viaje = await asyncio.to_thread(obtener_viaje_autorizado, viaje_id, usuario)
        if _viaje_cerrado(viaje):
            await _informar_finalizacion(websocket, viaje["estado"])
            return
        es_conductor = viaje["conductor_id"] == usuario["google_id"]
        await websocket.send_json({"type": "auth", "role": "conductor" if es_conductor else "pasajero"})
        if es_conductor:
            await _escuchar_conductor(websocket, viaje_id, usuario)
        else:
            await _emitir_a_pasajero(websocket, viaje_id, usuario)
    except HTTPException as error:
        if error.status_code == 429:
            await _cerrar(websocket, 4429, "Demasiadas conexiones de seguimiento")
            return
        await _informar_error(websocket, error)
    except WebSocketDisconnect:
        return
    except ErrorSeguimiento as error:
        await _informar_error(websocket, error)
    except (ValueError, TypeError):
        await _cerrar(websocket, 4400, "Mensaje inválido")
    except Exception:
        await _cerrar(websocket, 1011, "Error interno del canal de seguimiento")


def _viaje_cerrado(viaje: dict) -> bool:
    return viaje["estado"] in ("cancelado", "finalizado")


async def _informar_finalizacion(websocket: WebSocket, estado: str) -> None:
    await websocket.send_json({"type": "finalizado", "estado_viaje": estado})
    await _cerrar(websocket, 1000, "Viaje finalizado")


async def _escuchar_conductor(websocket: WebSocket, viaje_id: str, usuario: dict) -> None:
    proxima_revalidacion = time.monotonic() + 60
    while True:
        try:
            mensaje = await asyncio.wait_for(websocket.receive_json(), timeout=60)
        except asyncio.TimeoutError:
            if not await _revalidar_sesion(websocket, viaje_id, usuario):
                return
            proxima_revalidacion = time.monotonic() + 60
            continue

        if time.monotonic() >= proxima_revalidacion:
            if not await _revalidar_sesion(websocket, viaje_id, usuario):
                return
            proxima_revalidacion = time.monotonic() + 60

        try:
            await asyncio.to_thread(
                exigir_limite_eventos_websocket,
                "websocket_seguimiento_eventos", usuario["google_id"], 90, 60,
            )
        except HTTPException:
            await _cerrar(websocket, 4429, "Alcanzaste el límite de actividad GPS")
            return

        if not isinstance(mensaje, dict):
            continue
        if mensaje.get("type") == "ping":
            await _responder_ping(websocket)
            continue
        await _procesar_posicion_conductor(websocket, viaje_id, usuario, mensaje)


async def _responder_ping(websocket: WebSocket) -> None:
    await websocket.send_json({"type": "pong", "timestamp": ahora_iso()})


async def _procesar_posicion_conductor(
    websocket: WebSocket, viaje_id: str, usuario: dict, mensaje: dict
) -> None:
    body = _crear_posicion(mensaje)
    if not body:
        await websocket.send_json({"type": "error", "message": "La posición GPS no es válida."})
        return
    respuesta = await asyncio.to_thread(
        actualizar_ubicacion_viaje, viaje_id, body, usuario
    )
    await _confirmar_posicion(websocket, mensaje, respuesta)


def _crear_posicion(mensaje: dict) -> PosicionGPSBody | None:
    try:
        return PosicionGPSBody(
            latitud=mensaje.get("lat", mensaje.get("latitud")),
            longitud=mensaje.get("lng", mensaje.get("longitud")),
            rumbo=mensaje.get("heading", mensaje.get("rumbo")),
            velocidad=mensaje.get("speed", mensaje.get("velocidad")),
            precision_m=mensaje.get("precision_m"),
        )
    except Exception:
        return None


async def _confirmar_posicion(
    websocket: WebSocket, mensaje: dict, respuesta: dict
) -> None:
    await websocket.send_json({
        "type": "ack",
        "timestamp": mensaje.get("timestamp") or respuesta.get("actualizado"),
        "actualizado": respuesta.get("actualizado"),
    })


async def _emitir_a_pasajero(
    websocket: WebSocket, viaje_id: str, usuario: dict
) -> None:
    ultimo_actualizado = None
    proxima_revalidacion = time.monotonic() + 60
    while True:
        await asyncio.sleep(2.5)
        if time.monotonic() >= proxima_revalidacion:
            if not await _revalidar_sesion(websocket, viaje_id, usuario):
                return
            proxima_revalidacion = time.monotonic() + 60
        estado = await asyncio.to_thread(obtener_seguimiento, viaje_id, usuario)
        if estado["estado_viaje"] in ("cancelado", "finalizado"):
            await _informar_finalizacion(websocket, estado["estado_viaje"])
            return
        if estado.get("actualizado") != ultimo_actualizado:
            await websocket.send_json({"type": "ubicacion", "data": estado})
            ultimo_actualizado = estado.get("actualizado")


async def _revalidar_sesion(
    websocket: WebSocket, viaje_id: str, usuario: dict,
) -> bool:
    """Revalida expiración, revocación y acceso actual al viaje cada 60 segundos."""
    token = usuario.get("_token_websocket")
    if not isinstance(token, str) or not token:
        await _cerrar(websocket, 4401, "Falta token para revalidar la sesión")
        return False

    try:
        actual, motivo = await asyncio.to_thread(_resolver_token, token)
    except Exception:
        actual, motivo = None, "No se pudo validar la sesión"
    if motivo or not isinstance(actual, dict):
        await _cerrar(websocket, 4401, motivo or "La sesión ya no es válida")
        return False
    if actual.get("google_id") != usuario.get("google_id"):
        await _cerrar(websocket, 4401, "La sesión cambió de usuario")
        return False

    try:
        viaje = await asyncio.to_thread(obtener_viaje_autorizado, viaje_id, actual)
    except (HTTPException, ErrorSeguimiento) as error:
        await _informar_error(websocket, error)
        return False
    except Exception:
        await _cerrar(websocket, 1011, "No se pudo revalidar el acceso al viaje")
        return False

    if _viaje_cerrado(viaje):
        await _informar_finalizacion(websocket, viaje["estado"])
        return False
    return True


async def _informar_error(websocket: WebSocket, error: Exception) -> None:
    codigo = error.status_code if isinstance(error, HTTPException) else error.codigo
    detalle = error.detail if isinstance(error, HTTPException) else error.mensaje
    await websocket.send_json({"type": "error", "message": detalle})
    await _cerrar(websocket, 4403 if codigo == 403 else 4404, detalle)


async def _cerrar(websocket: WebSocket, codigo: int, motivo: str) -> None:
    try:
        await websocket.close(code=codigo, reason=motivo)
    except RuntimeError:
        return
