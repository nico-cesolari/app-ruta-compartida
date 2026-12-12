# Archivo: backend/test_pasajeros_guardados_modular.py
"""Pruebas de persistencia de pasajeros guardados."""
from __future__ import annotations

import sqlite3

from modulos.viajes import repositorio_pasajeros_guardados as repositorio


def _conexion() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute(
        """CREATE TABLE pasajeros_guardados (
            id TEXT PRIMARY KEY, propietario_id TEXT, usuario_id TEXT,
            nombre TEXT, apellido TEXT, fecha_nacimiento TEXT, nacionalidad TEXT,
            genero TEXT, creado TEXT, actualizado TEXT
        )"""
    )
    return con


def _datos_pasajero(usuario_id: str | None = None) -> dict:
    return {
        "usuario_id": usuario_id, "nombre": "Lucía", "apellido": "Pérez",
        "fecha_nacimiento": "1990-04-12", "nacionalidad": "Argentina",
        "genero": "Femenino",
    }


def test_insertar_y_listar_pasajero_por_propietario() -> None:
    con = _conexion()
    repositorio.insertar_pasajero(con, "pasajero-1", "propietario-1", _datos_pasajero(), "2026-11-01")
    filas = repositorio.listar_pasajeros(con, "propietario-1")
    assert [fila["id"] for fila in filas] == ["pasajero-1"]
    assert repositorio.listar_pasajeros(con, "otro-propietario") == []
    con.close()


def test_deduplicar_invitados_y_actualizar_sus_datos() -> None:
    con = _conexion()
    repositorio.insertar_pasajero(con, "pasajero-1", "propietario-1", _datos_pasajero(), "2026-11-01")
    existente = repositorio.buscar_invitado(con, "propietario-1", "Lucía", "Pérez")
    assert existente["id"] == "pasajero-1"
    datos = _datos_pasajero()
    datos["nacionalidad"] = "Uruguaya"
    repositorio.actualizar_invitado(con, "pasajero-1", "propietario-1", datos, "2026-11-02")
    fila = repositorio.obtener_pasajero(con, "pasajero-1")
    assert fila["nacionalidad"] == "Uruguaya"
    assert fila["actualizado"] == "2026-11-02"
    con.close()


def test_eliminar_pasajero_requiere_el_propietario() -> None:
    con = _conexion()
    repositorio.insertar_pasajero(con, "pasajero-1", "propietario-1", _datos_pasajero(), "2026-11-01")
    assert not repositorio.eliminar_pasajero(con, "pasajero-1", "otro-propietario")
    assert repositorio.eliminar_pasajero(con, "pasajero-1", "propietario-1")
    assert repositorio.obtener_pasajero(con, "pasajero-1") is None
    con.close()
