# Archivo: backend/test_propiedades_asientos.py
"""Propiedades geométricas y de disponibilidad de los asientos."""
from __future__ import annotations

import pytest
from hypothesis import given, settings, strategies as st

from modulos.viajes.asientos import (
    generar_layout_asientos,
    normalizar_layout_asientos,
)
from modulos.viajes.estado_asientos import estado_asientos


MODELOS = st.sampled_from(
    [
        "Sedán",
        "Toyota Corolla",
        "Ford Transit",
        "Renault Kangoo",
        "Mercedes Sprinter",
        "Colectivo urbano",
    ]
)


@given(cantidad=st.integers(min_value=1, max_value=60), modelo=MODELOS)
@settings(max_examples=100, deadline=None)
def test_layout_generado_conserva_capacidad_y_geometria(cantidad, modelo):
    """Cada capacidad genera plazas únicas y dentro del plano."""
    layout = generar_layout_asientos(cantidad, modelo)
    pasajeros = [asiento for asiento in layout if asiento["rol"] == "pasajero"]
    conductores = [asiento for asiento in layout if asiento["rol"] == "conductor"]

    assert len(pasajeros) == cantidad
    assert len(conductores) == 1
    assert len({asiento["id"] for asiento in layout}) == len(layout)

    for asiento in layout:
        assert 0 <= asiento["x"] < 100
        assert 0 <= asiento["y"] < 100
        assert 0 < asiento["width"] <= 100
        assert 0 < asiento["height"] <= 100
        assert asiento["x"] + asiento["width"] <= 100
        assert asiento["y"] + asiento["height"] <= 100


@given(cantidad=st.integers(min_value=1, max_value=60), modelo=MODELOS)
@settings(max_examples=60, deadline=None)
def test_normalizacion_preserva_asientos_validos(cantidad, modelo):
    """Normalizar un layout generado conserva identidad y cantidad de plazas."""
    original = generar_layout_asientos(cantidad, modelo)
    normalizado = normalizar_layout_asientos(original)

    assert [item["id"] for item in normalizado] == [
        item["id"] for item in original
    ]
    assert sum(item["rol"] == "pasajero" for item in normalizado) == cantidad


@pytest.mark.parametrize(
    ("cantidad", "modelo"),
    [
        (1, "Toyota Corolla"),
        (2, "Sedán"),
        (4, "Renault Kangoo"),
        (5, "Ford Focus"),
        (8, "Ford Transit"),
        (12, "Mercedes Sprinter"),
        (20, "Colectivo urbano"),
    ],
)
def test_estado_asientos_sin_reservas_refleja_capacidad_real(
    conexion_con_esquema, cantidad, modelo
):
    """El estado de disponibilidad parte de la capacidad persistida del viaje."""
    con = conexion_con_esquema
    viaje_id = f"viaje-propiedad-{cantidad}"
    conductor_id = "conductor-propiedad"

    con.execute(
        "INSERT INTO usuarios (google_id, email) VALUES (?, ?)",
        (conductor_id, "conductor@example.test"),
    )
    con.execute(
        """INSERT INTO viajes (
            id, conductor_id, fecha_salida, origen_tipo, origen,
            destino_tipo, destino, asientos_totales, asientos_disponibles, creado
        ) VALUES (?, ?, ?, 'lugar', 'Origen', 'lugar', 'Destino', ?, ?, ?)""",
        (
            viaje_id,
            conductor_id,
            "2030-01-01T10:00:00",
            cantidad,
            cantidad,
            "2030-01-01",
        ),
    )

    estado = estado_asientos(
        con,
        viaje_id,
        None,
        cantidad,
        modelo,
        persistir_reparaciones=False,
    )

    assert estado["asientos_disponibles"] == cantidad
    assert estado["asientos_ocupados"] == []
    assert estado["asientos_bloqueados"] == []
    assert sum(
        asiento["rol"] == "pasajero"
        for asiento in estado["layout_asientos"]
    ) == cantidad
