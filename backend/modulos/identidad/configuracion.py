# Archivo: backend/modulos/identidad/configuracion.py
"""Configuración de identidad y secretos versionados por propósito."""
from __future__ import annotations

import logging
import os
import re
import secrets

from dotenv import load_dotenv
from fastapi.security import HTTPBearer
from jwt import PyJWKClient

load_dotenv()

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
CLIENT_ID_IOS = (os.getenv("GOOGLE_CLIENT_ID_IOS") or os.getenv("CLIENT_ID_IOS") or "").strip()
GOOGLE_AUDIENCIAS = [
    valor.strip()
    for valor in (
        [GOOGLE_CLIENT_ID or "", CLIENT_ID_IOS]
        + os.getenv("GOOGLE_CLIENT_IDS", "").split(",")
    )
    if valor.strip()
]

# Se conserva solo para leer credenciales cifradas y sesiones heredadas.
JWT_SECRET = (os.getenv("JWT_SECRET") or "").strip()
if (
    len(JWT_SECRET) < 32
    or JWT_SECRET in {"GENERAR_AL_PREPARAR", "ruta-compartida-docker-dev-only-change-me"}
):
    raise RuntimeError(
        "JWT_SECRET no es seguro. Ejecutá ./preparar_entorno.sh para generar un secreto local."
    )

JWT_ALGORITHM = "HS256"
JWT_DURACION_SEGUNDOS = 60 * 15
APP_ENV = (os.getenv("APP_ENV") or "production").strip().lower()


def _secreto_de_proposito(nombre: str) -> str:
    """Usa una clave dedicada; el secreto heredado solo sirve como fallback local."""
    return (os.getenv(nombre) or "").strip() or JWT_SECRET


ACCESS_TOKEN_SIGNING_KEY_K1 = _secreto_de_proposito("ACCESS_TOKEN_SIGNING_KEY_K1")
ADMIN_JWT_SIGNING_KEY_K1 = _secreto_de_proposito("ADMIN_JWT_SIGNING_KEY_K1")
EMAIL_ENCRYPTION_KEY_K1 = _secreto_de_proposito("EMAIL_ENCRYPTION_KEY_K1")
EMAIL_LOOKUP_KEY_K1 = _secreto_de_proposito("EMAIL_LOOKUP_KEY_K1")
EMAIL_VERIFICATION_KEY_K1 = _secreto_de_proposito("EMAIL_VERIFICATION_KEY_K1")
REFRESH_TOKEN_HASH_KEY_K1 = _secreto_de_proposito("REFRESH_TOKEN_HASH_KEY_K1")
AUTH_RATE_LIMIT_KEY_K1 = _secreto_de_proposito("AUTH_RATE_LIMIT_KEY_K1")
PRIVATE_MEDIA_SIGNING_KEY_K1 = _secreto_de_proposito("PRIVATE_MEDIA_SIGNING_KEY_K1")
SECURITY_EVENT_HASH_KEY_K1 = _secreto_de_proposito("SECURITY_EVENT_HASH_KEY_K1")

_CLAVES_PROPOSITO = {
    "ACCESS_TOKEN_SIGNING_KEY_K1": ACCESS_TOKEN_SIGNING_KEY_K1,
    "ADMIN_JWT_SIGNING_KEY_K1": ADMIN_JWT_SIGNING_KEY_K1,
    "EMAIL_ENCRYPTION_KEY_K1": EMAIL_ENCRYPTION_KEY_K1,
    "EMAIL_LOOKUP_KEY_K1": EMAIL_LOOKUP_KEY_K1,
    "EMAIL_VERIFICATION_KEY_K1": EMAIL_VERIFICATION_KEY_K1,
    "REFRESH_TOKEN_HASH_KEY_K1": REFRESH_TOKEN_HASH_KEY_K1,
    "AUTH_RATE_LIMIT_KEY_K1": AUTH_RATE_LIMIT_KEY_K1,
    "PRIVATE_MEDIA_SIGNING_KEY_K1": PRIVATE_MEDIA_SIGNING_KEY_K1,
    "SECURITY_EVENT_HASH_KEY_K1": SECURITY_EVENT_HASH_KEY_K1,
}
if APP_ENV in {"production", "prod"}:
    _faltantes = [
        nombre for nombre in _CLAVES_PROPOSITO
        if not (os.getenv(nombre) or "").strip()
    ]
    if _faltantes:
        raise RuntimeError(
            "En producción se requieren claves independientes por propósito: "
            + ", ".join(_faltantes)
            + ". Configuralas en el gestor de secretos antes de iniciar la API."
        )
    _claves_con_debilidad = [
        nombre for nombre, valor in _CLAVES_PROPOSITO.items()
        if len(valor) < 32 or valor == JWT_SECRET
    ]
    if _claves_con_debilidad:
        raise RuntimeError(
            "Las claves dedicadas deben tener al menos 32 caracteres y ser distintas "
            "de JWT_SECRET: " + ", ".join(_claves_con_debilidad)
        )
    if len(set(_CLAVES_PROPOSITO.values())) != len(_CLAVES_PROPOSITO):
        raise RuntimeError("Cada propósito debe usar una clave distinta.")

APPLE_CLIENT_ID = (os.getenv("APPLE_CLIENT_ID") or "").strip()
APPLE_CLIENT_IDS = [
    valor.strip()
    for valor in ([APPLE_CLIENT_ID] + os.getenv("APPLE_CLIENT_IDS", "").split(","))
    if valor.strip()
]
if not APPLE_CLIENT_IDS and APP_ENV not in {"production", "prod"}:
    # Coincide con ios.bundleIdentifier / android.package del proyecto móvil.
    APPLE_CLIENT_IDS = ["com.nicocesolari.rutacompartida"]
if APP_ENV in {"production", "prod"} and not APPLE_CLIENT_IDS:
    raise RuntimeError(
        "APPLE_CLIENT_ID es obligatorio en producción. Configurá el Bundle ID "
        "real de la aplicación antes de iniciar la API."
    )

if (
    APP_ENV in {"development", "test"}
    and os.getenv("ALLOW_EXPO_GO_APPLE_AUTH", "").strip().lower() == "true"
):
    APPLE_CLIENT_IDS.append("host.exp.Exponent")

_apple_jwks = PyJWKClient("https://appleid.apple.com/auth/keys")
ITERACIONES_HASH = 240_000
REGEX_EMAIL = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")

log = logging.getLogger("ruta")
logging.basicConfig(level=logging.INFO)
esquema_bearer = HTTPBearer()
_SALT_RELLENO = secrets.token_bytes(16)
