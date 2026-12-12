# Archivo: backend/test_autorizacion_conductor_flota.py
"""Regresiones para la autorización del rol conductor sobre la flota nueva."""
from __future__ import annotations

import sqlite3

import pytest

from modulos.identidad.casos_uso.autorizacion import exigir_rol
from modulos.identidad.errores import ErrorAccesoIdentidad


def _conexion():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE roles_usuario (usuario_id TEXT NOT NULL, rol TEXT NOT NULL);
        CREATE TABLE licencias_conducir (
            usuario_id TEXT PRIMARY KEY,
            estado TEXT NOT NULL,
            vencimiento TEXT
        );
        CREATE TABLE vehiculos_conductor (
            id TEXT PRIMARY KEY,
            usuario_id TEXT NOT NULL,
            estado TEXT NOT NULL,
            estado_patente TEXT NOT NULL
        );
        INSERT INTO roles_usuario VALUES ('usuario-1', 'conductor');
        INSERT INTO roles_usuario VALUES ('usuario-1', 'pasajero');
        INSERT INTO licencias_conducir
            VALUES ('usuario-1', 'validada', '2099-12-31');
        """
    )
    return con


def test_autorizacion_conductor_usa_flota_nueva_sin_tabla_legacy():
    con = _conexion()
    con.execute(
        "INSERT INTO vehiculos_conductor VALUES ('vehiculo-1', 'usuario-1', 'activo', 'verificada')"
    )
    cambios_antes = con.total_changes

    exigir_rol(con, "usuario-1", "conductor")

    assert con.total_changes == cambios_antes
    assert [
        fila[0] for fila in con.execute(
            "SELECT rol FROM roles_usuario WHERE usuario_id = 'usuario-1' ORDER BY rol"
        ).fetchall()
    ] == ["conductor", "pasajero"]
    con.close()


@pytest.mark.parametrize(
    ("estado", "estado_patente"),
    [("baja", "verificada"), ("activo", "pendiente_verificacion")],
)
def test_autorizacion_conductor_rechaza_vehiculo_no_operativo_sin_revocar_rol(
    estado, estado_patente,
):
    con = _conexion()
    con.execute(
        "INSERT INTO vehiculos_conductor VALUES (?, 'usuario-1', ?, ?)",
        ("vehiculo-1", estado, estado_patente),
    )
    cambios_antes = con.total_changes

    with pytest.raises(ErrorAccesoIdentidad):
        exigir_rol(con, "usuario-1", "conductor")

    assert con.total_changes == cambios_antes
    assert con.execute(
        "SELECT COUNT(*) FROM roles_usuario WHERE usuario_id = 'usuario-1' AND rol = 'conductor'"
    ).fetchone()[0] == 1
    con.close()
