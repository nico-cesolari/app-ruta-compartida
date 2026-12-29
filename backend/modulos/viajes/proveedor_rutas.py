# Archivo: backend/modulos/viajes/proveedor_rutas.py
"""Adaptador de Google Routes API y ETA para el seguimiento GPS."""
from __future__ import annotations

import json
import math
import os
import urllib.error
import urllib.request
import unicodedata
from typing import Any


URL_COMPUTE_ROUTES = "https://routes.googleapis.com/directions/v2:computeRoutes"
MASCARA_CAMPOS_RUTA = (
    "routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline"
)
TIEMPO_ESPERA_RUTAS_SEGUNDOS = 5

# Coordenadas del catálogo de ciudades utilizado por el piloto. Solo se emplean
# para construir geometrías ilustrativas cuando el backend no tiene una clave
# de Google Routes y APP_ENV permite explícitamente el modo de prueba.
_COORDENADAS_CIUDADES_DEMO: dict[str, tuple[float, float]] = {
    "leones": (-32.66174, -62.29678),
    "marcosjuarez": (-32.69770, -62.10650),
    "bellville": (-32.62591, -62.68873),
    "morrison": (-32.59340, -62.83470),
    "villamaria": (-32.40751, -63.24016),
    "tiopujio": (-32.28730, -63.35470),
    "jamescraik": (-32.16180, -63.47510),
    "oncativo": (-31.91340, -63.68260),
    "pilar": (-31.68070, -63.88060),
    "cordoba": (-31.417743, -64.189601),
    "rosario": (-32.94682, -60.63932),
    "buenosaires": (-34.60370, -58.38160),
}
_ENTORNOS_CON_DEMO_RUTAS = {"development", "dev", "test", "testing", "staging", "preview"}


def _normalizar_nombre_demo(nombre: str) -> str:
    normalizado = unicodedata.normalize("NFKD", nombre)
    return "".join(caracter.lower() for caracter in normalizado if caracter.isalnum())


def _obtener_coordenadas_demo(punto: dict[str, Any]) -> tuple[float, float] | None:
    latitud, longitud = punto.get("latitud"), punto.get("longitud")
    if latitud is not None and longitud is not None:
        try:
            latitud, longitud = float(latitud), float(longitud)
        except (TypeError, ValueError, OverflowError):
            return None
        if math.isfinite(latitud) and math.isfinite(longitud):
            if -90 <= latitud <= 90 and -180 <= longitud <= 180:
                return latitud, longitud

    nombre = _normalizar_nombre_demo(str(punto.get("nombre") or ""))
    for ciudad, coordenadas in _COORDENADAS_CIUDADES_DEMO.items():
        if nombre == ciudad or nombre.startswith(ciudad) or ciudad in nombre:
            return coordenadas
    return None


def _codificar_polyline(puntos: list[tuple[float, float]]) -> str:
    """Codifica puntos usando el formato polyline de Google, sin depender de SDKs."""
    resultado: list[str] = []
    latitud_anterior = 0
    longitud_anterior = 0

    def agregar(valor: int) -> None:
        desplazado = ~(valor << 1) if valor < 0 else valor << 1
        while desplazado >= 0x20:
            resultado.append(chr((0x20 | (desplazado & 0x1F)) + 63))
            desplazado >>= 5
        resultado.append(chr(desplazado + 63))

    for latitud, longitud in puntos:
        latitud_actual = round(latitud * 100000)
        longitud_actual = round(longitud * 100000)
        agregar(latitud_actual - latitud_anterior)
        agregar(longitud_actual - longitud_anterior)
        latitud_anterior = latitud_actual
        longitud_anterior = longitud_actual
    return "".join(resultado)


