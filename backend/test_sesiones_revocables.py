# Archivo: backend/test_sesiones_revocables.py
"""Pruebas de revocación de sesiones mediante token_version."""
from __future__ import annotations

import time

import jwt
import pytest
from modulos.identidad.errores import ErrorIdentidad
from fastapi.security import HTTPAuthorizationCredentials

from modulos.identidad import servicios
from modulos.identidad.casos_uso import sesiones as casos_sesiones
from modulos.identidad.politicas import sesiones as politicas_sesion
from modulos.identidad.persistencia import sesiones as persistencia_sesiones
from modulos.identidad import repositorio_sesiones as compatibilidad_sesiones


def _token(secret: str, version: int | None = 0, kid: str | None = "k1") -> str:
    claims = {
        "sub": "usuario-1",
        "email": "persona@example.com",
        "iat": int(time.time()),
        "exp": int(time.time()) + 300,
    }
    if version is not None:
        claims["tv"] = version
    headers = {"kid": kid} if kid is not None else None
    return jwt.encode(claims, secret, algorithm="HS256", headers=headers)


def test_token_version_actual_permite_la_sesion(monkeypatch):
    monkeypatch.setattr(servicios, "JWT_SECRET", "clave-de-prueba-suficientemente-larga")
    monkeypatch.delenv("ACCESS_TOKEN_SIGNING_KEY_K1", raising=False)
    monkeypatch.setattr(servicios, "JWT_ALGORITHM", "HS256")
    monkeypatch.setattr(
        servicios, "obtener_usuario_repo",
        lambda _id: {"google_id": "usuario-1", "email": "persona@example.com", "token_version": 4},
    )
    credenciales = HTTPAuthorizationCredentials(
        scheme="Bearer",
        credentials=_token("clave-de-prueba-suficientemente-larga", 4),
    )

    usuario = servicios.obtener_usuario_actual(credenciales)

    assert usuario["google_id"] == "usuario-1"
    assert "token_version" not in usuario


def test_token_anterior_a_la_revocacion_es_rechazado(monkeypatch):
    monkeypatch.setattr(servicios, "JWT_SECRET", "clave-de-prueba-suficientemente-larga")
    monkeypatch.delenv("ACCESS_TOKEN_SIGNING_KEY_K1", raising=False)
    monkeypatch.setattr(servicios, "JWT_ALGORITHM", "HS256")
    monkeypatch.setattr(
        servicios, "obtener_usuario_repo",
        lambda _id: {"google_id": "usuario-1", "token_version": 3},
    )
    credenciales = HTTPAuthorizationCredentials(
        scheme="Bearer",
        credentials=_token("clave-de-prueba-suficientemente-larga", 2),
    )

    with pytest.raises(ErrorIdentidad) as error:
        servicios.obtener_usuario_actual(credenciales)

    assert error.value.codigo_http == 401
    assert "sesión fue cerrada" in error.value.mensaje


def test_jwt_historico_sigue_si_valor_token_version_es_cero(monkeypatch):
    monkeypatch.setenv("ALLOW_LEGACY_ACCESS_TOKENS", "true")
    monkeypatch.setattr(servicios, "JWT_SECRET", "clave-de-prueba-suficientemente-larga")
    monkeypatch.delenv("ACCESS_TOKEN_SIGNING_KEY_K1", raising=False)
    monkeypatch.setattr(servicios, "JWT_ALGORITHM", "HS256")
    monkeypatch.setattr(
        servicios, "obtener_usuario_repo",
        lambda _id: {"google_id": "usuario-1", "token_version": 0},
    )
    credenciales = HTTPAuthorizationCredentials(
        scheme="Bearer",
        credentials=_token("clave-de-prueba-suficientemente-larga", None, kid=None),
    )
    assert servicios.obtener_usuario_actual(credenciales)["google_id"] == "usuario-1"


def test_revocar_sesiones_incrementa_la_version_persistida(monkeypatch):
    llamadas = []
    monkeypatch.setattr(
        servicios, "incrementar_version_token",
        lambda usuario_id: llamadas.append(("version", usuario_id)) or True,
    )
    monkeypatch.setattr(
        servicios, "revocar_todas_las_sesiones",
        lambda usuario_id: llamadas.append(("refresh", usuario_id)),
    )

    servicios.revocar_sesiones_usuario("usuario-1")

    assert llamadas == [("version", "usuario-1"), ("refresh", "usuario-1")]


