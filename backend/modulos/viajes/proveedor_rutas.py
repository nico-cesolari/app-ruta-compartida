# Archivo: backend/modulos/viajes/proveedor_rutas.py
"""Adaptador de Google Routes API y ETA para el seguimiento GPS."""
from __future__ import annotations

import json
import math
import os
import urllib.error
import urllib.request
from typing import Any


URL_COMPUTE_ROUTES = "https://routes.googleapis.com/directions/v2:computeRoutes"
MASCARA_CAMPOS_RUTA = (
    "routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline"
)
TIEMPO_ESPERA_RUTAS_SEGUNDOS = 5


def calcular_distancia_m(
    lat1: float, lon1: float, lat2: float, lon2: float
) -> float:
    radio = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    delta_phi, delta_lambda = math.radians(lat2 - lat1), math.radians(lon2 - lon1)
    a = (
        math.sin(delta_phi / 2) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2) ** 2
    )
    # El redondeo de coma flotante puede dejar a apenas fuera de [0, 1].
    a = min(1.0, max(0.0, a))
    return radio * 2 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))


def calcular_ruta_restante(
    latitud: float, longitud: float, viaje: dict[str, Any], velocidad: float | None
) -> dict[str, Any]:
    destino = _coordenadas_destino(viaje)
    if not destino:
        return _sin_destino()
    ruta_google = _consultar_rutas(latitud, longitud, destino)
    if ruta_google:
        return ruta_google
    return _estimar_linea_recta(latitud, longitud, destino, velocidad)


def _coordenadas_destino(viaje: dict[str, Any]) -> tuple[float, float] | None:
    latitud, longitud = viaje["destino_latitud"], viaje["destino_longitud"]
    if latitud is None or longitud is None:
        return None
    try:
        latitud, longitud = float(latitud), float(longitud)
    except (TypeError, ValueError, OverflowError):
        return None
    if (
        not math.isfinite(latitud) or not math.isfinite(longitud)
        or not -90 <= latitud <= 90 or not -180 <= longitud <= 180
    ):
        return None
    return latitud, longitud


def _sin_destino() -> dict[str, Any]:
    return {
        "eta_segundos": None,
        "distancia_restante_m": None,
        "polyline": None,
        "fuente_eta": "sin_destino_gps",
    }


def _consultar_rutas(
    latitud: float, longitud: float, destino: tuple[float, float]
) -> dict[str, Any] | None:
    """Consulta Routes API; la clave antigua queda como alias de configuración."""
    api_key = (
        os.getenv("GOOGLE_ROUTES_API_KEY")
        or os.getenv("GOOGLE_DIRECTIONS_API_KEY")
    )
    if not api_key:
        return None
    try:
        datos = _solicitar_rutas(latitud, longitud, destino, api_key)
        return _presentar_rutas(datos)
    except (
        urllib.error.URLError,
        TimeoutError,
        ValueError,
        TypeError,
        OverflowError,
        KeyError,
        IndexError,
    ):
        # La falta de disponibilidad del proveedor no debe detener la publicación GPS.
        return None


def _solicitar_rutas(
    latitud: float, longitud: float, destino: tuple[float, float], api_key: str
) -> dict[str, Any]:
    """Envía solo origen, destino y los campos necesarios para ETA y polyline."""
    cuerpo = {
        "origin": {
            "location": {
                "latLng": {"latitude": latitud, "longitude": longitud},
            },
        },
        "destination": {
            "location": {
                "latLng": {"latitude": destino[0], "longitude": destino[1]},
            },
        },
        "travelMode": "DRIVE",
        "routingPreference": "TRAFFIC_UNAWARE",
        "polylineQuality": "OVERVIEW",
        "polylineEncoding": "ENCODED_POLYLINE",
        "languageCode": "es-AR",
        "units": "METRIC",
    }
    solicitud = urllib.request.Request(
        URL_COMPUTE_ROUTES,
        data=json.dumps(cuerpo, separators=(",", ":")).encode("utf-8"),
        headers={
            "Accept": "application/json",
            "Content-Type": "application/json",
            "User-Agent": "RutaCompartida/1.0",
            "X-Goog-Api-Key": api_key,
            "X-Goog-FieldMask": MASCARA_CAMPOS_RUTA,
        },
        method="POST",
    )
    with urllib.request.urlopen(
        solicitud, timeout=TIEMPO_ESPERA_RUTAS_SEGUNDOS
    ) as respuesta:
        return json.loads(respuesta.read().decode("utf-8"))


def _presentar_rutas(datos: dict[str, Any]) -> dict[str, Any] | None:
    """Adapta Routes API solo cuando entrega ETA, distancia y geometría utilizables."""
    if not isinstance(datos, dict):
        return None
    rutas = datos.get("routes")
    if not isinstance(rutas, list) or not rutas or not isinstance(rutas[0], dict):
        return None

    ruta = rutas[0]
    duracion = ruta.get("duration")
    distancia = ruta.get("distanceMeters")
    geometria = ruta.get("polyline")
    polyline = geometria.get("encodedPolyline") if isinstance(geometria, dict) else None
    if not isinstance(duracion, str) or not duracion.endswith("s"):
        return None
    if not isinstance(polyline, str) or not polyline.strip():
        return None

    try:
        eta = float(duracion[:-1])
        metros = float(distancia)
    except (TypeError, ValueError, OverflowError):
        return None
    if (
        not math.isfinite(eta)
        or not math.isfinite(metros)
        or eta < 0
        or metros < 0
    ):
        return None

    return {
        "eta_segundos": int(eta),
        "distancia_restante_m": metros,
        "polyline": polyline,
        # Se conserva el identificador histórico para consumidores ya desplegados.
        "fuente_eta": "google_directions",
    }


def _estimar_linea_recta(
    latitud: float, longitud: float, destino: tuple[float, float],
    velocidad: float | None,
) -> dict[str, Any]:
    distancia = calcular_distancia_m(latitud, longitud, destino[0], destino[1])
    metros_por_segundo = velocidad if velocidad is not None and velocidad >= 4 else 13.9
    return {
        "eta_segundos": int(distancia / max(metros_por_segundo, 4.0)),
        "distancia_restante_m": distancia,
        "polyline": None,
        "fuente_eta": "estimacion_en_linea_recta",
    }


# Fachada privada de compatibilidad para pruebas y llamadas internas heredadas.
def _consultar_google(
    latitud: float, longitud: float, destino: tuple[float, float]
) -> dict[str, Any] | None:
    return _consultar_rutas(latitud, longitud, destino)
