# Archivo: backend/test_hash_password.py
"""Pruebas para hashing Argon2id y migración gradual de credenciales."""
from __future__ import annotations

import secrets

from pydantic import ValidationError
import pytest

from modulos.identidad.modelos import RegistroBody, RestablecerContrasenaBody
from modulos.identidad.servicios import (
    crear_hash_argon2,
    hashear_password,
    verificar_hash_password,
)


def test_nuevas_credenciales_se_guardan_con_argon2id():
    hash_guardado = crear_hash_argon2("una frase de paso larga y segura")
    assert hash_guardado.startswith(b"$argon2id$")
    assert verificar_hash_password(
        "una frase de paso larga y segura", secrets.token_bytes(16), hash_guardado,
    ) == (True, False)


def test_argon2id_rechaza_una_contrasena_incorrecta():
    hash_guardado = crear_hash_argon2("una frase de paso larga y segura")
    assert verificar_hash_password(
        "otra frase de paso", secrets.token_bytes(16), hash_guardado,
    ) == (False, False)


def test_credencial_pbkdf2_legada_se_verifica_y_marca_para_migracion():
    salt = secrets.token_bytes(16)
    hash_legado = hashear_password("contrasena anterior", salt)
    assert verificar_hash_password("contrasena anterior", salt, hash_legado) == (True, True)
    assert verificar_hash_password("clave equivocada", salt, hash_legado) == (False, True)


@pytest.mark.parametrize("modelo", [RegistroBody, RestablecerContrasenaBody])
def test_alta_y_recuperacion_rechazan_claves_menores_a_15_caracteres(modelo):
    with pytest.raises(ValidationError):
        if modelo is RegistroBody:
            modelo(email="persona@example.com", password="123456")
        else:
            modelo(token="token-de-recuperacion-suficientemente-largo", password="123456")



@pytest.mark.parametrize("modelo", [RegistroBody, RestablecerContrasenaBody])
@pytest.mark.parametrize("password", [
    "1234567 89012345",
    "1234567\t89012345",
    "1234567\n89012345",
])
def test_alta_y_recuperacion_rechazan_contrasenas_con_espacios(modelo, password):
    with pytest.raises(ValidationError):
        if modelo is RegistroBody:
            modelo(email="persona@example.com", password=password)
        else:
            modelo(token="token-de-recuperacion-suficientemente-largo", password=password)


def test_login_conserva_compatibilidad_con_claves_heredadas_con_espacios():
    # El usuario no debe quedar bloqueado si una versión anterior ya guardó esa clave.
    from modulos.identidad.modelos import LoginCorreoBody

    modelo = LoginCorreoBody(email="persona@example.com", password="clave heredada con espacios")
    assert modelo.password == "clave heredada con espacios"
