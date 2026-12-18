# Archivo: backend/modulos/identidad/casos_uso/sesiones.py
"""Casos de uso de autenticación, sesión y credenciales de Identidad."""
from __future__ import annotations

from modulos.identidad.errores import ErrorIdentidad
import hashlib
import hmac
import os
import time

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

from modulos.identidad.persistencia.perfiles import (
    incrementar_version_token,
    obtener_usuario as obtener_usuario_perfil_repo,
    obtener_usuario_para_autenticacion as obtener_usuario_repo,
)
from modulos.identidad.persistencia.sesiones import (
    crear_refresh_token,
    revocar_todas_las_sesiones,
    rotar_refresh_token,
)
from modulos.identidad.configuracion import (
    APP_ENV,
    ITERACIONES_HASH,
    JWT_ALGORITHM,
    JWT_DURACION_SEGUNDOS,
    JWT_SECRET,
    _SALT_RELLENO,
)
from modulos.identidad.integraciones.analisis_licencia import analizar_licencia_con_ia
from modulos.identidad.almacenamiento import presentar_imagen_identidad
from modulos.identidad.politicas import sesiones as politicas_sesion


_HASHER_PASSWORD = PasswordHasher(
    time_cost=2,
    memory_cost=19_456,
    parallelism=1,
    hash_len=32,
    salt_len=16,
)


def crear_hash_argon2(password: str) -> bytes:
    """Crea un hash Argon2id nuevo con parámetros compatibles con OWASP."""
    return _HASHER_PASSWORD.hash(password).encode("ascii")


def verificar_hash_password(
    password: str, salt: bytes, hash_guardado: bytes | str,
) -> tuple[bool, bool]:
    """Verifica Argon2id o PBKDF2 legado y señala cuándo corresponde migrar."""
    guardado = hash_guardado.encode("ascii") if isinstance(hash_guardado, str) else bytes(hash_guardado)
    if guardado.startswith(b"$argon2id$"):
        return _verificar_argon2(password, guardado), _necesita_actualizacion_argon2(guardado)
    calculado = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, ITERACIONES_HASH,
    )
    return hmac.compare_digest(calculado, guardado), True


def _verificar_argon2(password: str, guardado: bytes) -> bool:
    try:
        return _HASHER_PASSWORD.verify(guardado.decode("ascii"), password)
    except (InvalidHashError, VerificationError, VerifyMismatchError):
        return False


def _necesita_actualizacion_argon2(guardado: bytes) -> bool:
    try:
        return _HASHER_PASSWORD.check_needs_rehash(guardado.decode("ascii"))
    except (InvalidHashError, VerificationError):
        return True


def hashear_password(password: str, salt: bytes) -> bytes:
    """Verifica compatibilidad: genera PBKDF2 solo para fixtures legados."""
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, ITERACIONES_HASH)


_HASH_RELLENO = crear_hash_argon2("relleno")


def normalizar_email(email: str) -> str:
    """Normaliza los correos para comparaciones y persistencia."""
    return email.strip().lower()


def hash_codigo_registro(email: str, codigo: str) -> str:
    """Genera un HMAC K1 de verificación independiente del JWT de acceso."""
    mensaje = f"{email}:{codigo}".encode()
    clave_dedicada = (os.getenv("EMAIL_VERIFICATION_KEY_K1") or "").strip()
    secreto = clave_dedicada or JWT_SECRET
    digest = hmac.new(secreto.encode(), mensaje, hashlib.sha256).hexdigest()
    return "k1:" + digest if clave_dedicada else digest


def hash_codigo_registro_legado(email: str, codigo: str) -> str:
    """Lee códigos emitidos antes de separar los secretos por propósito."""
    mensaje = f"{email}:{codigo}".encode()
    return hmac.new(JWT_SECRET.encode(), mensaje, hashlib.sha256).hexdigest()


def crear_token_propio(usuario: dict) -> str:
    """Crea un JWT firmado para la sesión de Ruta Compartida."""
    ahora = int(time.time())
    contenido = {
        "sub": usuario["google_id"],
        "tv": int(usuario.get("token_version", 0)),
        "iat": ahora,
        "exp": ahora + JWT_DURACION_SEGUNDOS,
    }
    secreto_acceso = (
        (os.getenv("ACCESS_TOKEN_SIGNING_KEY_K1") or "").strip()
        or JWT_SECRET
    )
    return jwt.encode(
        contenido,
        secreto_acceso,
        algorithm=JWT_ALGORITHM,
        headers={"kid": "k1"},
    )


def respuesta_sesion(usuario: dict) -> dict:
    """Fachada compatible de emisión de la sesión inicial."""
    return GestorSesiones().crear_respuesta(usuario)

def renovar_sesion(refresh_token: str) -> dict:
    """Fachada compatible de rotación del refresh token."""
    return GestorSesiones().renovar(refresh_token)

def _formatear_sesion(
    usuario: dict, refresh_token: str, crear_access=None, presentar_foto=None,
) -> dict:
    """Construye la respuesta pública sin exponer los contadores internos."""
    crear = crear_token_propio if crear_access is None else crear_access
    presentar = presentar_imagen_identidad if presentar_foto is None else presentar_foto
    usuario_publico = politicas_sesion.usuario_sin_datos_internos(usuario)
    usuario_publico["foto"] = presentar(usuario_publico.get("foto"))
    return {
        "token": crear(usuario),
        "refresh_token": refresh_token,
        "expires_in": JWT_DURACION_SEGUNDOS,
        "usuario": usuario_publico,
    }


