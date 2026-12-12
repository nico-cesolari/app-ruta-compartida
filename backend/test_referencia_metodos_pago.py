# Archivo: backend/test_referencia_metodos_pago.py
"""Pruebas del campo referencia separado para medios de cobro."""

import sqlite3

import pytest

from modulos.pagos.casos_uso.metodos_pago import (
    _datos_metodo,
)
from modulos.pagos.modelos import MetodoPagoBody
from modulos.pagos.persistencia.esquema import crear_tablas_pagos


def _usuario():
    return {"google_id": "conductor-1"}


def test_nuevo_metodo_mercadopago_separa_titular_y_referencia():
    url = "https://link.mercadopago.com.ar/rutacompartida"
    body = MetodoPagoBody(
        tipo="mercadopago",
        titular=url,
        ultimos4="0000",
        finalidad="cobro",
    )

    datos = _datos_metodo(body, _usuario(), lambda: "metodo-1", lambda: 100)

    assert datos["titular"] == "Mercado Pago"
    assert datos["referencia"] == url


def test_nuevo_metodo_acepta_referencia_explicita():
    url = "https://mpago.la/2abcde"
    body = MetodoPagoBody(
        tipo="mercadopago",
        titular="Mi cuenta",
        referencia=url,
        ultimos4="0000",
        finalidad="cobro",
    )

    datos = _datos_metodo(body, _usuario())

    assert datos["titular"] == "Mercado Pago"
    assert datos["referencia"] == url


@pytest.mark.parametrize(
    "url",
    [
        "http://link.mercadopago.com.ar/cuenta",
        "https://mercadopago-falso.example/cuenta",
        "javascript:alert(1)",
        "https://link.mercadopago.com.ar.evil.example/cuenta",
    ],
)
def test_rechaza_referencias_que_no_sean_enlaces_https_oficiales(url):
    body = MetodoPagoBody(
        tipo="mercadopago",
        titular=url,
        ultimos4="0000",
        finalidad="cobro",
    )

    with pytest.raises(ValueError, match="HTTPS válido"):
        _datos_metodo(body, _usuario())


def test_cliente_legacy_que_envia_link_en_titular_sigue_funcionando():
    url = "https://www.mercadopago.com.ar/link/de-pago"
    body = MetodoPagoBody(
        tipo="mercadopago",
        titular=url,
        ultimos4="0000",
        finalidad="cobro",
    )

    datos = _datos_metodo(body, _usuario())

    assert datos["referencia"] == url
    assert datos["titular"] == "Mercado Pago"


def test_migracion_mueve_links_historicos_a_referencia():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute("CREATE TABLE usuarios (google_id TEXT PRIMARY KEY)")
    con.execute("INSERT INTO usuarios VALUES ('conductor-1')")
    con.execute(
        """CREATE TABLE metodos_pago (
            id TEXT PRIMARY KEY,
            usuario_id TEXT NOT NULL,
            tipo TEXT NOT NULL,
            titular TEXT NOT NULL,
            ultimos4 TEXT NOT NULL,
            marca TEXT,
            principal INTEGER NOT NULL DEFAULT 0,
            creado INTEGER NOT NULL,
            finalidad TEXT NOT NULL DEFAULT 'pago'
        )"""
    )
    url = "https://link.mercadopago.com.ar/legacy"
    con.execute(
        """INSERT INTO metodos_pago
           (id, usuario_id, tipo, titular, ultimos4, principal, creado, finalidad)
           VALUES ('m1', 'conductor-1', 'mercadopago', ?, '0000', 1, 100, 'cobro')""",
        (url,),
    )

    crear_tablas_pagos(con)

    fila = con.execute(
        "SELECT titular, referencia FROM metodos_pago WHERE id = 'm1'"
    ).fetchone()
    assert tuple(fila) == ("Mercado Pago", url)
    con.close()


@pytest.mark.parametrize("identificador", ["abc", "alias_con_guion_bajo", "123456789012345678901"])
def test_alias_transferencia_rechaza_identificador_fuera_de_formato(identificador):
    body = MetodoPagoBody(
        tipo="transferencia",
        titular=identificador,
        ultimos4="0000",
        finalidad="cobro",
    )

    with pytest.raises(ValueError, match="alias de 6 a 20"):
        _datos_metodo(body, _usuario())


@pytest.mark.parametrize(
    "identificador",
    ["nico.cesolari", "MI-ALIAS-2026", "1234567890123456789012"],
)
def test_alias_transferencia_acepta_alias_o_cbu_cvu(identificador):
    body = MetodoPagoBody(
        tipo="transferencia",
        titular=identificador,
        ultimos4="0000",
        finalidad="cobro",
    )

    datos = _datos_metodo(body, _usuario())

    assert datos["titular"] == identificador
    assert datos["tipo"] == "transferencia"
