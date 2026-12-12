# Archivo: backend/test_pasajeros_guardados_multimotor.py
"""Regresión multimotor para ordenar pasajeros guardados sin COLLATE NOCASE."""
from __future__ import annotations

from modulos.viajes.persistencia import pasajeros_guardados as repositorio


def test_listar_pasajeros_ordena_sin_collate_nocase(conexion_integracion) -> None:
    con = conexion_integracion
    con.execute(
        """CREATE TEMP TABLE pasajeros_guardados (
            id TEXT PRIMARY KEY, propietario_id TEXT, usuario_id TEXT,
            nombre TEXT, apellido TEXT, fecha_nacimiento TEXT, nacionalidad TEXT,
            genero TEXT, creado TEXT, actualizado TEXT
        )"""
    )
    filas = [
        ("p-zoe", "propietario-a", None, "Zoe", "Z", "1990-01-01", "AR", "X", "2026-11-01", "2026-11-02"),
        ("p-ana", "propietario-a", None, "ana", "A", "1990-01-01", "AR", "X", "2026-11-01", "2026-11-02"),
        ("p-bea", "propietario-a", None, "Bea", "B", "1990-01-01", "AR", "X", "2026-11-01", "2026-11-02"),
        ("p-ajeno", "propietario-b", None, "Aarón", "X", "1990-01-01", "AR", "X", "2026-11-01", "2026-11-02"),
    ]
    con.executemany(
        """INSERT INTO pasajeros_guardados (
            id, propietario_id, usuario_id, nombre, apellido, fecha_nacimiento,
            nacionalidad, genero, creado, actualizado
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        filas,
    )

    resultado = repositorio.listar_pasajeros(con, "propietario-a")

    assert [fila["id"] for fila in resultado] == ["p-ana", "p-bea", "p-zoe"]
