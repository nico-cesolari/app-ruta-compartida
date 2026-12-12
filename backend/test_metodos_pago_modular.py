# Archivo: backend/test_metodos_pago_modular.py
"""Pruebas del repositorio modular de métodos de pago."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager

from modulos.pagos import repositorio as fachada
from modulos.pagos.persistencia import metodos_pago as repositorio


def _conexion(monkeypatch) -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute(
        """CREATE TABLE metodos_pago (
            id TEXT PRIMARY KEY, usuario_id TEXT, tipo TEXT, titular TEXT,
            ultimos4 TEXT, marca TEXT, principal INTEGER, creado INTEGER,
            finalidad TEXT,
            referencia TEXT
        )"""
    )

    @contextmanager
    def abrir():
        yield con

    monkeypatch.setattr(repositorio, "conexion", abrir)
    return con


def test_primer_metodo_es_principal_y_luego_se_respeta_la_seleccion(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    repositorio.agregar_metodo_pago(_metodo("m1", 100))
    repositorio.agregar_metodo_pago(_metodo("m2", 200))

    lista = repositorio.listar_metodos_pago("u1")

    assert [(fila["id"], fila["principal"]) for fila in lista] == [("m1", 1), ("m2", 0)]
    assert repositorio.marcar_metodo_principal("u1", "m2") is True
    lista = repositorio.listar_metodos_pago("u1")
    assert [(fila["id"], fila["principal"]) for fila in lista] == [("m2", 1), ("m1", 0)]
    con.close()


def test_eliminar_principal_promueve_el_metodo_mas_reciente(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    repositorio.agregar_metodo_pago(_metodo("m1", 100))
    repositorio.agregar_metodo_pago(_metodo("m2", 200))

    eliminado = repositorio.eliminar_metodo_pago("u1", "m1")
    lista = repositorio.listar_metodos_pago("u1")

    assert eliminado is True
    assert [(fila["id"], fila["principal"]) for fila in lista] == [("m2", 1)]
    assert repositorio.eliminar_metodo_pago("otro", "m2") is False
    con.close()


def test_finalidad_y_propiedad_aislan_metodos_de_pago(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    repositorio.agregar_metodo_pago(_metodo("pago", 100))
    cobro = _metodo("cobro", 200)
    cobro["finalidad"] = "cobro"
    repositorio.agregar_metodo_pago(cobro)

    assert [fila["id"] for fila in repositorio.listar_metodos_pago("u1", "pago")] == ["pago"]
    assert [fila["id"] for fila in repositorio.listar_metodos_pago("u1", "cobro")] == ["cobro"]
    assert repositorio.marcar_metodo_principal("u2", "pago") is False
    con.close()


def _metodo(metodo_id: str, creado: int) -> dict:
    return {
        "id": metodo_id, "usuario_id": "u1", "tipo": "tarjeta",
        "titular": "Ana", "ultimos4": "4242", "marca": "Visa",
        "creado": creado, "finalidad": "pago", "referencia": None,
    }


def test_fachada_historica_reexporta_operaciones_de_metodos() -> None:
    assert fachada.listar_metodos_pago is repositorio.listar_metodos_pago
    assert fachada.agregar_metodo_pago is repositorio.agregar_metodo_pago
    assert fachada.marcar_metodo_principal is repositorio.marcar_metodo_principal
    assert fachada.eliminar_metodo_pago is repositorio.eliminar_metodo_pago
