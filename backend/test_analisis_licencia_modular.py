# Archivo: backend/test_analisis_licencia_modular.py
"""Pruebas del adaptador de análisis asistido de licencias."""
from __future__ import annotations

import pytest
from modulos.identidad.errores import ErrorIdentidad

from modulos.identidad.servicio_analisis_licencia import (
    _crear_payload,
    _interpretar_respuesta,
)


def test_payload_envia_la_imagen_y_exige_json_estructurado() -> None:
    payload = _crear_payload("data:image/png;base64,abc", "modelo-prueba")
    assert payload["model"] == "modelo-prueba"
    assert payload["text"] == {"format": {"type": "json_object"}}
    contenido = payload["input"][0]["content"]
    assert contenido[1] == {
        "type": "input_image",
        "image_url": "data:image/png;base64,abc",
        "detail": "high",
    }


def test_interpreta_el_json_devuelto_por_el_proveedor() -> None:
    resultado = _interpretar_respuesta(
        {"output": [{"content": [{"type": "output_text", "text": '{"legible": true}'}]}]}
    )
    assert resultado == {"legible": True}


def test_rechaza_respuesta_que_no_contiene_json_valido() -> None:
    with pytest.raises(ErrorIdentidad) as error:
        _interpretar_respuesta(
            {"output": [{"content": [{"type": "output_text", "text": "no es json"}]}]}
        )
    assert error.value.codigo_http == 503
