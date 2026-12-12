# Archivo: backend/modulos/identidad/casos_uso/autenticacion_correo.py
"""Casos de uso de registro, acceso y recuperación por correo."""
from __future__ import annotations

from modulos.identidad.errores import ErrorIdentidad
import hashlib
import hmac
import logging
import os
import re
import secrets
import time
import uuid
from urllib.parse import urlsplit

from compartido.fechas import epoch_a_iso_utc
from compartido.persistencia import IntegrityError
from modulos.identidad.configuracion import REGEX_EMAIL
from modulos.identidad.persistencia.credenciales import (
    guardar_token_recuperacion,
    obtener_credencial,
    restablecer_contrasena_con_token,
    migrar_hash_credencial,
)
from modulos.identidad.persistencia.perfiles import (
    actualizar_perfil,
    correo_ya_registrado,
    obtener_usuario,
)
from modulos.identidad.modelos import validar_fecha_nacimiento_adulto
from modulos.identidad.persistencia.registros import (
    actualizar_codigo_registro,
    crear_registro_pendiente,
    eliminar_registro_pendiente,
    finalizar_registro_pendiente,
    obtener_registro_pendiente,
    sumar_intento_registro,
)
from modulos.identidad.casos_uso.sesiones import (
    _HASH_RELLENO,
    _SALT_RELLENO,
    crear_hash_argon2,
    verificar_hash_password,
    hash_codigo_registro,
    hash_codigo_registro_legado,
    normalizar_email,
)