def _calcular_rutas_demo(
    origen: dict[str, Any], destino: dict[str, Any]
) -> list[dict[str, Any]]:
    """Construye tres alternativas visuales, explícitamente no aptas para navegación."""
    coordenada_origen = _obtener_coordenadas_demo(origen)
    coordenada_destino = _obtener_coordenadas_demo(destino)

    if coordenada_origen is None and coordenada_destino is None:
        coordenada_origen = _COORDENADAS_CIUDADES_DEMO["leones"]
        coordenada_destino = _COORDENADAS_CIUDADES_DEMO["villamaria"]
    elif coordenada_origen is None:
        assert coordenada_destino is not None
        coordenada_origen = (coordenada_destino[0] - 0.30, coordenada_destino[1] + 0.35)
    elif coordenada_destino is None:
        coordenada_destino = (coordenada_origen[0] + 0.30, coordenada_origen[1] - 0.35)

    assert coordenada_origen is not None and coordenada_destino is not None
    latitud_origen, longitud_origen = coordenada_origen
    latitud_destino, longitud_destino = coordenada_destino
    distancia_recta = calcular_distancia_m(
        latitud_origen, longitud_origen, latitud_destino, longitud_destino,
    )
    if distancia_recta < 1000:
        latitud_destino += 0.35
        longitud_destino -= 0.25
        distancia_recta = calcular_distancia_m(
            latitud_origen, longitud_origen, latitud_destino, longitud_destino,
        )

    latitud_media = math.radians((latitud_origen + latitud_destino) / 2)
    metros_por_grado_longitud = max(1.0, 111320.0 * math.cos(latitud_media))
    delta_x = (longitud_destino - longitud_origen) * metros_por_grado_longitud
    delta_y = (latitud_destino - latitud_origen) * 111320.0
    largo = max(1.0, math.hypot(delta_x, delta_y))
    perpendicular_x = -delta_y / largo
    perpendicular_y = delta_x / largo

    perfiles = (
        (0.025, 2500.0, 1.08, 20.8),
        (0.070, 6000.0, 1.18, 19.4),
        (0.120, 9000.0, 1.29, 18.0),
    )
    proporciones = (0.0, 0.18, 0.36, 0.52, 0.68, 0.84, 1.0)
    perfiles_curva = (
        (0.0, 0.18, 0.34, 0.16, -0.10, -0.08, 0.0),
        (0.0, -0.50, -0.90, -0.70, -0.10, 0.30, 0.0),
        (0.0, 0.70, 1.00, 0.75, 0.25, -0.40, 0.0),
    )

    resultado: list[dict[str, Any]] = []
    for indice, (factor_desvio, maximo_desvio, factor_distancia, velocidad) in enumerate(perfiles):
        amplitud = min(maximo_desvio, max(700.0, distancia_recta * factor_desvio))
        curva = perfiles_curva[indice]
        puntos: list[tuple[float, float]] = []
        for proporcion, intensidad in zip(proporciones, curva):
            x = delta_x * proporcion + perpendicular_x * amplitud * intensidad
            y = delta_y * proporcion + perpendicular_y * amplitud * intensidad
            puntos.append((
                latitud_origen + y / 111320.0,
                longitud_origen + x / metros_por_grado_longitud,
            ))
        distancia = max(1000, int(distancia_recta * factor_distancia))
        resultado.append({
            "id": f"demo-ruta-{indice + 1}",
            "etiqueta": f"RECORRIDO_DE_EJEMPLO_{indice + 1}",
            "distancia_metros": distancia,
            "duracion_segundos": max(60, int(distancia / velocidad)),
            "polyline": _codificar_polyline(puntos),
            "es_demo": True,
        })
    return resultado


def _entorno_permite_rutas_demo() -> bool:
    entorno = os.getenv("APP_ENV", "production").strip().lower()
    return entorno in _ENTORNOS_CON_DEMO_RUTAS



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


