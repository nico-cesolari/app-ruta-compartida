# Archivo: backend/modulos/pagos/seguridad_tokens.py
"""Cifrado autenticado de credenciales externas de pagos."""
from __future__ import annotations

import base64
import hashlib
import os
import secrets

from cryptography.hazmat.primitives.ciphers.aead import AESGCM


_PREFIJO = "mpenc:v1:"


def _clave() -> bytes:
    secreto = (os.getenv("MERCADOPAGO_TOKEN_ENCRYPTION_KEY") or "").strip()
    if len(secreto) < 32:
        raise RuntimeError(
            "MERCADOPAGO_TOKEN_ENCRYPTION_KEY debe configurarse con al menos 32 caracteres aleatorios."
        )
    return hashlib.sha256(secreto.encode("utf-8")).digest()


def cifrar(valor: str) -> str:
    """Cifra tokens y verificadores OAuth con AES-256-GCM y nonce aleatorio."""
    texto = str(valor or "")
    if not texto:
        raise ValueError("No se puede cifrar un secreto vacío.")
    nonce = secrets.token_bytes(12)
    cifrado = AESGCM(_clave()).encrypt(
        nonce, texto.encode("utf-8"), b"ruta-compartida:pagos:mercadopago:v1",
    )
    contenido = base64.urlsafe_b64encode(nonce + cifrado).decode("ascii").rstrip("=")
    return _PREFIJO + contenido


def descifrar(valor: str) -> str:
    """Descifra exclusivamente el formato versionado creado por este módulo."""
    texto = str(valor or "")
    if not texto.startswith(_PREFIJO):
        raise RuntimeError("La credencial de Mercado Pago no tiene un formato cifrado reconocido.")
    token = texto[len(_PREFIJO):]
    token += "=" * (-len(token) % 4)
    try:
        datos = base64.urlsafe_b64decode(token.encode("ascii"))
        nonce, cifrado = datos[:12], datos[12:]
        return AESGCM(_clave()).decrypt(
            nonce, cifrado, b"ruta-compartida:pagos:mercadopago:v1",
        ).decode("utf-8")
    except Exception as error:
        raise RuntimeError(
            "No se pudo descifrar la credencial de Mercado Pago. Verificá la clave de cifrado."
        ) from error
