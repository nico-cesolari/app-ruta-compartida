# Archivo: backend/modulos/mensajeria/pubsub.py
"""Transporte PostgreSQL LISTEN/NOTIFY para eventos de chat entre instancias."""
from __future__ import annotations

import asyncio
import json
import logging
import os
import uuid
from typing import Any
from urllib.parse import urlsplit

from compartido.persistencia import (
    APP_ENV,
    DATABASE_URL,
    SUPABASE_DB_URL,
    usa_postgres,
)
from compartido.postgres import normalizar_url_postgres_tls
from compartido.pools import maximo_pool_por_proceso
from modulos.mensajeria.tiempo_real import hub_chat

_LOG = logging.getLogger("ruta.chat.pubsub")
_CANAL = "ruta_compartida_chat"
_ID_INSTANCIA = uuid.uuid4().hex
_MAX_PAYLOAD_BYTES = 7_800
_TIMEOUT_CONFIRMACION_SEGUNDOS = 3
_POOL = None
_CONFIRMACIONES: dict[str, asyncio.Future] = {}


def _dsn_postgres() -> str | None:
    """Obtiene una conexión persistente compatible con LISTEN/NOTIFY."""
    dedicado = (os.getenv("CHAT_PUBSUB_DATABASE_URL") or "").strip()
    url = dedicado or str(DATABASE_URL or SUPABASE_DB_URL or "").strip()
    if not url:
        return None
    url = normalizar_url_postgres_tls(
        url,
        permitir_tls_local_sin_cifrar=(APP_ENV == "test"),
    )
    try:
        if urlsplit(url).port == 6543:
            return None
    except ValueError:
        return None
    return url


def _requiere_pubsub() -> bool:
    try:
        return int(os.getenv("WEB_CONCURRENCY", "1")) > 1
    except (TypeError, ValueError):
        return True


def _crear_pool_publicador(dsn: str):
    """Mantiene conexiones reutilizables para ráfagas de eventos del chat."""
    from psycopg_pool import ConnectionPool

    maximo = maximo_pool_por_proceso(
        os.getenv("CHAT_PUBSUB_POOL_MAX_SIZE", "1"),
        os.getenv("CHAT_PUBSUB_POOL_MAX_TOTAL", "1"),
        os.getenv("WEB_CONCURRENCY", "1"),
        "CHAT_PUBSUB_POOL",
    )
    pool = ConnectionPool(
        conninfo=dsn, min_size=0, max_size=maximo, timeout=5,
        kwargs={
            "connect_timeout": 5,
            "application_name": "ruta-compartida-chat-publisher",
        },
        open=False,
        name="ruta-compartida-chat-pubsub",
    )
    try:
        pool.open(wait=True)
    except Exception:
        pool.close()
        raise
    return pool


def _publicar_en_postgres(mensaje: dict[str, Any]) -> None:
    """Publica un evento pequeño mediante una conexión reutilizable."""
    payload = json.dumps(
        {"origen": _ID_INSTANCIA, **mensaje},
        ensure_ascii=False, separators=(",", ":"),
    )
    if len(payload.encode("utf-8")) > _MAX_PAYLOAD_BYTES:
        _LOG.warning("Se descartó un evento de chat demasiado grande para NOTIFY.")
        return
    pool = _POOL
    if pool is None:
        return
    with pool.connection() as con:
        con.execute("SELECT pg_notify(%s, %s)", (_CANAL, payload))


def _resolver_confirmacion(mensaje: dict[str, Any]) -> None:
    """Completa el ACK del publicador también cuando la entrega fue negativa."""
    if mensaje.get("modo") != "ack" or mensaje.get("destino") != _ID_INSTANCIA:
        return
    solicitud_id = mensaje.get("solicitud_id")
    if not isinstance(solicitud_id, str):
        return
    futuro = _CONFIRMACIONES.get(solicitud_id)
    if futuro is not None and not futuro.done():
        futuro.set_result(mensaje.get("entregado") is True)


def _crear_publicador():
    async def publicar(mensaje: dict[str, Any]) -> bool:
        if mensaje.get("modo") != "usuario":
            await asyncio.to_thread(_publicar_en_postgres, mensaje)
            return False

        solicitud_id = uuid.uuid4().hex
        confirmacion = asyncio.get_running_loop().create_future()
        _CONFIRMACIONES[solicitud_id] = confirmacion
        try:
            await asyncio.to_thread(
                _publicar_en_postgres,
                {**mensaje, "solicitud_id": solicitud_id},
            )
            try:
                return bool(await asyncio.wait_for(
                    confirmacion, timeout=_TIMEOUT_CONFIRMACION_SEGUNDOS,
                ))
            except asyncio.TimeoutError:
                return False
        finally:
            _CONFIRMACIONES.pop(solicitud_id, None)

    return publicar


