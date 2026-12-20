# Archivo: backend/test_roles_conteo_viajes.py
import sqlite3
from types import SimpleNamespace

import pytest

from modulos.viajes.casos_uso.roles import ErrorCambioRoles, GestorRolesViaje
from modulos.viajes.persistencia.roles_viaje import contar_viajes_registrados


def test_contar_viajes_incluye_todos_los_estados():
    con = sqlite3.connect(":memory:")
    con.execute(
        """
        CREATE TABLE viajes (
            id TEXT,
            conductor_id TEXT,
            estado TEXT
        )
        """
    )
    con.executemany(
        "INSERT INTO viajes (id, conductor_id, estado) VALUES (?, ?, ?)",
        [
            ("viaje-1", "conductor-1", "publicado"),
            ("viaje-2", "conductor-1", "completo"),
            ("viaje-3", "conductor-1", "cancelado"),
            ("viaje-4", "otro-conductor", "publicado"),
        ],
    )

    assert contar_viajes_registrados(con, "conductor-1") == 3
    assert contar_viajes_registrados(con, "otro-conductor") == 1
    assert contar_viajes_registrados(con, "sin-viajes") == 0

    con.close()


def test_bloqueo_de_conductor_informa_codigo_y_cantidad():
    repositorio = SimpleNamespace(
        contar_viajes_registrados=lambda _con, _uid: 3,
        tiene_reservas_activas=lambda _con, _uid: False,
    )

    gestor = GestorRolesViaje(repositorio_roles=repositorio)

    with pytest.raises(ErrorCambioRoles) as resultado:
        gestor._validar_dependencias_activas(
            object(),
            ["pasajero"],
            "conductor-1",
        )

    assert resultado.value.codigo == "viajes_asociados"
    assert resultado.value.cantidad == 3