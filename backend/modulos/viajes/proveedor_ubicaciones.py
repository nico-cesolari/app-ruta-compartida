# Archivo: backend/modulos/viajes/proveedor_ubicaciones.py
"""Búsqueda de direcciones y geocodificación inversa para publicar viajes."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.parse
import urllib.request
from typing import Any


URL_AUTOCOMPLETE = "https://places.googleapis.com/v1/places:autocomplete"
URL_DETALLE_PLACE = "https://places.googleapis.com/v1/places"
URL_GEOCODING = "https://maps.googleapis.com/maps/api/geocode/json"
TIEMPO_ESPERA_UBICACIONES_SEGUNDOS = 6


def _api_key_google_maps() -> str:
    return (
        os.getenv("GOOGLE_MAPS_PLACES_API_KEY")
        or os.getenv("GOOGLE_MAPS_GEOCODING_API_KEY")
        or os.getenv("GOOGLE_GEOCODING_API_KEY")
        or os.getenv("GOOGLE_MAPS_API_KEY")
        or ""
    ).strip()


def _solicitar_json(solicitud: urllib.request.Request) -> dict[str, Any]:
    try:
        with urllib.request.urlopen(
            solicitud, timeout=TIEMPO_ESPERA_UBICACIONES_SEGUNDOS,
        ) as respuesta:
            datos = json.loads(respuesta.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        if error.code in (401, 403):
            raise RuntimeError(
                "Google Maps rechazó la clave. Habilitá Places API (New) y Geocoding API "
                "para la clave del backend."
            ) from error
        if error.code == 429:
            raise RuntimeError(
                "Google Maps alcanzó el límite de consultas de ubicaciones. Revisá la cuota."
            ) from error
        raise RuntimeError(
            "Google Maps no pudo resolver esta ubicación. Intentá nuevamente."
        ) from error
    except (TimeoutError, urllib.error.URLError) as error:
        raise RuntimeError(
            "No se pudo conectar con Google Maps para buscar esta ubicación."
        ) from error
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise RuntimeError("Google Maps devolvió una respuesta no válida.") from error

    if not isinstance(datos, dict):
        raise RuntimeError("Google Maps devolvió una respuesta no válida.")
    return datos


def _componentes_google(componentes: list[dict[str, Any]]) -> dict[str, str]:
    resultado: dict[str, str] = {}
    for componente in componentes:
        texto = str(componente.get("longText") or componente.get("long_name") or "").strip()
        if not texto:
            continue
        for tipo in componente.get("types", []):
            resultado[str(tipo)] = texto
    return resultado


def _presentar_ubicacion_google(
    *,
    identificador: str,
    direccion_completa: str,
    componentes: list[dict[str, Any]],
    latitud: float,
    longitud: float,
) -> dict[str, Any]:
    partes = _componentes_google(componentes)
    localidad = (
        partes.get("locality")
        or partes.get("postal_town")
        or partes.get("sublocality_level_1")
        or partes.get("administrative_area_level_2")
        or partes.get("administrative_area_level_3")
        or partes.get("neighborhood")
        or "Ubicación seleccionada"
    )
    provincia = partes.get("administrative_area_level_1", "")
    calle = partes.get("route", "")
    altura = partes.get("street_number", "")
    barrio = (
        partes.get("neighborhood")
        or partes.get("sublocality_level_1")
        or partes.get("sublocality")
    )
    direccion = " ".join(parte for parte in (calle, altura) if parte).strip()
    if not direccion:
        direccion = barrio or direccion_completa
    etiqueta = f"{localidad}, {provincia}" if provincia else localidad
    return {
        "id": identificador or f"{latitud:.6f},{longitud:.6f}",
        "nombre": localidad,
        "provincia": provincia,
        "etiqueta": etiqueta,
        "direccion": direccion,
        "direccion_completa": direccion_completa or ", ".join(
            parte for parte in (direccion, barrio, localidad, provincia) if parte
        ),
        "latitud": float(latitud),
        "longitud": float(longitud),
    }


def buscar_sugerencias_ubicacion(consulta: str) -> list[dict[str, str]]:
    """Devuelve coincidencias de Google Places restringidas a Argentina."""
    texto = consulta.strip()
    if len(texto) < 3:
        return []
    api_key = _api_key_google_maps()
    if not api_key:
        raise RuntimeError(
            "Falta GOOGLE_MAPS_PLACES_API_KEY. Configurá Places API (New) en Google Cloud."
        )

    cuerpo = {
        "input": texto,
        "includedRegionCodes": ["ar"],
        "languageCode": "es",
    }
    solicitud = urllib.request.Request(
        URL_AUTOCOMPLETE,
        data=json.dumps(cuerpo, ensure_ascii=False).encode("utf-8"),
        headers={
            "Accept": "application/json",
            "Content-Type": "application/json",
            "X-Goog-Api-Key": api_key,
            "X-Goog-FieldMask": (
                "suggestions.placePrediction.placeId,"
                "suggestions.placePrediction.text,"
                "suggestions.placePrediction.structuredFormat"
            ),
        },
        method="POST",
    )
    datos = _solicitar_json(solicitud)
    sugerencias = datos.get("suggestions", [])
    if not isinstance(sugerencias, list):
        return []

    resultado: list[dict[str, str]] = []
    for elemento in sugerencias[:6]:
        prediccion = elemento.get("placePrediction") if isinstance(elemento, dict) else None
        if not isinstance(prediccion, dict):
            continue
        place_id = str(prediccion.get("placeId") or "").strip()
        if not place_id:
            continue
        formato = prediccion.get("structuredFormat") or {}
        principal = formato.get("mainText", {}).get("text") if isinstance(formato, dict) else None
        secundario = formato.get("secondaryText", {}).get("text") if isinstance(formato, dict) else None
        texto_completo = prediccion.get("text", {}).get("text") if isinstance(prediccion.get("text"), dict) else None
        resultado.append({
            "place_id": place_id,
            "titulo": str(principal or texto_completo or "").strip(),
            "detalle": str(secundario or "").strip(),
            "texto": str(texto_completo or principal or "").strip(),
        })
    return resultado


def obtener_ubicacion_por_place_id(place_id: str) -> dict[str, Any]:
    """Resuelve una sugerencia elegida a coordenadas y dirección de calle."""
    identificador = place_id.strip()
    if not identificador or len(identificador) > 300:
        raise ValueError("La ubicación elegida no es válida.")
    api_key = _api_key_google_maps()
    if not api_key:
        raise RuntimeError(
            "Falta GOOGLE_MAPS_PLACES_API_KEY. Configurá Places API (New) en Google Cloud."
        )

    url = (
        f"{URL_DETALLE_PLACE}/{urllib.parse.quote(identificador, safe='')}"
        "?languageCode=es&regionCode=AR"
    )
    solicitud = urllib.request.Request(
        url,
        headers={
            "Accept": "application/json",
            "X-Goog-Api-Key": api_key,
            "X-Goog-FieldMask": "id,displayName,formattedAddress,location,addressComponents",
        },
        method="GET",
    )
    datos = _solicitar_json(solicitud)
    ubicacion = datos.get("location") or {}
    latitud, longitud = ubicacion.get("latitude"), ubicacion.get("longitude")
    if not isinstance(latitud, (float, int)) or not isinstance(longitud, (float, int)):
        raise ValueError("Google Maps no devolvió coordenadas para esa dirección.")
    return _presentar_ubicacion_google(
        identificador=str(datos.get("id") or identificador),
        direccion_completa=str(datos.get("formattedAddress") or ""),
        componentes=datos.get("addressComponents") or [],
        latitud=float(latitud),
        longitud=float(longitud),
    )


def obtener_ubicacion_por_coordenadas(latitud: float, longitud: float) -> dict[str, Any]:
    """Obtiene automáticamente calle, barrio y localidad del centro del mapa."""
    if not (-90 <= latitud <= 90 and -180 <= longitud <= 180):
        raise ValueError("Las coordenadas del mapa no son válidas.")
    api_key = _api_key_google_maps()
    if not api_key:
        raise RuntimeError(
            "Falta GOOGLE_MAPS_PLACES_API_KEY. Configurá Geocoding API en Google Cloud."
        )
    parametros = urllib.parse.urlencode({
        "latlng": f"{latitud:.7f},{longitud:.7f}",
        "language": "es",
        "region": "ar",
        "key": api_key,
    })
    solicitud = urllib.request.Request(
        f"{URL_GEOCODING}?{parametros}",
        headers={"Accept": "application/json", "User-Agent": "RutaCompartida/1.0"},
        method="GET",
    )
    datos = _solicitar_json(solicitud)
    if datos.get("status") == "ZERO_RESULTS":
        raise ValueError("No encontramos una dirección en ese punto. Mové el mapa a una calle o barrio.")
    if datos.get("status") != "OK" or not datos.get("results"):
        raise RuntimeError(
            "Google Geocoding no pudo identificar la dirección. Verificá que Geocoding API esté habilitada."
        )
    resultado = datos["results"][0]
    ubicacion = resultado.get("geometry", {}).get("location", {})
    latitud_resuelta = float(ubicacion.get("lat", latitud))
    longitud_resuelta = float(ubicacion.get("lng", longitud))
    return _presentar_ubicacion_google(
        identificador=str(resultado.get("place_id") or ""),
        direccion_completa=str(resultado.get("formatted_address") or ""),
        componentes=resultado.get("address_components") or [],
        latitud=latitud_resuelta,
        longitud=longitud_resuelta,
    )
