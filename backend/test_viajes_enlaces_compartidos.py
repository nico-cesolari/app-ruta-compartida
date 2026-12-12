# Archivo: backend/test_viajes_enlaces_compartidos.py
"""Pruebas de unicidad e idempotencia para enlaces cortos de viajes."""
import sqlite3

from compartido.migraciones import _migrar_enlaces_compartidos_viajes
from modulos.viajes.persistencia.enlaces_compartidos import (
    obtener_o_crear_codigo_compartido,
    obtener_viaje_id_por_codigo,
)


def _conexion_prueba():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys = ON")
    con.execute("CREATE TABLE viajes (id TEXT PRIMARY KEY)")
    con.execute("INSERT INTO viajes (id) VALUES ('viaje-1')")
    con.execute("INSERT INTO viajes (id) VALUES ('viaje-2')")
    _migrar_enlaces_compartidos_viajes(con)
    return con


def test_codigo_compartido_es_corto_estable_y_no_expone_el_id():
    con = _conexion_prueba()
    codigo = obtener_o_crear_codigo_compartido(con, "viaje-1")

    assert len(codigo) == 8
    assert codigo.isalnum()
    assert codigo == codigo.upper()
    assert codigo != "VIAJE-1"
    assert obtener_o_crear_codigo_compartido(con, "viaje-1") == codigo
    assert obtener_viaje_id_por_codigo(con, codigo) == "viaje-1"
    con.close()


def test_codigos_de_viajes_diferentes_no_colisionan():
    con = _conexion_prueba()
    primero = obtener_o_crear_codigo_compartido(con, "viaje-1")
    segundo = obtener_o_crear_codigo_compartido(con, "viaje-2")

    assert primero != segundo
    assert obtener_viaje_id_por_codigo(con, primero) == "viaje-1"
    assert obtener_viaje_id_por_codigo(con, segundo) == "viaje-2"
    con.close()


def test_codigo_invalido_o_eliminado_no_resuelve_un_viaje():
    con = _conexion_prueba()
    assert obtener_viaje_id_por_codigo(con, "corto") is None
    assert obtener_viaje_id_por_codigo(con, "!@#$%^&*") is None

    codigo = obtener_o_crear_codigo_compartido(con, "viaje-1")
    con.execute("DELETE FROM viajes WHERE id = 'viaje-1'")

    assert obtener_viaje_id_por_codigo(con, codigo) is None
    con.close()
