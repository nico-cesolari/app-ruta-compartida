# Archivo: backend/test_publicacion_validaciones.py
"""Regresiones de validación para la publicación de viajes."""
from __future__ import annotations

from types import SimpleNamespace

import pytest

from modulos.viajes.servicio_publicacion import (
    ErrorPublicacion,
    _normalizar_paradas,
    _preparar_asientos,
    _validar_asientos_iniciales,
    _validar_condiciones,
    _validar_capacidad_vehiculo,
    _validar_extremos_distintos,
)


def test_error_publicacion_es_un_error_de_entrada():
    assert issubclass(ErrorPublicacion, ValueError)


@pytest.mark.parametrize(
    "body",
    [
        SimpleNamespace(acepta_mascotas=True, condiciones_mascotas="  ", acepta_bebes=False, condiciones_bebes=""),
        SimpleNamespace(acepta_mascotas=False, condiciones_mascotas="", acepta_bebes=True, condiciones_bebes=""),
    ],
)
def test_condiciones_invalidas_se_exponen_como_error_publicacion(body):
    with pytest.raises(ErrorPublicacion):
        _validar_condiciones(body)


def test_condiciones_aceptan_emoji_si_estan_acompanados_de_texto_util():
    body = SimpleNamespace(
        acepta_mascotas=True,
        condiciones_mascotas="🐶 perro con correa",
        acepta_bebes=True,
        condiciones_bebes="Sillita infantil 👶",
    )
    _validar_condiciones(body)


@pytest.mark.parametrize("condiciones", ["🐶😺🚗", "!!!", "   "])
def test_condiciones_no_aceptan_solo_emojis_o_simbolos(condiciones):
    body = SimpleNamespace(
        acepta_mascotas=True,
        condiciones_mascotas=condiciones,
        acepta_bebes=False,
        condiciones_bebes="",
    )
    with pytest.raises(ErrorPublicacion):
        _validar_condiciones(body)


def test_extremos_iguales_se_exponen_como_error_publicacion():
    body = SimpleNamespace(origen_tipo="lugar", destino_tipo="lugar")
    with pytest.raises(ErrorPublicacion):
        _validar_extremos_distintos(body, ("Córdoba", None), (" córdoba ", None))


@pytest.mark.parametrize("asientos", [["front_right", "front_right"], ["desconocido"]])
def test_asientos_iniciales_invalidos_se_exponen_como_error_publicacion(asientos):
    layout = [{"id": "front_right", "rol": "pasajero"}]
    with pytest.raises(ErrorPublicacion):
        _validar_asientos_iniciales(layout, asientos)


def test_preparar_asientos_resta_los_ocupados_y_no_disponibles():
    from modulos.viajes.asientos import generar_layout_asientos

    layout = generar_layout_asientos(4, "auto")
    pasajeros = [asiento["id"] for asiento in layout if asiento["rol"] == "pasajero"]
    body = SimpleNamespace(
        tipo_vehiculo="auto",
        asientos_totales=4,
        layout_asientos=layout,
        asientos_no_disponibles=[pasajeros[0]],
        asientos_ocupados_conductor=[pasajeros[1]],
    )

    resultado_layout, no_disponibles, ocupados, disponibles, _estado = _preparar_asientos(body, "auto")

    assert len([asiento for asiento in resultado_layout if asiento["rol"] == "pasajero"]) == 4
    assert no_disponibles == [pasajeros[0]]
    assert ocupados == [pasajeros[1]]
    assert disponibles == 2


def test_preparar_asientos_rechaza_un_asiento_duplicado_en_dos_estados():
    from modulos.viajes.asientos import generar_layout_asientos

    layout = generar_layout_asientos(4, "auto")
    asiento = next(item["id"] for item in layout if item["rol"] == "pasajero")
    body = SimpleNamespace(
        tipo_vehiculo="auto",
        asientos_totales=4,
        layout_asientos=layout,
        asientos_no_disponibles=[asiento],
        asientos_ocupados_conductor=[asiento],
    )

    with pytest.raises(ErrorPublicacion, match="deshabilitado y ocupado"):
        _preparar_asientos(body, "auto")


def test_parada_invalida_se_expone_como_error_publicacion():
    with pytest.raises(ErrorPublicacion):
        _normalizar_paradas(["x"])



@pytest.mark.parametrize("cantidad", [3, 5, 60])
def test_publicacion_rechaza_mas_de_dos_plazas_en_un_camion(cantidad):
    body = SimpleNamespace(tipo_vehiculo="auto", asientos_totales=cantidad)

    with pytest.raises(ErrorPublicacion, match="hasta dos plazas"):
        _validar_capacidad_vehiculo(body, "Camión Iveco")


def test_publicacion_admite_dos_plazas_en_un_camion():
    body = SimpleNamespace(tipo_vehiculo="auto", asientos_totales=2)

    _validar_capacidad_vehiculo(body, "Camión Iveco")


def test_publicacion_no_confunde_camioneta_con_camion():
    body = SimpleNamespace(tipo_vehiculo="auto", asientos_totales=4)

    _validar_capacidad_vehiculo(body, "Camioneta Toyota Hilux")