class GestorAutenticacionCorreo:
    """Controlador de aplicación del registro, login y recuperación por correo."""

    def __init__(self, **dependencias):
        self._configurar_persistencia(dependencias)
        self._configurar_credenciales(dependencias)
        self._configurar_seguridad(dependencias)

    def _configurar_persistencia(self, dependencias):
        self._abrir_registro = dependencias.get("abrir_registro") or crear_registro_pendiente
        self._eliminar_registro = dependencias.get("eliminar_registro") or eliminar_registro_pendiente
        self._obtener_registro = dependencias.get("obtener_registro") or obtener_registro_pendiente
        self._sumar_intentos = dependencias.get("sumar_intentos") or sumar_intento_registro
        self._actualizar_codigo = dependencias.get("actualizar_codigo") or actualizar_codigo_registro
        self._finalizar_registro = dependencias.get("finalizar_registro") or finalizar_registro_pendiente
        self._correo_registrado = dependencias.get("correo_registrado") or correo_ya_registrado
        self._guardar_token = dependencias.get("guardar_token") or guardar_token_recuperacion
        self._obtener_credencial = dependencias.get("obtener_credencial_usuario") or obtener_credencial
        self._restablecer_token = dependencias.get("restablecer_token") or restablecer_contrasena_con_token
        self._migrar_credencial = dependencias.get("migrar_credencial") or migrar_hash_credencial
        self._obtener_usuario = dependencias.get("obtener_usuario_por_id") or obtener_usuario
        self._actualizar_perfil = dependencias.get("actualizar_perfil") or actualizar_perfil

    def _configurar_credenciales(self, dependencias):
        self._normalizar = dependencias.get("normalizar") or normalizar_email
        self._hash_password = dependencias.get("hash_password") or crear_hash_argon2
        self._verificar_password = dependencias.get("verificar_password") or verificar_hash_password
        self._hash_codigo = dependencias.get("hash_codigo") or hash_codigo_registro
        self._regex_email = dependencias.get("regex_email") or REGEX_EMAIL

    def _configurar_seguridad(self, dependencias):
        self._reloj = dependencias.get("reloj") or (lambda: int(time.time()))
        self._generar_codigo = dependencias.get("generar_codigo") or secrets.randbelow
        self._generar_id = dependencias.get("generar_id") or (lambda: uuid.uuid4().hex)
        self._generar_salt = dependencias.get("generar_salt") or (lambda: secrets.token_bytes(16))
        self._generar_token = dependencias.get("generar_token") or secrets.token_urlsafe
        self._leer_url_reset = dependencias.get("leer_url_reset") or (
            lambda: os.getenv("PASSWORD_RESET_URL", "").strip().rstrip("/")
        )

    def _nuevo_codigo(self) -> str:
        if self._generar_codigo is secrets.randbelow:
            return _nuevo_codigo()
        return _nuevo_codigo(self._generar_codigo)

    def preparar_registro(
        self, email: str, password: str, fecha_nacimiento: str,
    ) -> tuple[str, str]:
        email_normalizado = self._normalizar(email)
        _validar_correo_nuevo(email_normalizado, self._regex_email, self._correo_registrado)
        codigo = self._nuevo_codigo()
        registro = _crear_registro_pendiente(
            email_normalizado, password, codigo, self._reloj, self._generar_id,
            self._generar_salt, self._hash_password, self._hash_codigo,
            fecha_nacimiento,
        )
        _persistir_registro(registro, self._abrir_registro)
        return email_normalizado, codigo

    def cancelar_registro(self, email: str) -> None:
        self._eliminar_registro(self._normalizar(email))

    def confirmar_registro(self, email: str, codigo: str) -> dict:
        normalizado = self._normalizar(email)
        pendiente = _obtener_registro_vigente(
            normalizado, self._obtener_registro, self._eliminar_registro, self._reloj,
        )
        _validar_codigo(
            normalizado, codigo, pendiente, self._hash_codigo,
            self._sumar_intentos, self._reloj,
        )
        return _finalizar_registro(normalizado, self._finalizar_registro)

    def preparar_reenvio(self, email: str) -> tuple[str, str]:
        normalizado = self._normalizar(email)
        pendiente = self._obtener_registro(normalizado)
        # RN-072: La verificación y el reenvío solo pueden operar sobre un registro pendiente.
        if not pendiente:
            raise ErrorIdentidad(400, "No hay un registro pendiente. Volvé a iniciar el registro.")
        _validar_limite_reenvios(pendiente)
        codigo = self._nuevo_codigo()
        self._actualizar_codigo(
            normalizado, self._hash_codigo(normalizado, codigo),
            self._reloj() + 600, True,
        )
        return normalizado, codigo

    def preparar_recuperacion(self, email: str) -> tuple[str, str] | None:
        normalizado = self._normalizar(email)
        if not self._regex_email.match(normalizado):
            return None
        # RN-072: La recuperación solo puede iniciarse para una cuenta registrada.
        if not self._obtener_credencial(normalizado):
            return None
        return _crear_enlace_recuperacion(
            normalizado, self._guardar_token, self._reloj,
            self._leer_url_reset, self._generar_token,
        )

    def restablecer_contrasena(self, token: str, password: str) -> None:
        token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
        salt = self._generar_salt()
        hash_nuevo = self._hash_password(password)
        actualizado = self._restablecer_token(
            token_hash, salt, hash_nuevo, self._reloj(),
        )
        # RN-072: Solo se restablece la contraseña con un token vigente y todavía no utilizado.
        if not actualizado:
            raise ErrorIdentidad(400, "El enlace venció o ya fue utilizado. Solicitá uno nuevo.")

    # CU-001: Ejecuta el inicio de sesión por correo y establece la sesión autenticada.
    def iniciar_sesion(
        self, email: str, password: str, fecha_nacimiento: str | None = None,
    ) -> dict:
        if fecha_nacimiento:
            fecha_nacimiento = validar_fecha_nacimiento_adulto(fecha_nacimiento)
        credencial = self._obtener_credencial(self._normalizar(email))
        salt = credencial["salt"] if credencial else _SALT_RELLENO
        esperado = credencial["hash"] if credencial else _HASH_RELLENO
        coincide, necesita_migracion = self._verificar_password(password, salt, esperado)
        if credencial is None or not coincide:
            raise ErrorIdentidad(401, "Correo o contraseña incorrectos.")
        if necesita_migracion:
            self._migrar_hash(email, salt, esperado, password)
        usuario = _obtener_usuario_credencial(credencial["usuario_id"], self._obtener_usuario)
        fecha_existente = usuario.get("fecha_nacimiento")
        if fecha_nacimiento and fecha_existente and fecha_existente != fecha_nacimiento:
            raise ErrorIdentidad(401, "La fecha de nacimiento no coincide con los datos de tu cuenta.")
        if fecha_nacimiento and not fecha_existente:
            self._actualizar_perfil(
                credencial["usuario_id"], {"fecha_nacimiento": fecha_nacimiento},
            )
            usuario = _obtener_usuario_credencial(
                credencial["usuario_id"], self._obtener_usuario,
            )
        return usuario

    def _migrar_hash(self, email, salt_anterior, hash_anterior, password):
        try:
            salt_nuevo = self._generar_salt()
            self._migrar_credencial(
                self._normalizar(email), salt_anterior, hash_anterior,
                salt_nuevo, self._hash_password(password),
            )
        except Exception:
            logging.getLogger("ruta.identidad").exception(
                "No se pudo migrar la credencial a Argon2id."
            )


