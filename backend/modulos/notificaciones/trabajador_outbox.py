# Archivo: backend/modulos/notificaciones/trabajador_outbox.py
"""Worker durable con entrega at-least-once de notificaciones push.

Si Expo acepta un mensaje y el proceso cae antes de confirmar la entrega,
puede repetirse al recuperar el evento; el proveedor no ofrece idempotencia.
"""
from __future__ import annotations

import hashlib
import json
import logging
import os
import threading
import time
from datetime import datetime, timedelta, timezone

import push
from compartido.persistencia import conexion
from .persistencia import outbox as repositorio_outbox

_INTERVALO_SEGUNDOS = 5
_INTERVALO_LIMPIEZA_SEGUNDOS = 3600
_LOTES_LIMPIEZA_MAXIMOS = 5
_LOG = logging.getLogger("ruta.notificaciones.outbox")
_LOCK_LIMPIEZA = threading.Lock()
_LOCK_CICLO_VIDA = threading.Lock()
_ULTIMA_LIMPIEZA = 0.0
_detener = threading.Event()
_hilos: list[threading.Thread] = []


def _hash_token(token: str) -> str:
    """Identifica un destino sin persistir el token de Expo."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _normalizar_tokens(tokens) -> dict[str, str]:
    """Elimina destinos vacíos y duplicados sin alterar el token válido enviado a Expo."""
    normalizados = {}
    if tokens is None:
        return normalizados
    if isinstance(tokens, str):
        tokens = (tokens,)
    for token in tokens:
        if not isinstance(token, str):
            continue
        limpio = token.strip()
        if limpio:
            normalizados.setdefault(_hash_token(limpio), limpio)
    return normalizados


def _registrar_fallo_evento(evento: dict, error: Exception | str) -> None:
    mensaje = str(error)[:1000]
    _LOG.warning("Falló entrega push %s: %s", evento["id"], mensaje)
    with conexion() as con:
        repositorio_outbox.registrar_fallo(
            con, evento["id"], evento["intentos"], mensaje,
            reclamo_id=evento["reclamo_id"],
        )


def procesar_uno() -> bool:
    """Procesa una notificación y confirma durablemente cada lote de dispositivos."""
    with conexion() as con:
        evento = repositorio_outbox.reclamar_siguiente(con)
    if evento is None:
        return False

    inicio_procesamiento = time.perf_counter()
    enviados_totales = 0
    invalidos_totales = 0
    fallos_totales = 0
    try:
        tokens = push.obtener_tokens_usuario(evento["usuario_id"])
        tokens_por_hash = _normalizar_tokens(tokens)
        destinos_totales = len(tokens_por_hash)
        ahora = datetime.now(timezone.utc).isoformat()
        with conexion() as con:
            vigente = repositorio_outbox.renovar_reclamo(
                con, evento["id"], evento["reclamo_id"],
            )
            if not vigente:
                raise RuntimeError(
                    "El worker perdió el reclamo antes de preparar los destinos."
                )
            repositorio_outbox.registrar_dispositivos(
                con, evento["id"], list(tokens_por_hash), ahora,
            )
            pendientes = repositorio_outbox.listar_dispositivos_pendientes(
                con, evento["id"],
            )
            ausentes = [
                (token_hash, "descartada", "El dispositivo ya no está registrado.")
                for token_hash in pendientes if token_hash not in tokens_por_hash
            ]
            repositorio_outbox.actualizar_dispositivos(
                con, evento["id"], ausentes, ahora,
                reclamo_id=evento["reclamo_id"],
            )

        tokens_pendientes = [
            tokens_por_hash[token_hash]
            for token_hash in pendientes if token_hash in tokens_por_hash
        ]

        def renovar_lease() -> None:
            with conexion() as con:
                vigente = repositorio_outbox.renovar_reclamo(
                    con, evento["id"], evento["reclamo_id"],
                )
            if not vigente:
                raise RuntimeError(
                    "El worker perdió el reclamo de esta notificación."
                )

        errores_dispositivos: list[str] = []
        for resultado in push.iterar_resultados_lotes(
            tokens_pendientes,
            evento["titulo"],
            evento["cuerpo"],
            evento["datos"],
            antes_de_enviar=renovar_lease,
        ):
            enviados_totales += len(resultado["enviados"])
            invalidos_totales += len(resultado["invalidos"])
            fallos_totales += len(resultado["fallos"])
            errores_dispositivos.extend(
                str(fallo.get("mensaje", "Error de Expo"))[:250]
                for fallo in resultado["fallos"]
            )
            fecha_resultado = datetime.now(timezone.utc).isoformat()
            cambios = [
                (_hash_token(token), "enviada", None)
                for token in resultado["enviados"]
            ]
            cambios.extend(
                (_hash_token(token), "descartada", None)
                for token in resultado["invalidos"]
            )
            cambios.extend(
                (
                    _hash_token(str(fallo["token"])),
                    "pendiente",
                    str(fallo.get("mensaje", "Error de Expo"))[:250],
                )
                for fallo in resultado["fallos"]
                if fallo.get("token")
            )
            with conexion() as con:
                repositorio_outbox.actualizar_dispositivos(
                    con, evento["id"], cambios, fecha_resultado,
                    reclamo_id=evento["reclamo_id"],
                )

        with conexion() as con:
            pendientes_restantes = repositorio_outbox.contar_dispositivos_pendientes(
                con, evento["id"],
            )
            if pendientes_restantes:
                detalle = "; ".join(errores_dispositivos[:3])
                mensaje = (
                    f"Expo rechazó {pendientes_restantes} entrega(s); "
                    "se reintentará solo en los dispositivos pendientes."
                )
                if detalle:
                    mensaje += " " + detalle
                repositorio_outbox.registrar_fallo(
                    con, evento["id"], evento["intentos"], mensaje,
                    reclamo_id=evento["reclamo_id"],
                )
                estado_final = "reintentando"
            else:
                repositorio_outbox.marcar_enviada(
                    con, evento["id"], datetime.now(timezone.utc).isoformat(),
                    reclamo_id=evento["reclamo_id"],
                )
                estado_final = "enviada"

        _LOG.info(json.dumps({
            "event": "outbox_delivery",
            "event_id": evento["id"],
            "attempt": evento["intentos"],
            "status": estado_final,
            "destinations": destinos_totales,
            "accepted": enviados_totales,
            "invalid": invalidos_totales,
            "retry": fallos_totales,
            "pending": pendientes_restantes,
            "duration_ms": round(
                (time.perf_counter() - inicio_procesamiento) * 1000, 2,
            ),
            "worker": threading.current_thread().name,
        }, ensure_ascii=False, separators=(",", ":")))
    except Exception as error:
        _registrar_fallo_evento(evento, error)
    return True


def _limpiar_outbox_si_corresponde() -> None:
    """Poda entregas exitosas una vez por hora y en lotes acotados."""
    global _ULTIMA_LIMPIEZA
    with _LOCK_LIMPIEZA:
        ahora_monotonic = time.monotonic()
        if ahora_monotonic - _ULTIMA_LIMPIEZA < _INTERVALO_LIMPIEZA_SEGUNDOS:
            return
        _ULTIMA_LIMPIEZA = ahora_monotonic

    try:
        retencion_dias = int(os.getenv("NOTIFICACIONES_OUTBOX_RETENCION_DIAS", "30"))
        if not 1 <= retencion_dias <= 3650:
            raise RuntimeError(
                "NOTIFICACIONES_OUTBOX_RETENCION_DIAS debe estar entre 1 y 3650."
            )
        antes_de = (
            datetime.now(timezone.utc) - timedelta(days=retencion_dias)
        ).isoformat()
        eliminadas = 0
        with conexion() as con:
            for _ in range(_LOTES_LIMPIEZA_MAXIMOS):
                cantidad = repositorio_outbox.limpiar_entregas_completadas(
                    con, antes_de, limite=1000,
                )
                eliminadas += cantidad
                if cantidad < 1000:
                    break
        if eliminadas:
            _LOG.info(
                "Se eliminaron %s entregas push con más de %s días de antigüedad.",
                eliminadas, retencion_dias,
            )
    except Exception:
        with _LOCK_LIMPIEZA:
            _ULTIMA_LIMPIEZA = time.monotonic() - (
                _INTERVALO_LIMPIEZA_SEGUNDOS - 60
            )
        _LOG.exception(
            "No se pudo ejecutar la limpieza de la outbox; se reintentará en un minuto."
        )


def _ejecutar() -> None:
    """Drena la cola y ejecuta mantenimiento acotado sin bloquear el apagado."""
    while not _detener.is_set():
        try:
            _limpiar_outbox_si_corresponde()
            if procesar_uno():
                continue
        except Exception:
            _LOG.exception("Error inesperado en el worker de notificaciones outbox")
        _detener.wait(_INTERVALO_SEGUNDOS)


def _cantidad_workers_outbox() -> int:
    """Valida el paralelismo del worker fuera del proceso HTTP."""
    try:
        cantidad = int(os.getenv("NOTIFICACIONES_OUTBOX_CONCURRENCIA", "2"))
    except (TypeError, ValueError) as error:
        raise RuntimeError(
            "NOTIFICACIONES_OUTBOX_CONCURRENCIA debe ser un entero."
        ) from error
    if not 1 <= cantidad <= 8:
        raise RuntimeError(
            "NOTIFICACIONES_OUTBOX_CONCURRENCIA debe estar entre 1 y 8."
        )
    return cantidad


def iniciar_worker_outbox() -> None:
    """Arranca un conjunto acotado de consumidores en el proceso worker."""
    global _hilos
    # El ciclo de vida puede ser invocado por hooks de arranque concurrentes.
    # Serializarlo evita crear dos grupos de consumidores sobre la misma cola.
    with _LOCK_CICLO_VIDA:
        if any(hilo.is_alive() for hilo in _hilos):
            return
        _hilos = []
        _detener.clear()
        for indice in range(_cantidad_workers_outbox()):
            hilo = threading.Thread(
                target=_ejecutar,
                name=f"notificaciones-outbox-{indice + 1}",
                daemon=True,
            )
            _hilos.append(hilo)
            hilo.start()


def detener_worker_outbox() -> None:
    """Solicita el cierre y espera a todos los consumidores con un plazo global."""
    global _hilos
    with _LOCK_CICLO_VIDA:
        _detener.set()
        limite = time.monotonic() + 15
        for hilo in _hilos:
            hilo.join(timeout=max(0, limite - time.monotonic()))
        _hilos = [hilo for hilo in _hilos if hilo.is_alive()]
