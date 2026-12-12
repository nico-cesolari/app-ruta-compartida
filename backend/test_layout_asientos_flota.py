# Archivo: backend/test_layout_asientos_flota.py
"""Regresiones para preservar el plano de asientos y respetar el snapshot de flota."""
from __future__ import annotations

import json
import sqlite3

import pytest

from modulos.viajes.asientos import clasificar_tipo_vehiculo, generar_layout_asientos
from modulos.viajes.persistencia import asientos as repositorio_asientos
from modulos.viajes import estado_asientos as modulo_estado


def test_metadatos_asientos_usan_tipo_y_snapshot_del_viaje():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY,
            conductor_id TEXT NOT NULL,
            asientos_totales INTEGER,
            asientos_no_disponibles TEXT,
            asientos_ocupados_conductor TEXT,
            tipo_vehiculo TEXT,
            vehiculo_marca_modelo_snapshot TEXT
        );
        CREATE TABLE perfiles_conductor (
            usuario_id TEXT PRIMARY KEY,
            marca_modelo TEXT
        );
        INSERT INTO viajes VALUES (
            'viaje-1', 'conductor-1', 20, '[]', '[]', 'colectivo', 'Mercedes-Benz Sprinter'
        );
        INSERT INTO perfiles_conductor VALUES ('conductor-1', 'Toyota Corolla');
        """
    )
    # La consulta no debe usar el perfil actual: el viaje conserva su snapshot.
    meta = repositorio_asientos.obtener_metadatos(con, "viaje-1")

    assert meta["tipo_vehiculo"] == "colectivo"
    assert meta["vehiculo_marca_modelo_snapshot"] == "Mercedes-Benz Sprinter"
    assert meta["vehiculo_marca_modelo_snapshot"] != "Toyota Corolla"
    con.close()


def test_tipo_colectivo_prevalece_sobre_modelo_snapshot(monkeypatch):
    monkeypatch.setattr(
        modulo_estado, "obtener_metadatos",
        lambda *_: {
            "asientos_totales": 20,
            "asientos_no_disponibles": "[]",
            "asientos_ocupados_conductor": "[]",
            "tipo_vehiculo": "colectivo",
            "vehiculo_marca_modelo_snapshot": "Toyota Corolla",
        },
    )
    monkeypatch.setattr(modulo_estado, "obtener_reservas_activas", lambda *_: [])

    estado = modulo_estado.estado_asientos(
        object(), "viaje-colectivo", None,
        persistir_reparaciones=False,
    )

    primera_fila_trasera = next(
        item for item in estado["layout_asientos"]
        if item["id"].startswith("rear")
    )
    assert primera_fila_trasera["width"] == 17.5
    assert len([item for item in estado["layout_asientos"] if item["rol"] == "pasajero"]) == 20


def test_layout_guardado_valido_conserva_geometria_personalizada(monkeypatch):
    layout = generar_layout_asientos(20, "colectivo")
    layout_personalizado = [dict(item) for item in layout]
    layout_personalizado[1]["x"] += 1.25
    escrituras = []

    monkeypatch.setattr(
        modulo_estado, "obtener_metadatos",
        lambda *_: {
            "asientos_totales": 20,
            "asientos_no_disponibles": "[]",
            "asientos_ocupados_conductor": "[]",
            "tipo_vehiculo": "colectivo",
            "vehiculo_marca_modelo_snapshot": "Toyota Corolla",
            "vehiculo_marca_modelo": "Toyota Corolla",
        },
    )
    monkeypatch.setattr(modulo_estado, "obtener_reservas_activas", lambda *_: [])
    monkeypatch.setattr(
        modulo_estado, "guardar_layout",
        lambda *args: escrituras.append(("layout", args)),
    )
    monkeypatch.setattr(
        modulo_estado, "guardar_asientos_reserva",
        lambda *args: escrituras.append(("reserva", args)),
    )

    estado = modulo_estado.estado_asientos(
        object(), "viaje-colectivo", json.dumps(layout_personalizado),
    )

    assert estado["layout_asientos"][1]["x"] == pytest.approx(layout_personalizado[1]["x"])
    assert escrituras == []


@pytest.mark.parametrize(
    ("modelo", "esperado"),
    [
        ("Renault Master", "utilitario"),
        ("Mercedes Sprinter", "utilitario"),
        ("Colectivo urbano", "transporte"),
        ("Camión Iveco", "camion"),
        ("Camioneta Toyota Hilux", "utilitario"),
        ("Advanced", "auto"),
        ("Buscador", "auto"),
        ("Mastercard", "auto"),
    ],
)
def test_clasificador_requiere_palabras_completas(modelo, esperado):
    assert clasificar_tipo_vehiculo(modelo) == esperado



@pytest.mark.parametrize(("solicitadas", "esperadas"), [(1, 1), (2, 2), (12, 2)])
def test_camion_respeta_su_capacidad_real(solicitadas, esperadas):
    layout = generar_layout_asientos(solicitadas, "Camión Iveco")
    conductores = [asiento for asiento in layout if asiento["rol"] == "conductor"]
    pasajeros = [asiento for asiento in layout if asiento["rol"] == "pasajero"]

    assert len(conductores) == 1
    assert len(pasajeros) == esperadas
    assert len({asiento["y"] for asiento in layout}) == 1


def test_camion_tiene_hasta_dos_plazas_de_pasajero_en_la_cabina():
    layout = generar_layout_asientos(12, "Camión Iveco")
    conductores = [asiento for asiento in layout if asiento["rol"] == "conductor"]
    pasajeros = [asiento for asiento in layout if asiento["rol"] == "pasajero"]

    assert len(conductores) == 1
    assert len(pasajeros) == 2
    assert len({asiento["y"] for asiento in layout}) == 1
    assert all(asiento["id"].startswith("front_") for asiento in pasajeros)
