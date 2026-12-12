# Archivo: backend/test_persistencia_bloqueos.py
"""Pruebas de bloqueo transaccional de recursos."""

from __future__ import annotations

import sqlite3

from compartido import persistencia


def test_bloquear_recursos_postgres_adquiere_locks_en_una_consulta(monkeypatch):
    monkeypatch.setattr(persistencia, "usa_postgres", True)

    class ConexionFalsa:
        def __init__(self):
            self.consultas = []

        def execute(self, consulta, parametros=()):
            self.consultas.append((consulta, parametros))

    con = ConexionFalsa()
    persistencia.bloquear_recursos(
        con,
        ["viaje:z", "viaje:a", "viaje:z", "", None],
    )

    assert len(con.consultas) == 1
    consulta, parametros = con.consultas[0]
    assert "pg_advisory_xact_lock" in consulta
    assert "hashtextextended" in consulta
    assert "unnest(?::text[])" in consulta
    assert "ORDER BY recursos.recurso" in consulta
    assert parametros == (["viaje:a", "viaje:z"],)


def test_bloquear_recursos_sqlite_inicia_una_transaccion_de_escritura(monkeypatch):
    monkeypatch.setattr(persistencia, "usa_postgres", False)
    con = sqlite3.connect(":memory:")

    assert con.in_transaction is False
    persistencia.bloquear_recursos(con, ["identidad:b", "identidad:a"])
    assert con.in_transaction is True

    # Volver a adquirir el conjunto en la misma transacción no intenta abrir
    # un segundo BEGIN IMMEDIATE ni interrumpe la operación.
    persistencia.bloquear_recursos(con, ["identidad:c"])
    assert con.in_transaction is True
    con.rollback()
    con.close()
