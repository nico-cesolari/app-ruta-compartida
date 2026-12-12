# Archivo: backend/test_perfil_conductor_concurrencia.py
"""Control optimista de versiones para evitar fotos huérfanas en vehículos."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager

import pytest

from modulos.identidad.persistencia import cuentas, perfiles


def test_dos_actualizaciones_concurrentes_no_sobrescriben_foto_reciente(monkeypatch):
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute("CREATE TABLE usuarios (google_id TEXT PRIMARY KEY, eliminada_en TEXT)")
    con.execute("INSERT INTO usuarios (google_id, eliminada_en) VALUES ('u1', NULL)")
    con.execute(
        """CREATE TABLE perfiles_conductor (
            usuario_id TEXT PRIMARY KEY,
            marca_modelo TEXT NOT NULL,
            marca TEXT,
            modelo TEXT,
            version TEXT,
            anio INTEGER NOT NULL,
            patente TEXT NOT NULL,
            color TEXT NOT NULL,
            foto_vehiculo TEXT NOT NULL,
            creado TEXT NOT NULL,
            actualizado TEXT NOT NULL,
            revision INTEGER NOT NULL DEFAULT 1
        )"""
    )
    bloqueos = []

    @contextmanager
    def abrir_conexion():
        try:
            yield con
            con.commit()
        except Exception:
            con.rollback()
            raise

    monkeypatch.setattr(perfiles, "conexion", abrir_conexion)
    monkeypatch.setattr(
        cuentas, "bloquear_recurso",
        lambda conexion, recurso: bloqueos.append(recurso),
    )
    monkeypatch.setattr(
        perfiles, "bloquear_recurso",
        lambda conexion, recurso: bloqueos.append(recurso),
    )

    perfil = {
        "usuario_id": "u1",
        "marca_modelo": "Toyota Corolla",
        "marca": "Toyota",
        "modelo": "Corolla",
        "version": "XEI",
        "anio": 2023,
        "patente": "AA123BB",
        "color": "Blanco",
        "foto_vehiculo": "vehiculos/u1/principal/nueva.jpg",
        "creado": "2026-11-24T10:00:00Z",
        "actualizado": "2026-11-24T10:00:00Z",
    }

    # La primera edición crea el perfil a partir de una ausencia (None).
    guardado = perfiles.guardar_perfil_conductor(perfil, revision_anterior=None)
    assert guardado["foto_vehiculo"] == perfil["foto_vehiculo"]
    assert guardado["revision"] == 1

    # Una petición que leyó la ausencia del perfil no puede sobrescribir la
    # primera alta, aunque intente guardar una foto diferente.
    obsoleto = {**perfil, "foto_vehiculo": "vehiculos/u1/principal/obsoleta.jpg"}
    with pytest.raises(perfiles.ConflictoPerfilConductor):
        perfiles.guardar_perfil_conductor(obsoleto, revision_anterior=None)

    # Tampoco se pierden cambios de datos cuando la foto permanece igual.
    actualizado = {
        **perfil, "marca": "Honda", "modelo": "Civic",
        "marca_modelo": "Honda Civic", "actualizado": "2026-11-24T10:05:00Z",
    }
    segunda = perfiles.guardar_perfil_conductor(actualizado, revision_anterior=1)
    assert segunda["revision"] == 2
    assert segunda["marca_modelo"] == "Honda Civic"
    obsoleto_sin_cambio_foto = {
        **perfil, "marca": "Toyota", "modelo": "Corolla",
        "marca_modelo": "Toyota Corolla",
    }
    with pytest.raises(perfiles.ConflictoPerfilConductor):
        perfiles.guardar_perfil_conductor(obsoleto_sin_cambio_foto, revision_anterior=1)

    actual = perfiles.obtener_perfil_conductor("u1")
    assert actual["foto_vehiculo"] == perfil["foto_vehiculo"]
    assert actual["marca_modelo"] == "Honda Civic"
    assert actual["revision"] == 2
    assert bloqueos == ["cuenta:u1", "perfil-conductor:u1"] * 4
    con.close()