async def _responder_confirmacion(mensaje: dict[str, Any], entregado: bool) -> None:
    origen = mensaje.get("origen")
    solicitud_id = mensaje.get("solicitud_id")
    if not isinstance(origen, str) or not isinstance(solicitud_id, str):
        return
    await asyncio.to_thread(
        _publicar_en_postgres,
        {
            "modo": "ack", "destino": origen,
            "solicitud_id": solicitud_id, "entregado": bool(entregado),
        },
    )


async def _escuchar_eventos_chat(
    dsn: str,
    primera_conexion: asyncio.Event,
) -> None:
    """Escucha eventos y confirma al proceso emisor las entregas remotas."""
    import psycopg

    while True:
        try:
            async with await psycopg.AsyncConnection.connect(
                dsn, autocommit=True, connect_timeout=5,
                application_name="ruta-compartida-chat-listener",
            ) as listener:
                await listener.execute(f"LISTEN {_CANAL}")
                primera_conexion.set()
                _LOG.info("Canal compartido de eventos de chat conectado.")
                async for notificacion in listener.notifies():
                    try:
                        mensaje = json.loads(notificacion.payload)
                    except (TypeError, ValueError):
                        _LOG.warning("Se ignoró una notificación de chat con formato inválido.")
                        continue
                    if not isinstance(mensaje, dict):
                        continue

                    if mensaje.get("modo") == "ack":
                        _resolver_confirmacion(mensaje)
                        continue

                    if mensaje.get("origen") == _ID_INSTANCIA:
                        continue
                    try:
                        if mensaje.get("modo") == "usuario":
                            entregado = await hub_chat.entregar_evento_remoto(mensaje)
                            await _responder_confirmacion(mensaje, entregado)
                        else:
                            await hub_chat.entregar_evento_remoto(mensaje)
                    except Exception:
                        _LOG.exception("No se pudo entregar un evento remoto de chat.")
                        if mensaje.get("modo") == "usuario":
                            try:
                                await _responder_confirmacion(mensaje, False)
                            except Exception:
                                _LOG.exception("No se pudo confirmar el fallo de entrega remota.")
        except asyncio.CancelledError:
            raise
        except Exception:
            _LOG.exception("Se perdió la escucha PostgreSQL de eventos de chat; se reintentará.")
            await asyncio.sleep(2)


async def _cerrar_pool_publicador() -> None:
    global _POOL
    pool = _POOL
    _POOL = None
    if pool is not None:
        await asyncio.to_thread(pool.close)


async def iniciar_pubsub_chat() -> asyncio.Task | None:
    """Activa el bus y espera LISTEN antes de aceptar tráfico HTTP."""
    global _POOL
    if not usa_postgres or APP_ENV in {"test"}:
        return None
    dsn = _dsn_postgres()
    if dsn is None:
        mensaje = (
            "El bus de chat requiere CHAT_PUBSUB_DATABASE_URL directo o de sesión "
            "(puerto 5432); no se admite Transaction Pooler (6543)."
        )
        if _requiere_pubsub():
            raise RuntimeError(mensaje)
        _LOG.warning("%s Se mantiene la instancia en un solo worker.", mensaje)
        return None
    try:
        _POOL = await asyncio.to_thread(_crear_pool_publicador, dsn)
    except Exception as error:
        _POOL = None
        if _requiere_pubsub():
            raise RuntimeError(
                "No se pudo abrir el pool PostgreSQL del bus de chat; "
                "no se iniciará la API con varios workers."
            ) from error
        _LOG.exception(
            "No se pudo abrir el pool de publicación del chat; "
            "se mantiene el hub local y el sondeo HTTP."
        )
        return None
    hub_chat.configurar_publicador(_crear_publicador())
    primera_conexion = asyncio.Event()
    tarea = asyncio.create_task(_escuchar_eventos_chat(dsn, primera_conexion))
    try:
        await asyncio.wait_for(primera_conexion.wait(), timeout=12)
    except asyncio.TimeoutError as error:
        if _requiere_pubsub():
            await detener_pubsub_chat(tarea)
            raise RuntimeError(
                "El listener PostgreSQL del chat no logró conectarse; "
                "no se iniciará la API con varios workers."
            ) from error
        _LOG.warning(
            "El listener compartido del chat aún no conecta; "
            "continuará reintentando y el polling HTTP queda como respaldo."
        )
    return tarea


async def detener_pubsub_chat(tarea: asyncio.Task | None) -> None:
    """Detiene la escucha y el pool antes de finalizar el proceso API."""
    hub_chat.configurar_publicador(None)
    for futuro in _CONFIRMACIONES.values():
        if not futuro.done():
            futuro.set_result(False)
    _CONFIRMACIONES.clear()
    if tarea is not None:
        tarea.cancel()
        try:
            await tarea
        except asyncio.CancelledError:
            pass
    await _cerrar_pool_publicador()