def obtener_usuario_por_id(usuario_id: str) -> dict | None:
    """Consulta un usuario por identificador a través del repositorio."""
    return obtener_usuario_perfil_repo(usuario_id)


def obtener_usuario_actual(credenciales) -> dict:
    """Fachada compatible: valida las credenciales entregadas por el adaptador HTTP."""
    return obtener_usuario_por_token(credenciales.credentials)


def obtener_usuario_por_token(token: str) -> dict:
    """Valida firma, expiración y versión revocable de un access token."""
    datos = _decodificar_token(token)
    usuario = _exigir_usuario_existente(datos["sub"])
    _exigir_version_sesion_valida(datos, usuario)
    usuario.pop("token_version", None)
    return usuario


def autenticar_usuario_por_token(token: str) -> tuple[dict | None, str | None]:
    """Devuelve usuario o motivo de rechazo sin filtrar excepciones HTTP al consumidor."""
    try:
        return obtener_usuario_por_token(token), None
    except ErrorIdentidad as error:
        return None, error.mensaje


def _decodificar_token(token: str) -> dict:
    """Verifica K1 por kid; JWT sin kid solo se aceptan durante una migración explícita."""
    try:
        encabezado = jwt.get_unverified_header(token)
    except jwt.InvalidTokenError as error:
        raise ErrorIdentidad(401, "Sesión inválida. Iniciá sesión de nuevo.") from error

    kid = encabezado.get("kid")
    if kid == "k1":
        secreto = (
            (os.getenv("ACCESS_TOKEN_SIGNING_KEY_K1") or "").strip()
            or JWT_SECRET
        )
    elif kid is None:
        compatibilidad = (
            (os.getenv("ALLOW_LEGACY_ACCESS_TOKENS") or "").strip().lower()
        )
        migracion_habilitada = (
            compatibilidad in {"1", "true", "yes"}
            and APP_ENV in {"development", "qa", "test"}
        )
        if not migracion_habilitada:
            raise ErrorIdentidad(
                401,
                "Tu sesión usa una credencial anterior. Iniciá sesión de nuevo.",
            )
        secreto = JWT_SECRET
    else:
        raise ErrorIdentidad(
            401, "La versión de tu sesión no es compatible. Iniciá sesión de nuevo.",
        )

    try:
        return jwt.decode(token, secreto, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError as error:
        raise ErrorIdentidad(401, "Tu sesión venció. Iniciá sesión de nuevo.") from error
    except jwt.InvalidTokenError as error:
        raise ErrorIdentidad(401, "Sesión inválida. Iniciá sesión de nuevo.") from error


def _exigir_usuario_existente(usuario_id: str) -> dict:
    usuario = obtener_usuario_repo(usuario_id)
    if usuario is None:
        raise ErrorIdentidad(401, "Usuario no encontrado")
    return usuario


def _exigir_version_sesion_valida(datos: dict, usuario: dict) -> None:
    """Rechaza JWT emitidos antes de la última revocación de cuenta."""
    version_token = datos.get("tv", 0)
    version_actual = usuario.get("token_version", 0)
    if not politicas_sesion.token_version_vigente(version_token, version_actual):
        raise ErrorIdentidad(401, "Tu sesión fue cerrada. Iniciá sesión de nuevo.")


def revocar_sesiones_usuario(usuario_id: str) -> None:
    """Fachada compatible de revocación de todas las sesiones de la cuenta."""
    GestorSesiones().revocar_todas(usuario_id)

class GestorSesiones:
    """Controlador de emisión, renovación y revocación de sesiones."""

    def __init__(
        self, crear_refresh=None, rotar_refresh=None, incrementar_version=None,
        revocar_todas=None, crear_access=None, presentar_foto=None, formatear=None,
    ):
        self._crear_refresh = crear_refresh or crear_refresh_token
        self._rotar_refresh = rotar_refresh or rotar_refresh_token
        self._incrementar_version = incrementar_version or incrementar_version_token
        self._revocar_todas = revocar_todas or revocar_todas_las_sesiones
        self._crear_access = crear_access or crear_token_propio
        self._presentar_foto = presentar_foto or presentar_imagen_identidad
        self._formatear = formatear or _formatear_sesion

    def crear_respuesta(self, usuario: dict) -> dict:
        refresh = self._crear_refresh(
            usuario["google_id"], int(usuario.get("token_version", 0)),
        )
        return self._formatear(
            usuario, refresh, self._crear_access, self._presentar_foto,
        )

    def renovar(self, refresh_token: str) -> dict:
        rotacion = self._rotar_refresh(refresh_token)
        if rotacion is None:
            raise ErrorIdentidad(401, "La sesión venció o ya fue utilizada. Iniciá sesión de nuevo.")
        usuario, token_nuevo = rotacion
        return self._formatear(
            usuario, token_nuevo, self._crear_access, self._presentar_foto,
        )

    def revocar_todas(self, usuario_id: str) -> None:
        if not self._incrementar_version(usuario_id):
            raise ErrorIdentidad(401, "La cuenta ya no existe.")
        self._revocar_todas(usuario_id)
