# Archivo: backend/test_recuperacion_enlace_seguro.py
"""Pruebas de recuperación con enlaces HTTPS y consumo transaccional."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager

from modulos.identidad import repositorio_credenciales as compatibilidad_credenciales
from modulos.identidad.persistencia import credenciales as repositorio
from modulos.identidad import servicio_autenticacion_correo as autenticacion


def test_sin_dominio_https_no_crea_tokens_ni_revela_si_la_cuenta_existe(monkeypatch):
    guardar = []
    monkeypatch.delenv("PASSWORD_RESET_URL", raising=False)
    monkeypatch.setattr(
        autenticacion, "guardar_token_recuperacion",
        lambda *args: guardar.append(args) or True,
    )

    assert autenticacion._crear_enlace_recuperacion("persona@example.com") is None
    assert guardar == []


def test_recuperacion_utiliza_solo_el_dominio_https_configurado(monkeypatch):
    guardar = []
    monkeypatch.setenv("PASSWORD_RESET_URL", "https://cuenta.example.com/auth/reset-password/")
    monkeypatch.setattr(
        autenticacion, "guardar_token_recuperacion",
        lambda *args: guardar.append(args) or True,
    )

    email, enlace = autenticacion._crear_enlace_recuperacion("persona@example.com")

    assert email == "persona@example.com"
    assert enlace.startswith("https://cuenta.example.com/auth/reset-password/")
    assert enlace.startswith("https://")
    assert len(guardar) == 1
    assert guardar[0][0] == email


@contextmanager
def _conexion(con):
    try:
        yield con
        con.commit()
    except Exception:
        con.rollback()
        raise


def _preparar_repositorio(monkeypatch):
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE tokens_recuperacion_contrasena (
            email TEXT NOT NULL, email_hash TEXT PRIMARY KEY,
            token_hash TEXT NOT NULL UNIQUE, expira INTEGER NOT NULL, creado INTEGER NOT NULL
        );
        CREATE TABLE credenciales (
            email_hash TEXT PRIMARY KEY, usuario_id TEXT NOT NULL, salt BLOB, hash BLOB
        );
        CREATE TABLE usuarios (google_id TEXT PRIMARY KEY, token_version INTEGER NOT NULL DEFAULT 0);
        CREATE TABLE sesiones_refresh (
            usuario_id TEXT NOT NULL, revocado_en INTEGER
        );
        INSERT INTO credenciales VALUES ('hash-email', 'usuario-1', X'01', X'02');
        INSERT INTO usuarios VALUES ('usuario-1', 0);
        INSERT INTO sesiones_refresh VALUES ('usuario-1', NULL);
        """
    )
    bloqueos = []
    monkeypatch.setattr(repositorio, "conexion", lambda: _conexion(con))
    monkeypatch.setattr(repositorio, "bloquear_recurso", lambda _con, clave: bloqueos.append(clave))
    monkeypatch.setattr(repositorio, "preparar_correo", lambda _email: ("enc:v1:test", "hash-email"))
    monkeypatch.setattr(repositorio, "indice_correo", lambda _email: "hash-email")
    return con, bloqueos


def test_reenvio_de_recuperacion_respeta_sesenta_segundos_bajo_bloqueo(monkeypatch):
    con, bloqueos = _preparar_repositorio(monkeypatch)

    assert repositorio.guardar_token_recuperacion("ana@example.com", "token-1", 500, 100) is True
    assert repositorio.guardar_token_recuperacion("ana@example.com", "token-2", 500, 159) is False
    assert repositorio.guardar_token_recuperacion("ana@example.com", "token-3", 560, 160) is True

    assert tuple(con.execute(
        "SELECT token_hash, creado FROM tokens_recuperacion_contrasena"
    ).fetchone()) == ("token-3", 160)
    assert bloqueos == ["recuperacion-email:hash-email"] * 3


def test_token_de_recuperacion_se_consume_una_sola_vez_y_revoca_sesiones(monkeypatch):
    con, bloqueos = _preparar_repositorio(monkeypatch)
    con.execute(
        "INSERT INTO tokens_recuperacion_contrasena VALUES (?, ?, ?, ?, ?)",
        ("enc:v1:test", "hash-email", "token-valido", 500, 100),
    )
    con.commit()

    assert repositorio.restablecer_contrasena_con_token(
        "token-valido", b"nuevo-salt", b"nuevo-hash", 200
    ) is True
    assert repositorio.restablecer_contrasena_con_token(
        "token-valido", b"otro-salt", b"otro-hash", 201
    ) is False
    assert tuple(con.execute("SELECT salt, hash FROM credenciales").fetchone()) == (
        b"nuevo-salt", b"nuevo-hash"
    )
    assert con.execute("SELECT token_version FROM usuarios").fetchone()[0] == 1
    assert con.execute("SELECT revocado_en FROM sesiones_refresh").fetchone()[0] == 200
    assert con.execute("SELECT count(*) FROM tokens_recuperacion_contrasena").fetchone()[0] == 0
    assert bloqueos == ["recuperacion-email:hash-email"]


def test_fachada_anterior_reexporta_la_persistencia_canonica() -> None:
    assert compatibilidad_credenciales.guardar_token_recuperacion is repositorio.guardar_token_recuperacion
    assert compatibilidad_credenciales.restablecer_contrasena_con_token is repositorio.restablecer_contrasena_con_token
    assert compatibilidad_credenciales.obtener_credencial is repositorio.obtener_credencial
