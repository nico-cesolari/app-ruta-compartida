# Archivo: backend/modulos/identidad/rutas/correo.py
"""Endpoints de registro, acceso y recuperación de contraseña por correo."""
from __future__ import annotations

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request

import correo
from modulos.identidad.modelos import (
    ConfirmarRegistroBody,
    LoginCorreoBody,
    RegistroBody,
    ReenviarCodigoBody,
    RestablecerContrasenaBody,
    SolicitarRecuperacionBody,
)
from modulos.identidad.casos_uso.sesiones import normalizar_email, respuesta_sesion
from modulos.identidad.limites import exigir_limite_autenticacion, obtener_ip_cliente
from modulos.identidad.casos_uso.autenticacion_correo import GestorAutenticacionCorreo
from modulos.identidad.errores import ErrorIdentidad

gestor_autenticacion_correo = GestorAutenticacionCorreo()


def registrar_rutas_correo(router: APIRouter) -> None:
    """Registra los endpoints HTTP del flujo de autenticación por correo."""
    _registrar_rutas_registro(router)
    _registrar_rutas_recuperacion(router)
    _registrar_ruta_login(router)


def _registrar_rutas_registro(router: APIRouter) -> None:
    router.add_api_route("/auth/register", registrar_con_correo, methods=["POST"], status_code=202)
    router.add_api_route("/auth/register/confirmar", confirmar_registro_http, methods=["POST"], status_code=201)
    router.add_api_route("/auth/register/reenviar", reenviar_codigo_registro, methods=["POST"])


def _registrar_rutas_recuperacion(router: APIRouter) -> None:
    router.add_api_route("/auth/password/recovery", solicitar_recuperacion_contrasena, methods=["POST"], status_code=202)
    router.add_api_route("/auth/password/reset", restablecer_contrasena_http, methods=["POST"])


def _registrar_ruta_login(router: APIRouter) -> None:
    router.add_api_route("/auth/login", login_con_correo, methods=["POST"])


def registrar_con_correo(
    body: RegistroBody, request: Request, tareas: BackgroundTasks,
) -> dict:
    """Evita revelar si el correo ya pertenece a una cuenta."""
    exigir_limite_autenticacion(
        "registro", body.email, 5, 3600,
        ip_cliente=obtener_ip_cliente(request), max_intentos_ip=120,
    )
    email_normalizado = normalizar_email(body.email)
    try:
        email, codigo = gestor_autenticacion_correo.preparar_registro(
            email_normalizado, body.password, body.fecha_nacimiento,
        )
    except ErrorIdentidad as error:
        if error.codigo_http != 409:
            raise
        return _respuesta_registro_generica(email_normalizado)

    # SMTP se ejecuta después de responder, sin filtrar por latencia si la cuenta existe.
    tareas.add_task(correo.enviar_codigo_verificacion, email, codigo)
    return _respuesta_registro_generica(email_normalizado)


def _respuesta_registro_generica(email: str) -> dict:
    """Mantiene el mismo contrato para correos nuevos y ya registrados."""
    return {
        "ok": True,
        "email": email,
        "mensaje": "Si el correo puede registrarse, recibirás un código de verificación.",
        "expira_en_segundos": 600,
    }


def confirmar_registro_http(
    body: ConfirmarRegistroBody, tareas: BackgroundTasks, request: Request,
) -> dict:
    """Confirma el código, crea la cuenta y programa el correo de bienvenida."""
    exigir_limite_autenticacion(
        "registro_confirmar", body.email, 10, 900,
        ip_cliente=obtener_ip_cliente(request), max_intentos_ip=180,
    )
    usuario = gestor_autenticacion_correo.confirmar_registro(body.email, body.codigo)
    tareas.add_task(correo.enviar_bienvenida, usuario["email"], usuario["nombre"])
    return respuesta_sesion(usuario)


def reenviar_codigo_registro(body: ReenviarCodigoBody, request: Request) -> dict:
    """Solicita y envía un código nuevo para el alta pendiente."""
    exigir_limite_autenticacion(
        "registro_reenviar", body.email, 3, 900,
        ip_cliente=obtener_ip_cliente(request), max_intentos_ip=60,
    )
    email, codigo = gestor_autenticacion_correo.preparar_reenvio(body.email)
    if not correo.enviar_codigo_verificacion(email, codigo):
        raise HTTPException(status_code=503, detail="No pudimos reenviar el código. Intentá de nuevo más tarde.")
    return {"ok": True, "email": email, "expira_en_segundos": 600}


def solicitar_recuperacion_contrasena(
    body: SolicitarRecuperacionBody, tareas: BackgroundTasks, request: Request,
) -> dict:
    """Siempre devuelve el mismo mensaje para no revelar cuentas existentes."""
    exigir_limite_autenticacion(
        "recuperacion", body.email, 3, 3600,
        ip_cliente=obtener_ip_cliente(request), max_intentos_ip=60,
    )
    solicitud = gestor_autenticacion_correo.preparar_recuperacion(body.email)
    if solicitud:
        tareas.add_task(correo.enviar_recuperacion_contrasena, *solicitud)
    return {
        "ok": True,
        "mensaje": "Si ese correo existe, te enviaremos un enlace para restablecer la contraseña.",
    }


def restablecer_contrasena_http(body: RestablecerContrasenaBody, request: Request) -> dict:
    """Consume el token de recuperación y confirma el cambio de clave."""
    exigir_limite_autenticacion(
        "restablecimiento", body.token, 5, 900,
        ip_cliente=obtener_ip_cliente(request), max_intentos_ip=120,
    )
    gestor_autenticacion_correo.restablecer_contrasena(body.token, body.password)
    return {"ok": True, "mensaje": "La contraseña se cambió correctamente."}


def login_con_correo(body: LoginCorreoBody, request: Request) -> dict:
    """Autentica al usuario y devuelve la sesión de la aplicación."""
    exigir_limite_autenticacion(
        "login", body.email, 5, 900,
        ip_cliente=obtener_ip_cliente(request), max_intentos_ip=300,
    )
    usuario = gestor_autenticacion_correo.iniciar_sesion(
        body.email, body.password, body.fecha_nacimiento,
    )
    return respuesta_sesion(usuario)