def calcular_rutas_alternativas(origen: dict[str, Any], destino: dict[str, Any]) -> list[dict[str, Any]]:
    """Obtiene rutas alternativas con la clave protegida en el backend."""
    api_key = os.getenv("GOOGLE_ROUTES_API_KEY") or os.getenv("GOOGLE_DIRECTIONS_API_KEY")
    if not api_key:
        if _entorno_permite_rutas_demo():
            return _calcular_rutas_demo(origen, destino)
        raise RuntimeError(
            "Falta GOOGLE_ROUTES_API_KEY en la configuración del backend. "
            "Configurá una clave con Routes API habilitada."
        )

    def waypoint(punto: dict[str, Any]) -> dict[str, Any]:
        latitud, longitud = punto.get("latitud"), punto.get("longitud")
        if latitud is not None and longitud is not None:
            return {"location": {"latLng": {"latitude": float(latitud), "longitude": float(longitud)}}}
        nombre = str(punto.get("nombre") or "").strip()
        if not nombre:
            raise ValueError("El punto de ruta no tiene una ubicación válida.")
        return {"address": nombre}

    cuerpo = {
        "origin": waypoint(origen), "destination": waypoint(destino),
        "travelMode": "DRIVE", "routingPreference": "TRAFFIC_UNAWARE",
        "computeAlternativeRoutes": True, "regionCode": "AR", "polylineQuality": "OVERVIEW",
        "polylineEncoding": "ENCODED_POLYLINE", "languageCode": "es-AR", "units": "METRIC",
    }
    solicitud = urllib.request.Request(
        URL_COMPUTE_ROUTES,
        data=json.dumps(cuerpo, separators=(",", ":")).encode("utf-8"),
        headers={
            "Accept": "application/json", "Content-Type": "application/json",
            "User-Agent": "RutaCompartida/1.0", "X-Goog-Api-Key": api_key,
            "X-Goog-FieldMask": "routes.duration,routes.distanceMeters,routes.routeLabels,routes.polyline.encodedPolyline",
        }, method="POST",
    )
    try:
        with urllib.request.urlopen(solicitud, timeout=TIEMPO_ESPERA_RUTAS_SEGUNDOS) as respuesta:
            datos = json.loads(respuesta.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        if error.code in (401, 403):
            mensaje = (
                "Google Routes rechazó la clave. Verificá que Routes API esté habilitada "
                "y que la clave permita solicitudes desde el backend."
            )
        elif error.code == 429:
            mensaje = (
                "Google Routes alcanzó el límite de uso. Revisá la cuota y la facturación "
                "del proyecto de Google Cloud."
            )
        elif 400 <= error.code < 500:
            mensaje = (
                "Google Routes rechazó los puntos de origen o destino. "
                "Revisá las localidades seleccionadas."
            )
        else:
            mensaje = "Google Routes no está disponible en este momento. Intentá nuevamente."
        raise RuntimeError(mensaje) from error
    except TimeoutError as error:
        raise RuntimeError(
            "La consulta a Google Routes superó el tiempo de espera. Intentá nuevamente."
        ) from error
    except urllib.error.URLError as error:
        raise RuntimeError(
            "El backend no pudo conectar con Google Routes. Verificá la conexión saliente del servidor."
        ) from error
    except ValueError as error:
        raise RuntimeError(
            "Google Routes devolvió una respuesta no válida. Intentá nuevamente."
        ) from error

    resultado: list[dict[str, Any]] = []
    rutas = datos.get("routes") if isinstance(datos, dict) else None
    if not isinstance(rutas, list):
        return resultado
    for indice, ruta in enumerate(rutas[:4]):
        if not isinstance(ruta, dict):
            continue
        geometria = ruta.get("polyline")
        polyline = geometria.get("encodedPolyline") if isinstance(geometria, dict) else None
        duracion, distancia = ruta.get("duration"), ruta.get("distanceMeters")
        if not isinstance(polyline, str) or not polyline or not isinstance(duracion, str) or not duracion.endswith("s"):
            continue
        try:
            segundos, metros = int(float(duracion[:-1])), int(float(distancia))
        except (TypeError, ValueError, OverflowError):
            continue
        if segundos < 0 or metros < 0:
            continue
        etiquetas = ruta.get("routeLabels") or []
        resultado.append({
            "id": f"ruta-{indice + 1}",
            "etiqueta": str(etiquetas[0]) if etiquetas else ("DEFAULT_ROUTE" if indice == 0 else "ALTERNATE_ROUTE"),
            "distancia_metros": metros, "duracion_segundos": segundos, "polyline": polyline,
        })
    return resultado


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