def test_revocar_sesiones_rechaza_cuentas_inexistentes(monkeypatch):
    monkeypatch.setattr(servicios, "incrementar_version_token", lambda _id: False)

    with pytest.raises(ErrorIdentidad) as error:
        servicios.revocar_sesiones_usuario("usuario-eliminado")

    assert error.value.codigo_http == 401



def test_politica_de_sesion_compara_versiones_sin_depender_de_http() -> None:
    assert politicas_sesion.token_version_vigente(4, "4")
    assert not politicas_sesion.token_version_vigente(3, 4)
    assert not politicas_sesion.token_version_vigente("invalida", 4)


def test_politica_de_sesion_no_expone_contador_interno() -> None:
    usuario = {"google_id": "usuario-1", "email": "persona@example.com", "token_version": 7}
    publico = politicas_sesion.usuario_sin_datos_internos(usuario)
    assert publico == {"google_id": "usuario-1", "email": "persona@example.com"}
    assert usuario["token_version"] == 7


def test_fachada_anterior_de_sesiones_reexporta_la_persistencia_canonica() -> None:
    assert compatibilidad_sesiones.crear_refresh_token is persistencia_sesiones.crear_refresh_token
    assert compatibilidad_sesiones.rotar_refresh_token is persistencia_sesiones.rotar_refresh_token
    assert compatibilidad_sesiones.revocar_todas_las_sesiones is persistencia_sesiones.revocar_todas_las_sesiones

def test_api_publica_valida_la_version_revocable_del_access_token(monkeypatch):
    monkeypatch.setattr(servicios, "JWT_SECRET", "clave-de-prueba-suficientemente-larga")
    monkeypatch.delenv("ACCESS_TOKEN_SIGNING_KEY_K1", raising=False)
    monkeypatch.setattr(servicios, "JWT_ALGORITHM", "HS256")
    monkeypatch.setattr(
        servicios, "obtener_usuario_repo",
        lambda _id: {"google_id": "usuario-1", "token_version": 5},
    )

    with pytest.raises(ErrorIdentidad) as error:
        servicios.obtener_usuario_por_token(
            _token("clave-de-prueba-suficientemente-larga", 4)
        )

    assert error.value.codigo_http == 401
    assert "sesión fue cerrada" in error.value.mensaje


def test_api_publica_devuelve_usuario_sin_contador_de_revocacion(monkeypatch):
    monkeypatch.setattr(servicios, "JWT_SECRET", "clave-de-prueba-suficientemente-larga")
    monkeypatch.delenv("ACCESS_TOKEN_SIGNING_KEY_K1", raising=False)
    monkeypatch.setattr(servicios, "JWT_ALGORITHM", "HS256")
    monkeypatch.setattr(
        servicios, "obtener_usuario_repo",
        lambda _id: {
            "google_id": "usuario-1", "email": "persona@example.com",
            "token_version": 5, "foto": None,
        },
    )

    usuario = servicios.obtener_usuario_por_token(
        _token("clave-de-prueba-suficientemente-larga", 5)
    )

    assert usuario["google_id"] == "usuario-1"
    assert "token_version" not in usuario


def test_jwt_sin_kid_se_rechaza_por_defecto_aunque_la_firma_legacy_sea_valida(monkeypatch):
    monkeypatch.setattr(servicios, "JWT_SECRET", "secreto-legacy-de-prueba-0123456789")  # gitleaks:allow
    monkeypatch.setattr(servicios, "JWT_ALGORITHM", "HS256")
    monkeypatch.setenv("ACCESS_TOKEN_SIGNING_KEY_K1", "secreto-k1-de-prueba-9876543210")  # gitleaks:allow
    monkeypatch.delenv("ALLOW_LEGACY_ACCESS_TOKENS", raising=False)

    with pytest.raises(ErrorIdentidad) as error:
        servicios._decodificar_token(
            _token("secreto-legacy-de-prueba-0123456789", 0, kid=None)
        )

    assert error.value.codigo_http == 401
    assert "credencial anterior" in error.value.mensaje


