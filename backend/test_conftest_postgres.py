# Archivo: backend/test_conftest_postgres.py
"""Contratos del fixture de integración PostgreSQL."""
from __future__ import annotations


def test_fixture_postgres_apunta_a_la_base_descartable(conexion_postgres_con_esquema):
    fila = conexion_postgres_con_esquema.execute(
        "SELECT current_database() AS nombre"
    ).fetchone()

    assert fila["nombre"] == "ruta_compartida_test"

    tablas = {
        fila["nombre"]
        for fila in conexion_postgres_con_esquema.execute(
            """SELECT tablename AS nombre
               FROM pg_catalog.pg_tables
               WHERE schemaname = current_schema()"""
        ).fetchall()
    }
    assert {"usuarios", "viajes", "paquetes"} <= tablas
