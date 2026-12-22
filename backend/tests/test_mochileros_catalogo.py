# Archivo: backend/tests/test_mochileros_catalogo.py
"""Pruebas unitarias de catálogo y cálculo de distancia de Mochileros."""
from modulos.mochileros.catalogo import DESTINOS, buscar_destino, distancia_metros


def test_catalogo_tiene_trece_destinos_con_medalla():
    assert len(DESTINOS) == 13
    assert all(destino["id"] and destino["medalla"] for destino in DESTINOS)


def test_distancia_de_un_punto_a_si_mismo_es_cero():
    assert distancia_metros(-31.4167, -64.1833, -31.4167, -64.1833) == 0


def test_buscar_destino_no_inventa_coordenadas():
    assert buscar_destino("cordoba_capital") is not None
    assert buscar_destino("destino_desconocido") is None
