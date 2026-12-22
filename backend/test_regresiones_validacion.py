# Archivo: backend/test_regresiones_validacion.py
"""Pruebas de regresión para validación de adjuntos y consultas de soporte."""
from __future__ import annotations

import pytest
from fastapi import HTTPException

from modulos.mensajeria.validacion_archivos import _validar_texto
from modulos.soporte.persistencia.calificaciones import _filtro_busqueda


def test_texto_rechaza_byte_nulo_real():
    with pytest.raises(HTTPException) as error:
        _validar_texto(b"documento\x00corrupto", ".txt")
    assert error.value.status_code == 415


def test_texto_no_confunde_la_secuencia_visible_con_byte_nulo():
    _validar_texto(b"secuencia\\x00visible", ".txt")


def test_consulta_de_calificaciones_define_escape_de_un_caracter():
    where, parametros = _filtro_busqueda("ana")
    escape_sql = "ESCAPE '" + chr(92) + "'"
    assert where.count(escape_sql) == 3
    assert parametros == ["ana", "ana", "ana"]
