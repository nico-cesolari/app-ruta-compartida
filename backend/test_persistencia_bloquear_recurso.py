# Archivo: backend/test_persistencia_bloquear_recurso.py
"""Pruebas de locks por recurso en los adaptadores de persistencia."""
from __future__ import annotations

from compartido import persistencia


class ConexionFalsa:
    def __init__(self, en_transaccion: bool = False):
        self.in_transaction = en_transaccion
        self.consultas = []

    def execute(self, consulta, parametros=None):
        self.consultas.append((consulta, parametros))


def test_postgres_bloquea_solo_el_recurso_solicitado(monkeypatch):
    con = ConexionFalsa()
    monkeypatch.setattr(persistencia, "usa_postgres", True)

    persistencia.bloquear_recurso(con, "viaje:viaje-42")

    assert con.consultas == [
        ("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))", ("viaje:viaje-42",))
    ]


def test_sqlite_inicia_transaccion_inmediata_para_un_recurso(monkeypatch):
    con = ConexionFalsa()
    monkeypatch.setattr(persistencia, "usa_postgres", False)

    persistencia.bloquear_recurso(con, "viaje:viaje-42")

    assert con.consultas == [("BEGIN IMMEDIATE", None)]


def test_sqlite_no_inicia_otra_transaccion_si_ya_hay_una(monkeypatch):
    con = ConexionFalsa(en_transaccion=True)
    monkeypatch.setattr(persistencia, "usa_postgres", False)

    persistencia.bloquear_recurso(con, "viaje:viaje-42")

    assert con.consultas == []
