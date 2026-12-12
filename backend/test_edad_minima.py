# Archivo: backend/test_edad_minima.py
from datetime import date, timedelta

import pytest
from pydantic import ValidationError

from modulos.identidad.modelos import (
    LoginAppleBody,
    LoginGoogleBody,
    PerfilBody,
    RegistroBody,
    validar_fecha_nacimiento_adulto,
)


def _fecha_adulto() -> str:
    return (date.today() - timedelta(days=25 * 365 + 10)).isoformat()


def _fecha_con_edad(anios: int) -> str:
    hoy = date.today()
    try:
        return hoy.replace(year=hoy.year - anios).isoformat()
    except ValueError:
        return hoy.replace(year=hoy.year - anios, day=28).isoformat()


def _fecha_menor() -> str:
    return _fecha_con_edad(12)


def test_persona_de_trece_anos_puede_continuar():
    fecha = _fecha_con_edad(13)
    assert validar_fecha_nacimiento_adulto(fecha) == fecha
    assert RegistroBody(
        email="persona@example.com",
        password="contrasenasegura15",
        fecha_nacimiento=fecha,
    ).fecha_nacimiento == fecha


def test_fecha_adulta_es_aceptada_y_normalizada():
    fecha = _fecha_adulto()
    assert validar_fecha_nacimiento_adulto(fecha) == fecha
    assert RegistroBody(
        email="persona@example.com",
        password="contrasenasegura15",
        fecha_nacimiento=fecha,
    ).fecha_nacimiento == fecha


@pytest.mark.parametrize(
    "modelo, datos",
    [
        (RegistroBody, {"email": "persona@example.com", "password": "contrasenasegura15"}),
        (RegistroBody, {"email": "persona@example.com", "password": "contrasenasegura15", "fecha_nacimiento": _fecha_menor()}),
        (LoginGoogleBody, {"id_token": "x" * 50, "fecha_nacimiento": _fecha_menor()}),
        (LoginAppleBody, {"identity_token": "x" * 50, "fecha_nacimiento": _fecha_menor()}),
    ],
)
def test_alta_y_oauth_rechazan_fecha_ausente_o_menor(modelo, datos):
    with pytest.raises(ValidationError):
        modelo(**datos)


def test_perfil_no_puede_guardar_fecha_de_menor():
    with pytest.raises(ValidationError):
        PerfilBody(fecha_nacimiento=_fecha_menor())


@pytest.mark.parametrize("fecha", ["", "2000-1-01", "2000-02-30", "2099-01-01"])
def test_rechaza_fechas_incompletas_imposibles_o_futuras(fecha):
    with pytest.raises(ValueError):
        validar_fecha_nacimiento_adulto(fecha)