def preparar_registro(
    email: str, password: str, fecha_nacimiento: str,
) -> tuple[str, str]:
    """Fachada compatible del registro por correo."""
    return GestorAutenticacionCorreo().preparar_registro(
        email, password, fecha_nacimiento,
    )


def cancelar_registro(email: str) -> None:
    """Fachada compatible de cancelación de alta pendiente."""
    GestorAutenticacionCorreo().cancelar_registro(email)


def confirmar_registro(email: str, codigo: str) -> dict:
    """Fachada compatible de confirmación del código de registro."""
    return GestorAutenticacionCorreo().confirmar_registro(email, codigo)


def preparar_reenvio(email: str) -> tuple[str, str]:
    """Fachada compatible de reenvío del código de registro."""
    return GestorAutenticacionCorreo().preparar_reenvio(email)


def preparar_recuperacion(email: str) -> tuple[str, str] | None:
    """Fachada compatible de inicio de recuperación de contraseña."""
    return GestorAutenticacionCorreo().preparar_recuperacion(email)


def restablecer_contrasena(token: str, password: str) -> None:
    """Fachada compatible de consumo del enlace de recuperación."""
    GestorAutenticacionCorreo().restablecer_contrasena(token, password)


def iniciar_sesion_correo(email: str, password: str) -> dict:
    """Fachada compatible del inicio de sesión por correo."""
    return GestorAutenticacionCorreo().iniciar_sesion(email, password)


def _validar_correo_nuevo(email: str, regex=None, registrado=None) -> None:
    validar = REGEX_EMAIL if regex is None else regex
    existe = correo_ya_registrado if registrado is None else registrado
    # RN-071: El registro requiere una dirección de correo con formato válido.
    if not validar.match(email):
        raise ErrorIdentidad(400, "Ingresá un correo válido.")
    # RN-071: No se pueden crear dos cuentas con la misma dirección de correo.
    if existe(email):
        raise ErrorIdentidad(409, "Ya existe una cuenta con ese correo.")


def _nuevo_codigo(generar_numero=None) -> str:
    generar = secrets.randbelow if generar_numero is None else generar_numero
    return f"{generar(1_000_000):06d}"


def _crear_registro_pendiente(
    email: str, password: str, codigo: str, reloj=None, generar_id=None,
    generar_salt=None, hash_password=None, hash_codigo=None,
    fecha_nacimiento: str | None = None,
) -> dict:
    ahora = int((reloj or time.time)())
    crear_id = (lambda: uuid.uuid4().hex) if generar_id is None else generar_id
    crear_hash = crear_hash_argon2 if hash_password is None else hash_password
    crear_hash_codigo = hash_codigo_registro if hash_codigo is None else hash_codigo
    salt = secrets.token_bytes(16) if generar_salt is None else generar_salt()
    return _datos_registro_pendiente(
        email, password, codigo, ahora, crear_id, salt, crear_hash, crear_hash_codigo,
        fecha_nacimiento,
    )


def _datos_registro_pendiente(
    email, password, codigo, ahora, crear_id, salt, crear_hash, crear_hash_codigo,
    fecha_nacimiento: str | None = None,
):
    return {
        "google_id": f"local-{crear_id()}",
        "email": email, "nombre": email.split("@")[0], "foto": None,
        "fecha_nacimiento": fecha_nacimiento,
        "salt": salt, "hash": crear_hash(password),
        "codigo_hash": crear_hash_codigo(email, codigo),
        "expira": ahora + 600, "intentos": 0, "reenvios": 0, "creado": ahora,
        "creado_iso": epoch_a_iso_utc(ahora),
    }

def _persistir_registro(registro: dict, crear=None) -> None:
    persistir = crear_registro_pendiente if crear is None else crear
    try:
        persistir(registro)
    except IntegrityError:
        raise ErrorIdentidad(409, "Ya existe una cuenta con ese correo.")


