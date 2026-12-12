# Archivo: backend/test_licencia_postgres_compatible.py
"""Compatibilidad PostgreSQL de la revisión manual de licencias."""
from __future__ import annotations

from contextlib import contextmanager
from datetime import datetime

import pytest

from modulos.identidad.persistencia import cuentas, licencias


@pytest.mark.parametrize(
    ("aprobada", "estado_esperado", "validada_esperada"),
    [
        (True, "validada", "2026-11-27T12:00:00-03:00"),
        (False, "rechazada", "2026-01-01T12:00:00-03:00"),
    ],
)
def test_revisar_licencia_usa_sql_portable_y_preserva_fecha(
    conexion_integracion, monkeypatch,
    aprobada: bool, estado_esperado: str, validada_esperada: str,
) -> None:
    con = conexion_integracion
    con.execute(
        """CREATE TEMP TABLE usuarios (
            google_id TEXT PRIMARY KEY, eliminada_en TEXT
        )"""
    )
    con.execute(
        "INSERT INTO usuarios (google_id, eliminada_en) VALUES (?, NULL)",
        ("usuario-revision-portable",),
    )
    con.execute(
        """CREATE TEMP TABLE licencias_conducir (
            usuario_id TEXT PRIMARY KEY,
            estado TEXT NOT NULL,
            vencimiento TEXT,
            nombre_completo TEXT,
            motivo TEXT,
            validada_en TEXT,
            revision_manual_por TEXT,
            revision_manual_en TEXT,
            revision_manual_motivo TEXT
        )"""
    )
    con.execute(
        """CREATE TEMP TABLE roles_usuario (
            usuario_id TEXT NOT NULL, rol TEXT NOT NULL,
            PRIMARY KEY (usuario_id, rol)
        )"""
    )
    con.execute(
        """INSERT INTO licencias_conducir (
            usuario_id, estado, vencimiento, nombre_completo, validada_en
        ) VALUES (?, 'pendiente', '2027-12-31', 'Ana Pérez', ?)""",
        (
            "usuario-revision-portable",
            "2026-01-01T12:00:00-03:00",
        ),
    )

    @contextmanager
    def abrir():
        yield con

    monkeypatch.setattr(licencias, "conexion", abrir)
    monkeypatch.setattr(cuentas, "bloquear_recurso", lambda *_args: None)
    monkeypatch.setattr(licencias, "_hoy", lambda: "2026-11-27")
    monkeypatch.setattr(licencias.roles, "quitar_conductor", lambda *_: None)
    class RelojFijo:
        @staticmethod
        def now(_tz=None):
            return datetime.fromisoformat("2026-11-27T12:00:00-03:00")

    monkeypatch.setattr(licencias, "datetime", RelojFijo)

    resultado = licencias.revisar_licencia_conducir(
        "usuario-revision-portable",
        aprobada,
        "Documento revisado manualmente.",
        "admin-pruebas",
    )

    assert resultado["estado"] == estado_esperado
    assert resultado["validada_en"] == validada_esperada
    assert resultado["revision_manual_por"] == "admin-pruebas"
