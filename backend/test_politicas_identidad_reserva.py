# Archivo: backend/test_politicas_identidad_reserva.py
"""Aísla las huellas de reserva del secreto general de autenticación."""
from __future__ import annotations

from modulos.viajes.politicas_solapamiento import hash_identidad_reserva


IDENTIDAD = ("externo", "ana perez", "1995-04-12")


def test_clave_dedicada_no_cambia_cuando_rota_jwt_secret(monkeypatch) -> None:
    monkeypatch.setenv("IDENTIDAD_RESERVA_KEY_K1", "clave-independiente-reservas-k1")  # gitleaks:allow
    monkeypatch.setenv("JWT_SECRET", "jwt-secreto-anterior-de-prueba")

    hash_anterior = hash_identidad_reserva(IDENTIDAD)

    monkeypatch.setenv("JWT_SECRET", "jwt-secreto-rotado-de-prueba")
    hash_posterior = hash_identidad_reserva(IDENTIDAD)

    assert hash_posterior == hash_anterior


def test_rotar_clave_dedicada_cambia_la_huella_de_reserva(monkeypatch) -> None:
    monkeypatch.setenv("JWT_SECRET", "jwt-secreto-de-prueba")
    monkeypatch.setenv("IDENTIDAD_RESERVA_KEY_K1", "clave-reservas-k1-a")
    hash_a = hash_identidad_reserva(IDENTIDAD)

    monkeypatch.setenv("IDENTIDAD_RESERVA_KEY_K1", "clave-reservas-k1-b")
    hash_b = hash_identidad_reserva(IDENTIDAD)

    assert hash_a != hash_b
    assert hash_a.startswith("k1:")
    assert hash_b.startswith("k1:")


def test_fallback_jwt_es_estable_versionado_y_distinto_de_clave_explicita(
    monkeypatch,
) -> None:
    monkeypatch.setenv("JWT_SECRET", "jwt-secreto-historico-de-prueba")
    monkeypatch.delenv("IDENTIDAD_RESERVA_KEY_K1", raising=False)

    fallback_a = hash_identidad_reserva(IDENTIDAD)
    fallback_b = hash_identidad_reserva(IDENTIDAD)

    monkeypatch.setenv("IDENTIDAD_RESERVA_KEY_K1", "jwt-secreto-historico-de-prueba")
    explicita = hash_identidad_reserva(IDENTIDAD)

    assert fallback_a == fallback_b
    assert fallback_a.startswith("k1:")
    assert explicita.startswith("k1:")
    assert fallback_a != explicita
