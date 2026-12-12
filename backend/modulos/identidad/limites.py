# Archivo: backend/modulos/identidad/limites.py
"""Límites persistentes y distribuidos para operaciones sensibles de identidad."""
from __future__ import annotations

import hashlib
import hmac
import ipaddress
import math
import os
import threading
import time
from collections import OrderedDict
from ipaddress import IPv4Address, IPv6Address, IPv4Network, IPv6Network

from fastapi import HTTPException, Request

from compartido.origen_http import (
    cargar_redes_proxy,
    es_proxy_confiable as _ip_es_proxy_confiable,
    resolver_ip_origen,
)
from compartido.persistencia import bloquear_recurso, conexion
from modulos.identidad.configuracion import JWT_SECRET
from modulos.identidad.servicios import normalizar_email

_INTERVALO_LIMPIEZA_SEGUNDOS = 60 * 60
_LIMPIEZA_LOCK = threading.Lock()
_ULTIMA_LIMPIEZA_MONOTONIC: float | None = None

# Las tramas WebSocket son de alta frecuencia: no deben abrir una transacción
# SQL por cada ping o posición GPS. La admisión de conexiones sigue siendo
# distribuida en DB; este contador acotado limita el flujo dentro de cada worker.
_LIMITE_LOCAL_LOCK = threading.Lock()
_LIMITE_LOCAL_MAX_ENTRADAS = 20_000
_LIMITE_LOCAL_INTERVALO_LIMPIEZA = 60.0
_ULTIMA_LIMPIEZA_LOCAL = 0.0
_CONTADORES_LOCALES: OrderedDict[str, tuple[float, int, int]] = OrderedDict()

def _redes_proxy_confiables():
    """Carga proxies con validación estricta para las decisiones de identidad."""
    try:
        return cargar_redes_proxy(os.getenv("TRUSTED_PROXY_IPS", ""), estricto=True)
    except ValueError as error:
        raise RuntimeError(str(error)) from error


def validar_configuracion_proxy():
    """Valida redes proxy explícitas y actualiza la confianza usada por HTTP.

    En producción no se acepta una configuración vacía ni una red global:
    confiar en cualquier origen permitiría falsificar X-Forwarded-For.
    """
    global _REDES_PROXY_CONFIABLES
    redes = _redes_proxy_confiables()
    entorno = (os.getenv("APP_ENV") or "production").strip().lower()
    if entorno in {"production", "prod"} and not redes:
        raise RuntimeError(
            "TRUSTED_PROXY_IPS es obligatorio en producción. "
            "Configurá los CIDR exactos de los reverse proxies bajo tu control."
        )
    if entorno in {"production", "prod"} and any(red.prefixlen == 0 for red in redes):
        raise RuntimeError(
            "TRUSTED_PROXY_IPS contiene una red demasiado amplia. "
            "No se permite confiar en 0.0.0.0/0 ni ::/0."
        )
    _REDES_PROXY_CONFIABLES = redes
    return redes


_REDES_PROXY_CONFIABLES = _redes_proxy_confiables()


def obtener_ip_cliente(request: Request) -> str | None:
    """Resuelve la IP usando el algoritmo común y proxies validados al cargar."""
    if request.client is None:
        return None
    return resolver_ip_origen(
        request.client.host,
        request.headers.get("x-forwarded-for", ""),
        _REDES_PROXY_CONFIABLES,
    )


def _es_proxy_confiable(direccion) -> bool:
    """Mantiene el helper histórico sobre la lista estrictamente validada."""
    return _ip_es_proxy_confiable(direccion, _REDES_PROXY_CONFIABLES)


def exigir_limite_autenticacion(
    operacion: str,
    identificador: str,
    max_intentos: int,
    ventana_segundos: int,
    *,
    ip_cliente: str | None = None,
    max_intentos_ip: int | None = None,
) -> None:
    """Aplica límites por identidad e IP sobre la misma base compartida."""
    ahora = int(time.time())
    valor = identificador.strip()
    if "@" in valor:
        valor = normalizar_email(valor)
    limites = {
        _crear_clave(f"{operacion}:identidad", valor): max_intentos,
    }
    if ip_cliente and max_intentos_ip:
        limites[_crear_clave(f"{operacion}:ip", ip_cliente)] = max_intentos_ip

    _aplicar_limites(limites, ahora, ventana_segundos)


