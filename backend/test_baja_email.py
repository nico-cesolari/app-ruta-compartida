# Archivo: backend/test_baja_email.py
from contextlib import contextmanager
import sqlite3

from modulos.notificaciones.persistencia import email as preferencias


def _conexion_prueba():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute(
        """CREATE TABLE preferencias_email (
            email_hash TEXT PRIMARY KEY,
            token_hash TEXT NOT NULL UNIQUE,
            habilitada INTEGER NOT NULL DEFAULT 1,
            actualizado_en TEXT NOT NULL
        )"""
    )

    @contextmanager
    def abrir():
        yield con

    return con, abrir


def test_baja_usa_hash_de_email_y_token_y_es_de_un_solo_uso(monkeypatch):
    con, abrir = _conexion_prueba()
    monkeypatch.setattr(preferencias, "conexion", abrir)
    monkeypatch.setattr(
        preferencias, "indice_correo",
        lambda email: "hmac:" + email.lower(),
    )

    token = preferencias.crear_token_baja_email("persona@example.com")
    assert token
    fila = con.execute("SELECT * FROM preferencias_email").fetchone()
    assert fila["email_hash"] == "hmac:persona@example.com"
    assert fila["token_hash"] != token
    assert "persona@example.com" not in fila["email_hash"]
    assert preferencias.email_habilitado("persona@example.com") is True

    assert preferencias.dar_de_baja_email(token) is True
    assert preferencias.email_habilitado("persona@example.com") is False
    assert preferencias.dar_de_baja_email(token) is False
    assert preferencias.crear_token_baja_email("persona@example.com") is None


def test_generar_otro_token_invalida_el_enlace_anterior(monkeypatch):
    con, abrir = _conexion_prueba()
    monkeypatch.setattr(preferencias, "conexion", abrir)
    monkeypatch.setattr(
        preferencias, "indice_correo",
        lambda email: "hmac:" + email.lower(),
    )

    primero = preferencias.crear_token_baja_email("persona@example.com")
    segundo = preferencias.crear_token_baja_email("persona@example.com")
    assert primero and segundo and primero != segundo
    assert preferencias.dar_de_baja_email(primero) is False
    assert preferencias.dar_de_baja_email(segundo) is True
