# Archivo: backend/modulos/soporte/seguridad.py
"""Autenticación administrativa con cuentas individuales, MFA y sesiones revocables."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import struct
import time

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from fastapi import HTTPException, Request

from compartido.persistencia import conexion
from compartido.secretos import obtener_secreto
from modulos.identidad.api import exigir_limite_ip, obtener_ip_cliente
from .persistencia import sesiones_admin as repositorio_sesiones

_VENTANA_RATE_LIMIT = 60 * 15
_MAX_SOLICITUDES_POR_IP = 12
_MAX_INTENTOS_LOGIN_POR_IP = 8
_MAX_CUENTAS_ADMIN = 25
_LONGITUD_CODIGO_MFA = 6
_PERIODO_TOTP = 30
_password_hasher = PasswordHasher()
_PATRON_USUARIO = re.compile(r"^[A-Za-z0-9._@-]{2,80}$")


def _entorno_produccion() -> bool:
    return (os.getenv("APP_ENV") or "production").strip().lower() in {"production", "prod"}


def _usuario_admin_configurado() -> str:
    """Devuelve el usuario de compatibilidad usado solo en desarrollo."""
    return os.getenv("DASHBOARD_ADMIN_USER", "admin").strip() or "admin"


def _cuentas_admin_configuradas() -> dict[str, dict]:
    """Carga cuentas individuales; el modo legado solo existe en desarrollo."""
    contenido = (os.getenv("SUPPORT_ADMIN_ACCOUNTS_JSON") or "").strip()
    if not contenido:
        if _entorno_produccion():
            return {}
        usuario = _usuario_admin_configurado()
        contrasena = (os.getenv("SUPPORT_ADMIN_TOKEN") or "").strip()
        return (
            {usuario: {"contrasena_legada": contrasena, "mfa_legado": True, "rol": "operador"}}
            if contrasena else {}
        )

    try:
        cuentas = json.loads(contenido)
    except json.JSONDecodeError as error:
        raise RuntimeError("SUPPORT_ADMIN_ACCOUNTS_JSON no contiene JSON válido.") from error
    if not isinstance(cuentas, list) or not cuentas or len(cuentas) > _MAX_CUENTAS_ADMIN:
        raise RuntimeError("SUPPORT_ADMIN_ACCOUNTS_JSON debe contener entre 1 y 25 cuentas.")

    resultado: dict[str, dict] = {}
    for cuenta in cuentas:
        if not isinstance(cuenta, dict):
            raise RuntimeError("Cada cuenta administrativa debe ser un objeto JSON.")
        usuario = cuenta.get("usuario")
        hash_contrasena = cuenta.get("password_hash")
        secreto_mfa = cuenta.get("totp_secret")
        if not isinstance(usuario, str) or not _PATRON_USUARIO.fullmatch(usuario):
            raise RuntimeError("Una cuenta administrativa tiene un usuario inválido.")
        if usuario in resultado:
            raise RuntimeError("SUPPORT_ADMIN_ACCOUNTS_JSON contiene usuarios duplicados.")
        if not isinstance(hash_contrasena, str) or not hash_contrasena.startswith("$argon2id$"):
            raise RuntimeError(f"La cuenta administrativa {usuario} debe usar un hash Argon2id.")
        if not isinstance(secreto_mfa, str) or len(secreto_mfa) < 16:
            raise RuntimeError(f"La cuenta administrativa {usuario} debe configurar TOTP.")
        try:
            base64.b32decode(secreto_mfa.strip().upper() + "=" * (-len(secreto_mfa.strip()) % 8))
        except Exception as error:
            raise RuntimeError(f"La cuenta administrativa {usuario} tiene una clave TOTP inválida.") from error
        rol = str(cuenta.get("rol") or "operador").strip().lower()
        if rol not in {"lector", "operador", "finanzas"}:
            raise RuntimeError(
                f"La cuenta administrativa {usuario} tiene un rol inválido. "
                "Usá lector, operador o finanzas."
            )
        resultado[usuario] = {
            "password_hash": hash_contrasena,
            "totp_secret": secreto_mfa.strip().upper(),
            "rol": rol,
        }
    return resultado


def validar_configuracion_admin() -> None:
    """Falla al iniciar producción si no hay cuentas individuales con MFA."""
    if _entorno_produccion() and not _cuentas_admin_configuradas():
        raise RuntimeError(
            "Configurá SUPPORT_ADMIN_ACCOUNTS_JSON con cuentas individuales, "
            "hashes Argon2id y secretos TOTP antes de iniciar el panel administrativo."
        )


def _contador_totp_valido(
    secreto: str, codigo: str, instante: int | None = None,
) -> int | None:
    """Resuelve el contador TOTP válido dentro de una ventana de ±30 segundos."""
    if not isinstance(codigo, str) or not re.fullmatch(r"\d{6}", codigo):
        return None
    try:
        clave = base64.b32decode(secreto + "=" * (-len(secreto) % 8))
    except Exception:
        return None
    ahora = int(time.time()) if instante is None else int(instante)
    contador_actual = ahora // _PERIODO_TOTP
    coincidentes = []
    for desplazamiento in (-1, 0, 1):
        contador = contador_actual + desplazamiento
        mensaje = struct.pack(">Q", contador)
        resumen = hmac.new(clave, mensaje, hashlib.sha1).digest()
        offset = resumen[-1] & 0x0F
        numero = struct.unpack(">I", resumen[offset:offset + 4])[0] & 0x7FFFFFFF
        esperado = str(numero % 1_000_000).zfill(_LONGITUD_CODIGO_MFA)
        if hmac.compare_digest(esperado, codigo):
            coincidentes.append(contador)
    return max(coincidentes) if coincidentes else None


def _validar_totp(secreto: str, codigo: str, instante: int | None = None) -> bool:
    """Valida un código TOTP SHA-1 de seis dígitos con una ventana de ±30 segundos."""
    return _contador_totp_valido(secreto, codigo, instante) is not None


def registrar_uso_totp(usuario: str, contador: int, instante: int) -> bool:
    """Consume el código TOTP en la base para impedir que vuelva a usarse."""
    with conexion() as con:
        return repositorio_sesiones.registrar_uso_totp(
            con, usuario, contador, instante,
        )


def verificar_credenciales_admin(usuario: str, contrasena: str, codigo_mfa: str | None) -> bool:
    """Comprueba usuario, Argon2id y segundo factor TOTP."""
    cuentas = _cuentas_admin_configuradas()
    cuenta = cuentas.get(str(usuario or "").strip())
    if not cuenta:
        return False

    contrasena_legada = cuenta.get("contrasena_legada")
    if contrasena_legada is not None:
        return (
            not _entorno_produccion()
            and hmac.compare_digest(str(contrasena), contrasena_legada)
        )

    try:
        contrasena_valida = _password_hasher.verify(cuenta["password_hash"], str(contrasena))
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        contrasena_valida = False
    if not contrasena_valida:
        return False
    instante = int(time.time())
    contador = _contador_totp_valido(cuenta["totp_secret"], codigo_mfa or "", instante)
    if contador is None:
        return False
    # El UPDATE condicional consume el contador una única vez; logins simultáneos
    # con el mismo código no pueden crear dos sesiones.
    return registrar_uso_totp(str(usuario).strip(), contador, instante)


def registrar_sesion_admin(usuario: str, jti: str, creado: int, expira: int) -> None:
    """Persiste la sesión antes de entregar el JWT al navegador."""
    with conexion() as con:
        repositorio_sesiones.crear_sesion(con, jti, usuario, creado, expira)


def revocar_sesion_admin(usuario: str, jti: str) -> bool:
    """Revoca una sesión administrativa sin afectar las demás cuentas."""
    with conexion() as con:
        return repositorio_sesiones.revocar_sesion(con, jti, usuario, int(time.time()))


def _exigir_sesion_admin(datos: dict) -> None:
    """Rechaza tokens sin sesión persistida, revocados o vencidos."""
    jti = datos.get("jti")
    usuario = datos.get("sub")
    if not isinstance(jti, str) or not jti or not isinstance(usuario, str):
        raise HTTPException(status_code=401, detail="La sesión administrativa no es válida.")
    with conexion() as con:
        activa = repositorio_sesiones.esta_activa(con, jti, usuario, int(time.time()))
    if not activa:
        raise HTTPException(status_code=401, detail="La sesión del panel fue revocada o venció. Iniciá sesión nuevamente.")


def _limitar_envios(request: Request) -> None:
    """Comparte el límite de soporte entre instancias mediante persistencia."""
    exigir_limite_ip(
        "soporte_consultas",
        obtener_ip_cliente(request),
        _MAX_SOLICITUDES_POR_IP,
        _VENTANA_RATE_LIMIT,
    )


def _limitar_login(request: Request) -> None:
    """Limita los intentos administrativos con el mismo contador distribuido."""
    exigir_limite_ip(
        "soporte_admin_login",
        obtener_ip_cliente(request),
        _MAX_INTENTOS_LOGIN_POR_IP,
        _VENTANA_RATE_LIMIT,
    )


def _autorizar_admin(token: str | None) -> dict:
    """Valida firma, rol, cuenta individual y sesión revocable."""
    secreto = _exigir_secreto_jwt()
    datos = _decodificar_token_admin(_exigir_token_admin(token), secreto)
    cuenta = _exigir_rol_admin(datos)
    _exigir_sesion_admin(datos)
    datos["support_role"] = cuenta.get("rol", "operador")
    return datos


def _exigir_secreto_jwt() -> str:
    """Exige una clave exclusiva para firmar sesiones administrativas en producción."""
    clave_dedicada = obtener_secreto("ADMIN_JWT_SIGNING_KEY_K1")
    secreto = (
        clave_dedicada
        if _entorno_produccion()
        else clave_dedicada or obtener_secreto("JWT_SECRET")
    )
    if not secreto:
        raise HTTPException(
            status_code=503,
            detail="El servidor no tiene configurada la firma de sesiones administrativas.",
        )
    return secreto


def _exigir_token_admin(token: str | None) -> str:
    """Rechaza solicitudes del panel sin credencial bearer."""
    if not token:
        raise HTTPException(status_code=401, detail="Iniciá sesión para acceder al panel.")
    return token


def _decodificar_token_admin(token: str, secreto: str) -> dict:
    """Verifica JWT administrativo K1; solo desarrollo admite tokens heredados."""
    try:
        return jwt.decode(token, secreto, algorithms=["HS256"])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="La sesión del panel venció. Iniciá sesión de nuevo.")
    except jwt.InvalidSignatureError:
        if _entorno_produccion() or not obtener_secreto("ADMIN_JWT_SIGNING_KEY_K1"):
            raise HTTPException(status_code=401, detail="La sesión del panel no es válida.")
        try:
            return jwt.decode(
                token, obtener_secreto("JWT_SECRET"), algorithms=["HS256"],
            )
        except jwt.ExpiredSignatureError:
            raise HTTPException(status_code=401, detail="La sesión del panel venció. Iniciá sesión de nuevo.")
        except jwt.InvalidTokenError:
            raise HTTPException(status_code=401, detail="La sesión del panel no es válida.")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="La sesión del panel no es válida.")


def exigir_rol_operador(admin: dict) -> None:
    """Permite moderación a operadores y finanzas, nunca a lectores."""
    if admin.get("support_role", "operador") not in {"operador", "finanzas"}:
        raise HTTPException(
            status_code=403,
            detail="Esta operación requiere permisos de operador del panel.",
        )


def exigir_rol_finanzas(admin: dict) -> None:
    """Impide iniciar reintegros desde cuentas sin el rol financiero."""
    if admin.get("support_role", "operador") != "finanzas":
        raise HTTPException(
            status_code=403,
            detail="Esta operación requiere el rol financiero del panel.",
        )


def _exigir_rol_admin(datos: dict) -> dict:
    """Permite únicamente usuarios configurados y devuelve sus permisos."""
    cuentas = _cuentas_admin_configuradas()
    autorizado = (
        datos.get("role") == "dashboard_admin"
        and isinstance(datos.get("sub"), str)
        and datos["sub"] in cuentas
    )
    if not autorizado:
        raise HTTPException(
            status_code=403,
            detail="La sesión no tiene permisos de administración.",
        )
    return cuentas[datos["sub"]]


def cuentas_admin_disponibles() -> list[dict[str, str]]:
    """Devuelve nombres y roles administrativos configurados, nunca secretos."""
    cuentas = _cuentas_admin_configuradas()
    if cuentas:
        return [
            {"usuario": usuario, "rol": rol}
            for usuario, cuenta in sorted(cuentas.items())
            if (rol := str(cuenta.get("rol", "operador"))) in {"operador", "finanzas"}
        ]

    # En desarrollo/test el acceso legacy comparte un único operador. Lo
    # exponemos como responsable asignable sin devolver el token ni su hash.
    entorno = os.getenv("APP_ENV", "development").strip().lower()
    if (
        entorno in {"development", "dev", "test", "testing"}
        and os.getenv("SUPPORT_ADMIN_TOKEN", "").strip()
    ):
        usuario = os.getenv("DASHBOARD_ADMIN_USER", "admin").strip() or "admin"
        return [{"usuario": usuario, "rol": "operador"}]
    return []
