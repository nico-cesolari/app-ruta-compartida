# Archivo: backend/modulos/viajes/politicas_solapamiento.py
"""Políticas puras para detectar identidades y horarios superpuestos entre reservas."""
from __future__ import annotations

import hashlib
import hmac
import json
import os
from datetime import datetime, timedelta, timezone
from typing import Any

from compartido.secretos import obtener_secreto
from modulos.viajes.utilidades import (
    estimar_duracion_minutos_viaje,
    normalizar_identidad_externa,
)


# La mayor distancia de arco entre dos puntos terrestres ronda 20.015 km.
# El estimador agrega un rodeo del 28 %, usa 65 km/h y suma 10 minutos:
# el máximo queda debajo de 17 días. Se consultan 18 para absorber redondeos
# y mantener una cota conservadora sin recorrer el historial completo.
DURACION_MAXIMA_SOLAPAMIENTO = timedelta(days=18)


def ventana_inicios_candidatos(
    intervalo: tuple[datetime, datetime],
) -> tuple[datetime, datetime]:
    """Acota las salidas que podrían solaparse con el intervalo solicitado."""
    inicio, fin = intervalo
    return inicio - DURACION_MAXIMA_SOLAPAMIENTO, fin


def instante_utc(valor: Any) -> datetime | None:
    """Normaliza una fecha ISO a UTC y devuelve None si no puede interpretarse."""
    try:
        instante = datetime.fromisoformat(str(valor).replace("Z", "+00:00"))
        if instante.tzinfo is None:
            instante = instante.replace(tzinfo=timezone.utc)
        return instante.astimezone(timezone.utc)
    except (TypeError, ValueError, OverflowError):
        return None


def fecha_futura(valor: Any, referencia: Any) -> bool:
    """Compara dos timestamps ISO por instante UTC; los valores inválidos fallan cerrados."""
    instante = instante_utc(valor)
    ahora = instante_utc(referencia)
    return instante is not None and ahora is not None and instante > ahora


def intervalo_viaje(viaje: dict[str, Any]) -> tuple[datetime, datetime] | None:
    """Calcula el intervalo estimado de un viaje a partir de su salida y recorrido."""
    inicio = instante_utc(viaje.get("fecha_salida"))
    if inicio is None:
        return None
    duracion = estimar_duracion_minutos_viaje(
        viaje.get("origen_latitud"), viaje.get("origen_longitud"),
        viaje.get("destino_latitud"), viaje.get("destino_longitud"),
    )
    return inicio, inicio + timedelta(minutes=duracion or 120)


def identidad_guardada(pasajero: dict[str, Any]) -> tuple | None:
    """Obtiene la identidad normalizada de un pasajero persistido."""
    usuario_id = str(pasajero.get("usuario_id") or "").strip()
    if usuario_id:
        return "cuenta", usuario_id
    nombre = pasajero.get("nombre_completo") or " ".join(filter(None, (
        pasajero.get("nombre", ""), pasajero.get("apellido", ""),
    )))
    normalizado = normalizar_identidad_externa(nombre)
    if not normalizado:
        return None
    return "externo", normalizado, pasajero.get("fecha_nacimiento") or None


def hash_identidad_reserva(identidad: tuple) -> str:
    """Genera una huella HMAC versionada sin persistir datos personales.

    La clave dedicada IDENTIDAD_RESERVA_KEY_K1 desacopla este índice de la
    autenticación. Para despliegues existentes sin esa variable se conserva un
    fallback explícitamente versionado derivado de JWT_SECRET.
    """
    clave_dedicada = (os.getenv("IDENTIDAD_RESERVA_KEY_K1") or "").strip()
    if clave_dedicada:
        material_clave = "dedicada:identidad-reserva:k1:" + clave_dedicada
    else:
        secreto_jwt = obtener_secreto("JWT_SECRET")
        material_clave = "fallback:jwt-secret:k1:" + secreto_jwt

    clave = hmac.new(
        material_clave.encode("utf-8"),
        b"ruta-compartida:viajes:identidad-reserva:k1",
        hashlib.sha256,
    ).digest()
    contenido = json.dumps(
        identidad, ensure_ascii=False, separators=(",", ":"),
    ).encode("utf-8")
    return "k1:" + hmac.new(clave, contenido, hashlib.sha256).hexdigest()


def identidades_reserva_existente(reserva) -> set[tuple]:
    """Lee identidades de una reserva, tolerando registros históricos incompletos."""
    try:
        pasajeros = json.loads(reserva["pasajeros_json"] or "[]")
    except (TypeError, ValueError):
        pasajeros = []
    if not isinstance(pasajeros, list) or not pasajeros:
        pasajeros = [{"usuario_id": reserva["pasajero_id"]}]
    return {
        identidad for pasajero in pasajeros if isinstance(pasajero, dict)
        for identidad in [identidad_guardada(pasajero)] if identidad is not None
    }


def intervalos_se_superponen(
    solicitado: tuple[datetime, datetime], existente: tuple[datetime, datetime]
) -> bool:
    """Indica si dos intervalos temporales tienen una intersección real."""
    return solicitado[0] < existente[1] and existente[0] < solicitado[1]
