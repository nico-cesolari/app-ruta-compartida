# Archivo: backend/test_credenciales_sin_espacios.py
import pytest
from pydantic import ValidationError

from modulos.identidad.modelos import (
    LoginCorreoBody,
    RegistroBody,
    RestablecerContrasenaBody,
)


@pytest.mark.parametrize(
    "modelo, datos",
    [
        (LoginCorreoBody, {"email": "persona@example.com", "password": "clave con espacios"}),
        (RegistroBody, {"email": "persona@example.com", "password": "clave con espacios largas"}),
        (RestablecerContrasenaBody, {"token": "t" * 32, "password": "clave con espacios largas"}),
    ],
)
def test_todos_los_flujos_rechazan_contrasenas_con_espacios(modelo, datos):
    with pytest.raises(ValidationError, match="La contraseña no puede contener espacios"):
        modelo(**datos)


def test_login_acepta_contrasena_antigua_corta_sin_espacios():
    credencial = LoginCorreoBody(
        email="persona@example.com",
        password="clave-antigua",
    )
    assert credencial.password == "clave-antigua"


def test_registro_exige_quince_caracteres_sin_espacios():
    with pytest.raises(ValidationError):
        RegistroBody(email="persona@example.com", password="12345678901234")
    assert RegistroBody(
        email="persona@example.com",
        password="123456789012345",
    ).password == "123456789012345"
