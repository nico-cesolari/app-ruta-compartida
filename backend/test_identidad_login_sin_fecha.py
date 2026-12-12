# Archivo: backend/test_identidad_login_sin_fecha.py
"""Regresiones: iniciar sesión no debe solicitar la fecha de nacimiento cada vez."""

import pytest
from pydantic import ValidationError

from modulos.identidad.errores import ErrorIdentidad
from modulos.identidad.modelos import (
    LoginAppleBody,
    LoginCorreoBody,
    LoginGoogleBody,
    RegistroBody,
)
from modulos.identidad.casos_uso.oauth import GestorOAuth


def test_login_por_correo_no_requiere_fecha_de_nacimiento() -> None:
    body = LoginCorreoBody(email="persona@example.com", password="contrasena")
    assert body.fecha_nacimiento is None


def test_registro_por_correo_sigue_exigiendo_fecha_de_nacimiento() -> None:
    with pytest.raises(ValidationError):
        RegistroBody(email="persona@example.com", password="una-contrasena-larga")


@pytest.mark.parametrize(
    "modelo, campo",
    [(LoginGoogleBody, "id_token"), (LoginAppleBody, "identity_token")],
)
def test_oauth_acepta_una_sesion_sin_fecha_para_cuentas_existentes(modelo, campo: str) -> None:
    body = modelo(**{campo: "x" * 80})
    assert body.fecha_nacimiento is None


@pytest.mark.parametrize("proveedor", ["Google", "Apple"])
def test_oauth_pide_fecha_solo_antes_de_crear_una_cuenta_nueva(proveedor: str) -> None:
    guardados: list[dict] = []
    gestor = GestorOAuth(
        consultar_usuario=lambda _usuario_id: None,
        guardar_usuario_local=guardados.append,
        correo_ya_vinculado=lambda *_args: False,
    )

    with pytest.raises(ErrorIdentidad) as error:
        if proveedor == "Google":
            gestor.sincronizar_google("google-nuevo", "persona@example.com", "Persona", None)
        else:
            gestor.sincronizar_apple("apple-nuevo", "persona@example.com", True)

    assert error.value.codigo_http == 428
    assert guardados == []


def test_oauth_permite_recuperar_cuenta_existente_sin_reenviar_su_fecha() -> None:
    existente = {
        "google_id": "google-existente",
        "email": "persona@example.com",
        "nombre": "Persona",
        "foto": None,
        "fecha_nacimiento": "1990-01-01",
    }
    gestor = GestorOAuth(
        consultar_usuario=lambda _usuario_id: existente,
        guardar_usuario_local=lambda _usuario: None,
        correo_ya_vinculado=lambda *_args: False,
    )

    usuario, es_nuevo = gestor.sincronizar_google(
        "google-existente", "persona@example.com", "Persona", None,
    )

    assert es_nuevo is False
    assert usuario["fecha_nacimiento"] == "1990-01-01"
