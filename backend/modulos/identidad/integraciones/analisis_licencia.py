# Archivo: backend/modulos/identidad/integraciones/analisis_licencia.py
"""Adaptador del proveedor de IA para analizar licencias de conducir."""
from __future__ import annotations

import json
import os
import urllib.error
import urllib.request

from modulos.identidad.errores import ErrorIdentidad

from modulos.identidad.configuracion import log


def analizar_licencia_con_ia(imagen: str) -> dict:
    """Extrae datos visibles de la licencia sin certificar su autenticidad."""
    api_key = _exigir_api_key()
    respuesta = _solicitar_analisis(imagen, api_key)
    return _interpretar_respuesta(respuesta)


def _exigir_api_key() -> str:
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise ErrorIdentidad(503, "La validación de licencias con IA no está configurada. Definí OPENAI_API_KEY en el backend.")
    return api_key


def _solicitar_analisis(imagen: str, api_key: str) -> dict:
    modelo = os.getenv("OPENAI_LICENSE_MODEL", "gpt-4.1-mini")
    solicitud = _crear_solicitud(imagen, api_key, modelo)
    try:
        with urllib.request.urlopen(solicitud, timeout=45) as respuesta:
            return json.loads(respuesta.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        _registrar_error_http(error)
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as error:
        _registrar_error_conexion(error)
    raise ErrorIdentidad(503, "No se pudo completar la validación con IA. Probá de nuevo.")


def _crear_solicitud(imagen: str, api_key: str, modelo: str) -> urllib.request.Request:
    return urllib.request.Request(
        "https://api.openai.com/v1/responses",
        data=json.dumps(_crear_payload(imagen, modelo)).encode("utf-8"),
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
        method="POST",
    )


def _crear_payload(imagen: str, modelo: str) -> dict:
    return {
        "model": modelo,
        "input": [{"role": "user", "content": _contenido_analisis(imagen)}],
        "text": {"format": {"type": "json_object"}},
        "max_output_tokens": 400,
    }


def _contenido_analisis(imagen: str) -> list[dict]:
    return [
        {"type": "input_text", "text": _instrucciones_analisis()},
        {"type": "input_image", "image_url": imagen, "detail": "high"},
    ]


def _instrucciones_analisis() -> str:
    return (
        "Revisá esta imagen para el alta de conductor en una app de viajes compartidos. "
        "Respondé SOLO JSON con las claves: es_licencia_conducir (boolean), legible (boolean), "
        "fecha_vencimiento (string YYYY-MM-DD o null), nombre_completo (todos los nombres y apellidos "
        "visibles en la licencia, o null), confianza (número 0 a 1), motivo (string breve en español). "
        "Identificá únicamente lo visible. No inventes nombres ni fechas. Si no es una licencia de "
        "conducir, está cortada, es ilegible o no podés leer el vencimiento y el nombre completo, "
        "poné false/null y confianza baja. No afirmes que el documento es auténtico ni que verificaste "
        "bases gubernamentales: solo clasificá la imagen y extraé sus datos visibles."
    )


def _registrar_error_http(error: urllib.error.HTTPError) -> None:
    log.error("Falló proveedor de IA para licencia: HTTP %s", error.code)
    raise ErrorIdentidad(503, "La IA no pudo revisar la licencia. Probá de nuevo.")


def _registrar_error_conexion(error: Exception) -> None:
    log.error("No se pudo contactar la IA de licencias: %s", error)
    raise ErrorIdentidad(503, "No se pudo completar la validación con IA. Probá de nuevo.")


def _interpretar_respuesta(respuesta: dict) -> dict:
    textos = _extraer_textos(respuesta)
    try:
        return json.loads("\n".join(textos))
    except json.JSONDecodeError:
        raise ErrorIdentidad(503, "La IA no devolvió un resultado legible. Probá de nuevo.")


def _extraer_textos(respuesta: dict) -> list[str]:
    textos = []
    for elemento in respuesta.get("output", []):
        textos.extend(_extraer_texto_elemento(elemento))
    return textos


def _extraer_texto_elemento(elemento: dict) -> list[str]:
    return [
        parte["text"]
        for parte in elemento.get("content", [])
        if parte.get("type") == "output_text" and parte.get("text")
    ]