def test_jwt_legacy_solo_se_acepta_durante_la_ventana_explicita(monkeypatch):
    monkeypatch.setattr(servicios, "JWT_SECRET", "secreto-legacy-de-prueba-0123456789")  # gitleaks:allow
    monkeypatch.setattr(servicios, "JWT_ALGORITHM", "HS256")
    monkeypatch.setenv("ACCESS_TOKEN_SIGNING_KEY_K1", "secreto-k1-de-prueba-9876543210")  # gitleaks:allow
    monkeypatch.setenv("ALLOW_LEGACY_ACCESS_TOKENS", "true")
    monkeypatch.setattr(
        servicios, "obtener_usuario_repo",
        lambda _id: {"google_id": "usuario-1", "token_version": 0},
    )

    usuario = servicios.obtener_usuario_por_token(
        _token("secreto-legacy-de-prueba-0123456789", 0, kid=None)
    )

    assert usuario["google_id"] == "usuario-1"


def test_kid_desconocido_se_rechaza_incluso_durante_la_ventana_legacy(monkeypatch):
    monkeypatch.setattr(servicios, "JWT_SECRET", "secreto-legacy-de-prueba-0123456789")  # gitleaks:allow
    monkeypatch.setattr(servicios, "JWT_ALGORITHM", "HS256")
    monkeypatch.setenv("ALLOW_LEGACY_ACCESS_TOKENS", "true")

    with pytest.raises(ErrorIdentidad) as error:
        servicios._decodificar_token(
            _token("secreto-legacy-de-prueba-0123456789", 0, kid="k2")
        )

    assert error.value.codigo_http == 401
    assert "versión" in error.value.mensaje


def test_jwt_legacy_no_se_acepta_en_produccion_aunque_se_active_la_variable(monkeypatch):
    monkeypatch.setattr(casos_sesiones, "APP_ENV", "production")
    monkeypatch.setattr(casos_sesiones, "JWT_SECRET", "secreto-legacy-de-prueba-0123456789")  # gitleaks:allow
    monkeypatch.setattr(casos_sesiones, "JWT_ALGORITHM", "HS256")
    monkeypatch.setenv("ALLOW_LEGACY_ACCESS_TOKENS", "true")

    with pytest.raises(ErrorIdentidad) as error:
        casos_sesiones._decodificar_token(
            _token("secreto-legacy-de-prueba-0123456789", 0, kid=None)
        )

    assert error.value.codigo_http == 401
    assert "credencial anterior" in error.value.mensaje


def test_token_k1_se_verifica_con_su_clave_dedicada(monkeypatch):
    clave_k1 = "clave-access-k1-dedicada-para-tests-123456"
    monkeypatch.setattr(servicios, "JWT_SECRET", "secreto-legacy-no-debe-usarse-987654321")  # gitleaks:allow
    monkeypatch.setattr(servicios, "JWT_ALGORITHM", "HS256")
    monkeypatch.setenv("ACCESS_TOKEN_SIGNING_KEY_K1", clave_k1)
    token = _token(clave_k1, 0, kid="k1")

    assert servicios._decodificar_token(token)["sub"] == "usuario-1"



def test_autenticacion_no_firma_ni_devuelve_foto_del_perfil(monkeypatch):
    secreto = "clave-auth-minima-de-prueba-suficientemente-larga"
    monkeypatch.setattr(servicios, "JWT_SECRET", secreto)
    monkeypatch.setattr(servicios, "JWT_ALGORITHM", "HS256")
    monkeypatch.delenv("ACCESS_TOKEN_SIGNING_KEY_K1", raising=False)
    monkeypatch.delenv("ALLOW_LEGACY_ACCESS_TOKENS", raising=False)
    monkeypatch.setattr(
        servicios, "obtener_usuario_repo",
        lambda _id: {
            "google_id": "usuario-1", "nombre": "Ana",
            "token_version": 4,
        },
    )
    monkeypatch.setattr(
        servicios, "presentar_imagen_identidad",
        lambda *_args: pytest.fail("Autenticar una request no debe firmar imágenes."),
    )

    usuario = servicios.obtener_usuario_por_token(_token(secreto, 4))

    assert usuario == {
        "google_id": "usuario-1", "nombre": "Ana",
    }

