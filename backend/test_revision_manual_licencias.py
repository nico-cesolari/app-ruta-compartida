# Archivo: backend/test_revision_manual_licencias.py
"""Pruebas de aprobación manual de licencias para habilitar conductores."""

import sqlite3
from contextlib import contextmanager

import pytest

from modulos.identidad.persistencia import licencias


def _conexion_prueba():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE usuarios (google_id TEXT PRIMARY KEY, eliminada_en TEXT);
        INSERT INTO usuarios (google_id, eliminada_en) VALUES ('conductor-1', NULL);
        CREATE TABLE licencias_conducir (
            usuario_id TEXT PRIMARY KEY, imagen TEXT NOT NULL, estado TEXT NOT NULL,
            vencimiento TEXT, motivo TEXT, validada_en TEXT, nombre_completo TEXT,
            consentimiento_analisis_ia INTEGER, consentimiento_analisis_ia_en TEXT,
            consentimiento_analisis_ia_version TEXT, revision_manual_por TEXT,
            revision_manual_en TEXT, revision_manual_motivo TEXT
        );
        CREATE TABLE roles_usuario (usuario_id TEXT NOT NULL, rol TEXT NOT NULL);
        INSERT INTO licencias_conducir
            (usuario_id, imagen, estado, vencimiento, motivo, validada_en, nombre_completo)
        VALUES ('conductor-1', 'identidad/license.jpg', 'pendiente', '2030-05-12',
            'Pendiente de revisión humana', '2026-11-23T10:00:00Z', 'Nicolas Cesolari');
        INSERT INTO roles_usuario VALUES ('conductor-1', 'pasajero');
        """
    )
    return con


def _inyectar(monkeypatch, con):
    @contextmanager
    def abrir():
        yield con
    monkeypatch.setattr(licencias, "conexion", abrir)
    monkeypatch.setattr(licencias, "_hoy", lambda: "2026-11-23")


def test_aprobacion_manual_registra_revisor_fecha_y_habilita_conductor(monkeypatch):
    con = _conexion_prueba()
    _inyectar(monkeypatch, con)

    resultado = licencias.revisar_licencia_conducir(
        "conductor-1", True, "Documento original cotejado con el titular.", "admin-7",
    )

    assert resultado["estado"] == "validada"
    assert resultado["revision_manual_por"] == "admin-7"
    assert resultado["revision_manual_en"]
    assert resultado["revision_manual_motivo"] == "Documento original cotejado con el titular."
    roles = {
        fila["rol"] for fila in con.execute(
            "SELECT rol FROM roles_usuario WHERE usuario_id = 'conductor-1'"
        )
    }
    assert roles == {"pasajero", "conductor"}
    con.close()


def test_rechazo_manual_exige_motivo_y_no_habilita_conductor(monkeypatch):
    con = _conexion_prueba()
    _inyectar(monkeypatch, con)

    with pytest.raises(ValueError, match="motivo"):
        licencias.revisar_licencia_conducir("conductor-1", False, "", "admin-7")

    resultado = licencias.revisar_licencia_conducir(
        "conductor-1", False, "El documento presenta inconsistencias.", "admin-7",
    )
    assert resultado["estado"] == "rechazada"
    assert resultado["validada_en"] == "2026-11-23T10:00:00Z"
    assert resultado["revision_manual_por"] == "admin-7"
    roles = {
        fila["rol"] for fila in con.execute(
            "SELECT rol FROM roles_usuario WHERE usuario_id = 'conductor-1'"
        )
    }
    assert roles == {"pasajero"}
    con.close()


def test_no_se_puede_aprobar_licencia_vencida_o_ya_resuelta(monkeypatch):
    con = _conexion_prueba()
    _inyectar(monkeypatch, con)
    con.execute(
        "UPDATE licencias_conducir SET vencimiento='2020-01-01' WHERE usuario_id='conductor-1'"
    )
    with pytest.raises(ValueError, match="vencida"):
        licencias.revisar_licencia_conducir(
            "conductor-1", True, "Revisada.", "admin-7",
        )
    con.execute(
        "UPDATE licencias_conducir SET estado='rechazada', vencimiento='2030-01-01' WHERE usuario_id='conductor-1'"
    )
    with pytest.raises(ValueError, match="no está pendiente"):
        licencias.revisar_licencia_conducir(
            "conductor-1", True, "Revisada.", "admin-7",
        )
    con.close()
