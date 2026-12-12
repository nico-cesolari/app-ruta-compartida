# Archivo: backend/compartido/cifrado_correo.py
"""Cifrado autenticado y búsqueda privada de correos de identidad.

El correo se cifra con AES-256-GCM antes de persistirlo. Un HMAC separado
permite localizarlo sin guardar una copia legible ni usar cifrado determinista.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import os
import secrets

from dotenv import load_dotenv
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

load_dotenv()

_PREFIJO = "enc:v1:"  # Compatibilidad con correos cifrados antes de la separación de claves.
_PREFIJO_ACTUAL = "enc:v2:k1:"
_DATOS_ASOCIADOS = b"ruta-compartida:identidad:email:v1"
_DATOS_ASOCIADOS_ACTUAL = b"ruta-compartida:identidad:email:v2:k1"
_CACHE_CLAVES: tuple[tuple[str, str, str], bytes, bytes] | None = None


def _obtener_claves() -> tuple[bytes, bytes]:
    """Resuelve claves K1 por propósito o deriva el formato heredado en desarrollo."""
    global _CACHE_CLAVES
    legado = os.getenv("JWT_SECRET", "").strip()
    cifrado = os.getenv("EMAIL_ENCRYPTION_KEY_K1", "").strip()
    busqueda = os.getenv("EMAIL_LOOKUP_KEY_K1", "").strip()
    firma_cache = (legado, cifrado, busqueda)
    if _CACHE_CLAVES is not None and _CACHE_CLAVES[0] == firma_cache:
        return _CACHE_CLAVES[1], _CACHE_CLAVES[2]
    if len(legado) < 32:
        raise RuntimeError("JWT_SECRET debe seguir disponible para leer correos cifrados heredados.")
    material_legado = legado.encode("utf-8")
    clave_cifrado = (
        hashlib.sha256(cifrado.encode("utf-8")).digest()
        if cifrado else hmac.new(
            material_legado, b"ruta-compartida/email/cifrado/v1", hashlib.sha256
        ).digest()
    )
    clave_busqueda = (
        hashlib.sha256(busqueda.encode("utf-8")).digest()
        if busqueda else hmac.new(
            material_legado, b"ruta-compartida/email/busqueda/v1", hashlib.sha256
        ).digest()
    )
    _CACHE_CLAVES = (firma_cache, clave_cifrado, clave_busqueda)
    return clave_cifrado, clave_busqueda


def _clave_cifrado_legada() -> bytes:
    """Deriva la misma clave que protegía enc:v1 antes de la separación."""
    secreto = os.getenv("JWT_SECRET", "").strip()
    if len(secreto) < 32:
        raise RuntimeError("JWT_SECRET es necesario para descifrar correos enc:v1.")
    return hmac.new(
        secreto.encode("utf-8"),
        b"ruta-compartida/email/cifrado/v1",
        hashlib.sha256,
    ).digest()


def normalizar_correo(email: str) -> str:
    """Normaliza el correo antes de cifrarlo o calcular su índice privado."""
    return str(email or "").strip().lower()


def correo_cifrado(email: str) -> str:
    """Cifra con una clave K1 dedicada; mantiene enc:v1 cuando no hay clave K1."""
    if not email:
        return ""
    valor_original = str(email)
    if valor_original.startswith(_PREFIJO_ACTUAL):
        return valor_original
    if valor_original.startswith(_PREFIJO):
        if not os.getenv("EMAIL_ENCRYPTION_KEY_K1", "").strip():
            return valor_original
        valor_original = correo_legible(valor_original)

    clave, _ = _obtener_claves()
    version_actual = bool(os.getenv("EMAIL_ENCRYPTION_KEY_K1", "").strip())
    nonce = secrets.token_bytes(12)
    asociados = _DATOS_ASOCIADOS_ACTUAL if version_actual else _DATOS_ASOCIADOS
    cifrado = AESGCM(clave).encrypt(
        nonce, normalizar_correo(valor_original).encode("utf-8"), asociados,
    )
    contenido = base64.urlsafe_b64encode(nonce + cifrado).decode("ascii").rstrip("=")
    return (_PREFIJO_ACTUAL if version_actual else _PREFIJO) + contenido


def correo_legible(email: str | None) -> str:
    """Descifra enc:v1 con la clave heredada y enc:v2:k1 con la clave dedicada."""
    if not email:
        return ""
    valor = str(email)
    if valor.startswith(_PREFIJO_ACTUAL):
        if not os.getenv("EMAIL_ENCRYPTION_KEY_K1", "").strip():
            raise RuntimeError("EMAIL_ENCRYPTION_KEY_K1 es necesario para leer correos enc:v2:k1.")
        clave, asociados, prefijo = _obtener_claves()[0], _DATOS_ASOCIADOS_ACTUAL, _PREFIJO_ACTUAL
    elif valor.startswith(_PREFIJO):
        clave, asociados, prefijo = _clave_cifrado_legada(), _DATOS_ASOCIADOS, _PREFIJO
    else:
        return valor

    token = valor[len(prefijo):]
    token += "=" * (-len(token) % 4)
    try:
        datos = base64.urlsafe_b64decode(token.encode("ascii"))
        nonce, cifrado = datos[:12], datos[12:]
        return AESGCM(clave).decrypt(nonce, cifrado, asociados).decode("utf-8")
    except Exception as error:
        raise RuntimeError(
            "No se pudo descifrar un correo. Verificá las claves versionadas de EMAIL_ENCRYPTION."
        ) from error


def indice_correo(email: str) -> str:
    """Calcula un índice HMAC versionado para consultas sin exponer el correo."""
    correo = normalizar_correo(correo_legible(email))
    if not correo:
        return ""
    _, clave = _obtener_claves()
    digest = hmac.new(clave, correo.encode("utf-8"), hashlib.sha256).hexdigest()
    return "k1:" + digest if os.getenv("EMAIL_LOOKUP_KEY_K1", "").strip() else digest


def preparar_correo(email: str) -> tuple[str, str]:
    """Devuelve el texto cifrado y el índice HMAC que se guardan juntos."""
    correo = normalizar_correo(correo_legible(email))
    return correo_cifrado(correo), indice_correo(correo)


def fila_con_correo_legible(fila: dict) -> dict:
    """Proyecta el correo legible y oculta el índice técnico de la persistencia."""
    resultado = dict(fila)
    if "email" in resultado:
        resultado["email"] = correo_legible(resultado["email"])
    resultado.pop("email_hash", None)
    return resultado


def migrar_tabla_correos(con, tabla: str, *, unica: bool = True) -> None:
    """Cifra filas anteriores y crea el índice HMAC para consultas futuras."""
    if not tabla.replace("_", "").isalnum():
        raise ValueError("Nombre de tabla inválido.")

    existentes = {str(fila["name"]) for fila in con.execute(f"PRAGMA table_info({tabla})")}
    if "email_hash" not in existentes:
        con.execute(f"ALTER TABLE {tabla} ADD COLUMN email_hash TEXT")

    filas = con.execute(f"SELECT email, email_hash FROM {tabla}").fetchall()
    for fila in filas:
        original = str(fila["email"] or "")
        clave_encriptacion_dedicada = bool(os.getenv("EMAIL_ENCRYPTION_KEY_K1", "").strip())
        formato_actual = original.startswith(_PREFIJO_ACTUAL)
        formato_heredado_sin_migracion = (
            original.startswith(_PREFIJO) and not clave_encriptacion_dedicada
        )
        if (
            (formato_actual or formato_heredado_sin_migracion)
            and fila["email_hash"] == indice_correo(original)
        ):
            continue
        cifrado, indice = preparar_correo(original)
        if original != cifrado or fila["email_hash"] != indice:
            con.execute(
                f"UPDATE {tabla} SET email = ?, email_hash = ? WHERE email = ?",
                (cifrado, indice, original),
            )

    sufijo = "UNIQUE " if unica else ""
    con.execute(
        f"CREATE {sufijo}INDEX IF NOT EXISTS idx_{tabla}_email_hash ON {tabla}(email_hash)"
    )
