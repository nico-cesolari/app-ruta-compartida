# Archivo: backend/generar_credenciales_admin.py
"""Genera credenciales Argon2id y TOTP para una cuenta del panel administrativo.

Uso:
    python generar_credenciales_admin.py nombre_usuario

El resultado debe guardarse como secreto en SUPPORT_ADMIN_ACCOUNTS_JSON.
No se crea ni se modifica ningún archivo .env automáticamente.
"""

from __future__ import annotations

import base64
import getpass
import json
import re
import secrets
import sys
from urllib.parse import quote

from argon2 import PasswordHasher


PATRON_USUARIO = re.compile(r"^[A-Za-z0-9._@-]{2,80}$")
password_hasher = PasswordHasher()


def generar(usuario: str) -> dict[str, str]:
    if not PATRON_USUARIO.fullmatch(usuario):
        raise ValueError("El usuario debe tener entre 2 y 80 caracteres válidos.")

    contrasena = getpass.getpass("Contraseña administrativa nueva: ")
    confirmacion = getpass.getpass("Repetí la contraseña: ")
    if len(contrasena) < 14:
        raise ValueError("La contraseña debe tener al menos 14 caracteres.")
    if contrasena != confirmacion:
        raise ValueError("Las contraseñas no coinciden.")

    secreto = base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")
    hash_contrasena = password_hasher.hash(contrasena)
    uri = (
        "otpauth://totp/"
        + quote("Ruta Compartida:" + usuario, safe="")
        + "?secret=" + secreto
        + "&issuer=Ruta%20Compartida&algorithm=SHA1&digits=6&period=30"
    )
    return {
        "usuario": usuario,
        "password_hash": hash_contrasena,
        "totp_secret": secreto,
        "otpauth_uri": uri,
    }


def main() -> int:
    if len(sys.argv) != 2:
        print("Uso: python generar_credenciales_admin.py nombre_usuario", file=sys.stderr)
        return 2
    try:
        credenciales = generar(sys.argv[1])
    except ValueError as error:
        print(str(error), file=sys.stderr)
        return 2

    print(json.dumps(credenciales, ensure_ascii=False, indent=2))
    print(
        "\nCopiá usuario, password_hash y totp_secret al arreglo "
        "SUPPORT_ADMIN_ACCOUNTS_JSON. Escaneá la URI otpauth en tu app "
        "autenticadora y guardá el secreto en el gestor de secretos.",
        file=sys.stderr,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