def _obtener_registro_vigente(email: str, obtener=None, eliminar=None, reloj=None) -> dict:
    consultar = obtener_registro_pendiente if obtener is None else obtener
    borrar = eliminar_registro_pendiente if eliminar is None else eliminar
    ahora = int((reloj or time.time)())
    pendiente = consultar(email)
    if not pendiente:
        raise ErrorIdentidad(400, "No hay un registro pendiente. Volvé a iniciar el registro.")
    # RN-072: El código de registro deja de ser válido al alcanzar su fecha de expiración.
    if int(pendiente["expira"]) <= ahora:
        borrar(email)
        raise ErrorIdentidad(400, "El código venció. Volvé a iniciar el registro.")
    return pendiente


def _validar_codigo(
    email: str, codigo: str, pendiente: dict, hashear=None, sumar_intentos=None, reloj=None,
) -> None:
    crear_hash = hash_codigo_registro if hashear is None else hashear
    sumar = sumar_intento_registro if sumar_intentos is None else sumar_intentos
    calculado = crear_hash(email, codigo)
    # La comparación heredada permite terminar registros pendientes durante la rotación.
    legado = hash_codigo_registro_legado(email, codigo)
    # RN-072: El registro solo se confirma cuando el código ingresado coincide con el hash enviado.
    if (
        hmac.compare_digest(calculado, pendiente["codigo_hash"])
        or hmac.compare_digest(legado, pendiente["codigo_hash"])
    ):
        return
    intentos = sumar(email)
    # RN-072: Después de cinco intentos fallidos se bloquea la verificación del registro.
    if intentos >= 5:
        raise ErrorIdentidad(429, "Superaste los intentos. Volvé a iniciar el registro.")
    restantes = 5 - intentos
    raise ErrorIdentidad(400, f"El código no es correcto. Intentos restantes: {restantes}.")


def _finalizar_registro(email: str, finalizar=None) -> dict:
    confirmar = finalizar_registro_pendiente if finalizar is None else finalizar
    try:
        return confirmar(email)
    except IntegrityError:
        raise ErrorIdentidad(409, "Ya existe una cuenta con ese correo.")


def _validar_limite_reenvios(pendiente: dict) -> None:
    # RN-072: Se limita a tres la cantidad de reenvíos del código de registro.
    if int(pendiente["reenvios"]) >= 3:
        raise ErrorIdentidad(429, "Ya se reenviaron varios códigos. Volvé a iniciar el registro más tarde.")


def _crear_enlace_recuperacion(
    email: str, guardar_token=None, reloj=None, leer_url=None, generar_token=None,
) -> tuple[str, str] | None:
    """Genera un enlace de un solo uso solo para una URL HTTPS configurada."""
    leer = leer_url or (lambda: os.getenv("PASSWORD_RESET_URL", "").strip().rstrip("/"))
    base = leer()
    url = urlsplit(base)
    if not _url_reset_segura(url):
        return None
    ahora = int((reloj or time.time)())
    crear_token = generar_token or secrets.token_urlsafe
    token = crear_token(32)
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    guardar = guardar_token_recuperacion if guardar_token is None else guardar_token
    # RN-072: El enlace de recuperación debe quedar guardado como token de un solo uso antes de entregarse.
    if not guardar(email, token_hash, ahora + 3600, ahora):
        return None
    return email, f"{base}/{token}"


def _url_reset_segura(url) -> bool:
    valida = (
        url.scheme == "https" and bool(url.hostname) and not url.username
        and not url.password and not url.query and not url.fragment
        and url.path.rstrip("/") == "/auth/reset-password"
    )
    # RN-072: El enlace de recuperación solo puede generarse sobre la ruta HTTPS segura configurada.
    if not valida:
        logging.getLogger("ruta.identidad").error(
            "PASSWORD_RESET_URL debe ser la ruta HTTPS verificada "
            "https://dominio-propio/auth/reset-password."
        )
    return valida

def _obtener_usuario_credencial(usuario_id: str, consultar=None) -> dict:
    obtener = obtener_usuario if consultar is None else consultar
    usuario = obtener(usuario_id)
    if usuario is None:
        raise ErrorIdentidad(401, "Correo o contraseña incorrectos.")
    return usuario
