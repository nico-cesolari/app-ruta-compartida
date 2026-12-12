# Archivo: backend/test_cifrado_correo_k1.py
"""Pruebas de cifrado K1 y migración compatible de correos."""

import sqlite3

from modulos.identidad import cifrado_correo


def test_migra_correo_enc_v1_a_clave_k1_sin_perder_lectura(monkeypatch):
    monkeypatch.setenv("JWT_SECRET", "jwt-legacy-test-secret-0123456789abcdef")  # gitleaks:allow
    monkeypatch.delenv("EMAIL_ENCRYPTION_KEY_K1", raising=False)
    monkeypatch.delenv("EMAIL_LOOKUP_KEY_K1", raising=False)
    cifrado_correo._CACHE_CLAVES = None

    correo = "persona@example.com"
    valor_heredado = cifrado_correo.correo_cifrado(correo)
    indice_heredado = cifrado_correo.indice_correo(correo)
    assert valor_heredado.startswith("enc:v1:")
    assert indice_heredado == cifrado_correo.indice_correo(valor_heredado)

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute(
        "CREATE TABLE usuarios (email TEXT NOT NULL, email_hash TEXT)"
    )
    con.execute(
        "INSERT INTO usuarios (email, email_hash) VALUES (?, ?)",
        (valor_heredado, indice_heredado),
    )

    monkeypatch.setenv("EMAIL_ENCRYPTION_KEY_K1", "email-encryption-k1-test-secret-012345")
    monkeypatch.setenv("EMAIL_LOOKUP_KEY_K1", "email-lookup-k1-test-secret-0123456789")
    cifrado_correo._CACHE_CLAVES = None

    cifrado_correo.migrar_tabla_correos(con, "usuarios", unica=False)

    fila = con.execute("SELECT email, email_hash FROM usuarios").fetchone()
    assert fila["email"].startswith("enc:v2:k1:")
    assert fila["email_hash"].startswith("k1:")
    assert cifrado_correo.correo_legible(fila["email"]) == correo
    assert fila["email_hash"] == cifrado_correo.indice_correo(correo)
    con.close()


def test_no_descifra_enc_v2_si_falta_la_clave_dedicada(monkeypatch):
    monkeypatch.setenv("JWT_SECRET", "jwt-legacy-test-secret-0123456789abcdef")  # gitleaks:allow
    monkeypatch.setenv("EMAIL_ENCRYPTION_KEY_K1", "email-encryption-k1-test-secret-012345")
    cifrado_correo._CACHE_CLAVES = None
    valor = cifrado_correo.correo_cifrado("persona@example.com")

    monkeypatch.delenv("EMAIL_ENCRYPTION_KEY_K1")
    cifrado_correo._CACHE_CLAVES = None

    try:
        cifrado_correo.correo_legible(valor)
    except RuntimeError as error:
        assert "EMAIL_ENCRYPTION_KEY_K1" in str(error)
    else:
        raise AssertionError("No debe descifrar correos K1 con una clave de otro propósito.")
