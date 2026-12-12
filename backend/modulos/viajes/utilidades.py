# Archivo: backend/modulos/viajes/utilidades.py
"""Funciones puras y convenciones compartidas del dominio de viajes."""
from __future__ import annotations

import json
import math
import unicodedata
from datetime import datetime, timezone
from fastapi import HTTPException

from compartido.fechas import fecha_usuario_a_iso_utc, normalizar_iso_utc

METODOS_PAGO_VIAJE = ("efectivo", "transferencia", "mercadopago")

def normalizar_metodos_pago(valor: object) -> list[str]:
    """Devuelve opciones de pago válidas y mantiene compatibilidad con viajes anteriores."""
    candidato = valor
    if isinstance(valor, str):
        try:
            candidato = json.loads(valor)
        except (TypeError, ValueError):
            candidato = []
    if not isinstance(candidato, (list, tuple)):
        candidato = []
    validos = [
        metodo for metodo in candidato
        if isinstance(metodo, str) and metodo in METODOS_PAGO_VIAJE
    ]
    return list(dict.fromkeys(validos)) or ["efectivo"]



def normalizar_identidad_externa(nombre: str | None) -> str:
    """Normaliza nombre, tildes y espacios para reconocer pasajeros externos."""
    texto = unicodedata.normalize("NFD", str(nombre or "").casefold())
    sin_marcas = "".join(caracter for caracter in texto if unicodedata.category(caracter) != "Mn")
    return " ".join(sin_marcas.split())



def estimar_duracion_minutos_viaje(lat_origen, lon_origen, lat_destino, lon_destino) -> int | None:
    """Calcula una estimación orientativa desde coordenadas; no reemplaza una ruta real."""
    if any(valor is None for valor in (lat_origen, lon_origen, lat_destino, lon_destino)):
        return None
    try:
        radio = 6371.0
        phi1, phi2 = math.radians(float(lat_origen)), math.radians(float(lat_destino))
        delta_phi = math.radians(float(lat_destino) - float(lat_origen))
        delta_lambda = math.radians(float(lon_destino) - float(lon_origen))
        a = math.sin(delta_phi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2) ** 2
        distancia_km = radio * 2 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
        # Factor de rodeo y margen urbano: es orientativo, no una ruta en tiempo real.
        return max(15, round(distancia_km * 1.28 * 60 / 65 + 10))
    except (TypeError, ValueError, OverflowError):
        return None



def ahora_iso() -> str:
    return normalizar_iso_utc(datetime.now(timezone.utc).isoformat())


def validar_fecha(valor: str, campo: str = "fecha") -> str:
    try:
        return fecha_usuario_a_iso_utc(valor)
    except (TypeError, ValueError):
        raise HTTPException(status_code=422, detail=f"{campo} debe estar en formato ISO 8601.")


def validar_dia(valor: str, campo: str) -> str:
    try:
        return datetime.strptime(valor, "%Y-%m-%d").date().isoformat()
    except (TypeError, ValueError):
        raise HTTPException(
            status_code=422,
            detail=f"{campo} debe usar el formato AAAA-MM-DD.",
        )