def exigir_limite_local_identificador(
    operacion: str, identificador: str, max_intentos: int, ventana_segundos: int,
) -> int | None:
    """Aplica un límite por identidad en memoria, sin I/O SQL por trama WebSocket.

    Es deliberadamente local al proceso. Las aperturas de sockets siguen
    usando exigir_limite_identificador para conservar una barrera distribuida.
    """
    global _ULTIMA_LIMPIEZA_LOCAL
    valor = str(identificador or "").strip()
    if not valor:
        return
    if max_intentos < 1 or ventana_segundos < 1:
        raise ValueError("El límite y la ventana deben ser positivos.")

    clave = _crear_clave(f"{operacion}:local", valor)
    ahora = time.monotonic()
    with _LIMITE_LOCAL_LOCK:
        actual = _CONTADORES_LOCALES.get(clave)
        if actual is None or ahora - actual[0] >= ventana_segundos:
            inicio, intentos = ahora, 1
        else:
            inicio, intentos, _ = actual
            if intentos >= max_intentos:
                restante = max(1, math.ceil(ventana_segundos - (ahora - inicio)))
                raise HTTPException(
                    status_code=429,
                    detail="Demasiada actividad en tiempo real. Esperá un momento.",
                    headers={"Retry-After": str(restante)},
                )
            intentos += 1
        _CONTADORES_LOCALES[clave] = (inicio, intentos, ventana_segundos)
        _CONTADORES_LOCALES.move_to_end(clave)
        if ahora - _ULTIMA_LIMPIEZA_LOCAL >= _LIMITE_LOCAL_INTERVALO_LIMPIEZA:
            vencidas = [
                llave for llave, (inicio, _cantidad, ventana) in _CONTADORES_LOCALES.items()
                if ahora - inicio >= ventana
            ]
            for llave in vencidas:
                _CONTADORES_LOCALES.pop(llave, None)
            _ULTIMA_LIMPIEZA_LOCAL = ahora

        while len(_CONTADORES_LOCALES) > _LIMITE_LOCAL_MAX_ENTRADAS:
            _CONTADORES_LOCALES.popitem(last=False)

    return intentos


def exigir_limite_eventos_websocket(
    operacion: str, identificador: str, max_intentos: int, ventana_segundos: int,
    *, tamano_lote: int = 5,
) -> None:
    """Controla cada trama localmente y sincroniza checkpoints con el contador distribuido."""
    if tamano_lote < 1:
        raise ValueError("El tamaño del lote debe ser positivo.")
    if not str(identificador or "").strip():
        return
    contador_local = exigir_limite_local_identificador(
        operacion, identificador, max_intentos, ventana_segundos,
    )
    if contador_local % tamano_lote == 0:
        exigir_limite_identificador(
            f"{operacion}:lotes", identificador,
            math.ceil(max_intentos / tamano_lote), ventana_segundos,
        )


def exigir_limite_identificador(
    operacion: str, identificador: str, max_intentos: int, ventana_segundos: int,
) -> None:
    """Aplica un límite persistente por identidad sin guardar su valor en claro."""
    valor = str(identificador or "").strip()
    if not valor:
        return
    clave = _crear_clave(f"{operacion}:identidad", valor)
    _aplicar_limites({clave: max_intentos}, int(time.time()), ventana_segundos)


def exigir_limite_ip(
    operacion: str, ip_cliente: str | None, max_intentos: int, ventana_segundos: int,
) -> None:
    """Limita primero la entrada de OAuth, incluso antes de verificar el token externo."""
    if not ip_cliente:
        return
    clave = _crear_clave(f"{operacion}:ip", ip_cliente)
    _aplicar_limites({clave: max_intentos}, int(time.time()), ventana_segundos)


def _aplicar_limites(
    limites: dict[str, int], ahora: int, ventana_segundos: int,
) -> None:
    """Serializa contadores y evita barridos globales en cada solicitud."""
    limpieza_reservada = _reservar_limpieza()
    limpieza_confirmada = False
    try:
        with conexion() as con:
            for clave in sorted(limites):
                bloquear_recurso(con, f"auth-rate:{clave}")

            # Se consulta cada contador una sola vez. La operación mantiene el
            # advisory lock (PostgreSQL) o el bloqueo de escritura (SQLite).
            contadores = {
                clave: _obtener_contador(con, clave)
                for clave in limites
            }
            _exigir_contadores_disponibles(
                con, limites, ahora, ventana_segundos, contadores,
            )
            _actualizar_contadores(
                con, limites, ahora, ventana_segundos, contadores,
            )

            # La limpieza es mantenimiento, no parte del camino caliente:
            # como máximo se ejecuta una vez por hora y solo tras validar el hit.
            if limpieza_reservada:
                # La reserva local reduce lecturas en el camino caliente; la
                # marca transaccional coordina procesos y workers distintos.
                bloquear_recurso(con, "auth-rate:limpieza")
                _limpiar_contadores_si_corresponde(con, ahora)
        limpieza_confirmada = True
    finally:
        if limpieza_reservada:
            _finalizar_limpieza(limpieza_confirmada)


