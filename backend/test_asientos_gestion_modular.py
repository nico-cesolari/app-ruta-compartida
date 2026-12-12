# Archivo: backend/test_asientos_gestion_modular.py
"""Pruebas del repositorio de gestión de asientos."""
from __future__ import annotations

import json
import sqlite3

from modulos.viajes import repositorio_gestion_asientos as repositorio
from modulos.viajes.casos_uso.gestion_asientos import (
    ErrorGestionAsientos, _validar_selecciones,
)


def _conexion() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute(
        """CREATE TABLE viajes (
            id TEXT PRIMARY KEY, conductor_id TEXT, estado TEXT,
            layout_asientos TEXT, asientos_totales INTEGER,
            asientos_no_disponibles TEXT, asientos_ocupados_conductor TEXT,
            asientos_disponibles INTEGER
        )"""
    )
    con.execute(
        """INSERT INTO viajes
           (id, conductor_id, estado, layout_asientos, asientos_totales,
            asientos_no_disponibles, asientos_ocupados_conductor, asientos_disponibles)
           VALUES ('viaje-1', 'conductor-1', 'publicado', '[]', 4, '[]', '[]', 4)"""
    )
    return con


def test_consultar_y_actualizar_asientos_solo_del_conductor() -> None:
    con = _conexion()
    viaje = repositorio.obtener_viaje_para_gestion(con, "viaje-1", "conductor-1")
    assert viaje["asientos_totales"] == 4
    assert repositorio.obtener_viaje_para_gestion(
        con, "viaje-1", "otro-conductor"
    ) is None

    repositorio.guardar_estado_asientos(
        con, "viaje-1", "conductor-1", ["rear_left"], ["front_right"], 2, "publicado"
    )

    actualizado = con.execute(
        """SELECT asientos_no_disponibles, asientos_ocupados_conductor,
                  asientos_disponibles FROM viajes WHERE id = 'viaje-1'"""
    ).fetchone()
    assert json.loads(actualizado["asientos_no_disponibles"]) == ["rear_left"]
    assert json.loads(actualizado["asientos_ocupados_conductor"]) == ["front_right"]
    assert actualizado["asientos_disponibles"] == 2
    con.close()


def test_recalcular_disponibilidad_conserva_asientos_de_solicitudes_pendientes():
    from modulos.viajes.casos_uso.gestion_asientos import _calcular_disponibilidad

    viaje = {"asientos_totales": 4, "estado": "publicado"}
    estado = {
        "asientos_ocupados": ["rear_left"],
        "asientos_ocupados_conductor": [],
        "asientos_reservados": ["rear_left", "rear_right"],
    }

    disponibles, nuevo_estado = _calcular_disponibilidad(
        viaje, estado, [], [],
    )

    assert disponibles == 2
    assert nuevo_estado == "publicado"


def test_gestion_asientos_rechaza_ids_vacios_y_espacios() -> None:
    for seleccion in ([""], ["   "], ["rear_left", ""]):
        try:
            _validar_selecciones(seleccion, [], {"rear_left"})
        except ErrorGestionAsientos as error:
            assert error.codigo == "dato_invalido"
        else:
            raise AssertionError("Se aceptó un identificador de asiento vacío")


def test_gestion_asientos_rechaza_ids_desconocidos_y_solapados() -> None:
    for no_disponibles, ocupados in (
        (["inexistente"], []),
        (["rear_left"], ["rear_left"]),
    ):
        try:
            _validar_selecciones(no_disponibles, ocupados, {"rear_left"})
        except ErrorGestionAsientos as error:
            assert error.codigo == "dato_invalido"
        else:
            raise AssertionError("Se aceptó una selección inconsistente")
