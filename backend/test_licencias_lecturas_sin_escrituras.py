# Archivo: backend/test_licencias_lecturas_sin_escrituras.py
"""Consultas de roles sin escrituras y expiración ejecutada por el worker."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager

from modulos.identidad.persistencia import licencias


def _conexion_prueba() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.executescript(
        """
        CREATE TABLE roles_usuario (usuario_id TEXT NOT NULL, rol TEXT NOT NULL);
        CREATE TABLE licencias_conducir (
            usuario_id TEXT PRIMARY KEY,
            estado TEXT NOT NULL,
            vencimiento TEXT,
            motivo TEXT
        );
        INSERT INTO roles_usuario VALUES ('usuario-vencido', 'conductor');
        INSERT INTO roles_usuario VALUES ('usuario-vencido', 'pasajero');
        INSERT INTO licencias_conducir
            VALUES ('usuario-vencido', 'validada', '2026-11-21', '');
        """
    )
    return con


def _inyectar_conexion(monkeypatch, con: sqlite3.Connection) -> None:
    @contextmanager
    def abrir():
        yield con

    monkeypatch.setattr(licencias, "conexion", abrir)
    monkeypatch.setattr(licencias, "_hoy", lambda: "2026-11-22")


def test_obtener_roles_no_escribe_y_oculta_conductor_vencido(monkeypatch) -> None:
    con = _conexion_prueba()
    _inyectar_conexion(monkeypatch, con)
    cambios_antes = con.total_changes

    resultado = licencias.obtener_roles("usuario-vencido")

    assert resultado == ["pasajero"]
    assert con.total_changes == cambios_antes
    assert con.execute(
        "SELECT estado FROM licencias_conducir WHERE usuario_id = 'usuario-vencido'"
    ).fetchone()[0] == "validada"
    assert con.execute(
        "SELECT COUNT(*) FROM roles_usuario WHERE usuario_id = 'usuario-vencido' AND rol = 'conductor'"
    ).fetchone()[0] == 1
    con.close()


def test_conductor_habilitado_evalua_vigencia_sin_escrituras(monkeypatch) -> None:
    con = _conexion_prueba()
    _inyectar_conexion(monkeypatch, con)
    cambios_antes = con.total_changes

    assert licencias.conductor_habilitado("usuario-vencido") is False
    assert con.total_changes == cambios_antes
    con.close()


def test_trabajador_expira_licencia_y_revoca_rol_fuera_de_la_lectura(monkeypatch) -> None:
    con = _conexion_prueba()
    _inyectar_conexion(monkeypatch, con)

    cantidad = licencias.expirar_licencias_conducir()

    assert cantidad == 1
    assert con.execute(
        "SELECT estado FROM licencias_conducir WHERE usuario_id = 'usuario-vencido'"
    ).fetchone()[0] == "vencida"
    assert [
        fila[0] for fila in con.execute(
            "SELECT rol FROM roles_usuario WHERE usuario_id = 'usuario-vencido' ORDER BY rol"
        )
    ] == ["pasajero"]
    con.close()