def _reservar_limpieza() -> bool:
    """Reserva un barrido de contadores por proceso sin bloquear otras requests."""
    if not _LIMPIEZA_LOCK.acquire(blocking=False):
        return False
    ultima = _ULTIMA_LIMPIEZA_MONOTONIC
    if (
        ultima is not None
        and time.monotonic() - ultima < _INTERVALO_LIMPIEZA_SEGUNDOS
    ):
        _LIMPIEZA_LOCK.release()
        return False
    return True


def _finalizar_limpieza(confirmada: bool) -> None:
    """Libera la reserva y registra el barrido solo cuando la transacción confirmó."""
    global _ULTIMA_LIMPIEZA_MONOTONIC
    try:
        if confirmada:
            _ULTIMA_LIMPIEZA_MONOTONIC = time.monotonic()
    finally:
        _LIMPIEZA_LOCK.release()


def _crear_clave(operacion: str, identificador: str) -> str:
    """Oculta emails e IP con una clave dedicada de límites."""
    mensaje = f"{operacion}:{identificador}".encode("utf-8")
    dedicada = (os.getenv("AUTH_RATE_LIMIT_KEY_K1") or "").strip()
    secreto = dedicada or JWT_SECRET
    digest = hmac.new(secreto.encode("utf-8"), mensaje, hashlib.sha256).hexdigest()
    return "k1:" + digest if dedicada else digest


def _limpiar_contadores_si_corresponde(con, ahora: int) -> bool:
    """Coordina una única limpieza por hora entre procesos de la aplicación."""
    fila = con.execute(
        """SELECT ultima_limpieza
           FROM mantenimiento_limites_autenticacion
           WHERE id = 1"""
    ).fetchone()
    if (
        fila is not None
        and ahora - int(fila["ultima_limpieza"]) < _INTERVALO_LIMPIEZA_SEGUNDOS
    ):
        return False

    _eliminar_contadores_vencidos(con, ahora)
    con.execute(
        """INSERT INTO mantenimiento_limites_autenticacion (id, ultima_limpieza)
           VALUES (1, ?)
           ON CONFLICT(id) DO UPDATE SET ultima_limpieza = excluded.ultima_limpieza""",
        (ahora,),
    )
    return True


def _eliminar_contadores_vencidos(con, ahora: int) -> None:
    con.execute(
        "DELETE FROM limites_autenticacion WHERE actualizado < ?",
        (ahora - 86_400,),
    )


def _exigir_contadores_disponibles(
    con, limites: dict[str, int], ahora: int, ventana_segundos: int,
    contadores: dict | None = None,
) -> None:
    for clave, maximo in limites.items():
        fila = contadores.get(clave) if contadores is not None else _obtener_contador(con, clave)
        if fila is None or ahora - int(fila["ventana_inicio"]) >= ventana_segundos:
            continue
        intentos = int(fila["intentos"])
        if intentos >= maximo:
            restante = ventana_segundos - (ahora - int(fila["ventana_inicio"]))
            raise HTTPException(
                status_code=429,
                detail="Demasiados intentos. Esperá un momento y volvé a probar.",
                headers={"Retry-After": str(max(1, restante))},
            )


def _obtener_contador(con, clave: str):
    return con.execute(
        "SELECT intentos, ventana_inicio FROM limites_autenticacion WHERE clave = ?",
        (clave,),
    ).fetchone()


def _actualizar_contadores(
    con, limites: dict[str, int], ahora: int, ventana_segundos: int,
    contadores: dict | None = None,
) -> None:
    for clave in limites:
        fila = contadores.get(clave) if contadores is not None else _obtener_contador(con, clave)
        if fila is None or ahora - int(fila["ventana_inicio"]) >= ventana_segundos:
            _reiniciar_contador(con, clave, ahora)
        else:
            _incrementar_contador(con, clave, ahora)


def _reiniciar_contador(con, clave: str, ahora: int) -> None:
    con.execute(
        """INSERT INTO limites_autenticacion (clave, intentos, ventana_inicio, actualizado)
           VALUES (?, 1, ?, ?)
           ON CONFLICT(clave) DO UPDATE SET
             intentos = 1, ventana_inicio = excluded.ventana_inicio,
             actualizado = excluded.actualizado""",
        (clave, ahora, ahora),
    )


def _incrementar_contador(con, clave: str, ahora: int) -> None:
    con.execute(
        """UPDATE limites_autenticacion
           SET intentos = intentos + 1, actualizado = ?
           WHERE clave = ?""",
        (ahora, clave),
    )
