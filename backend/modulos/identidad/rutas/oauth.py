# Archivo: backend/modulos/identidad/rutas/oauth.py
"""Endpoints de inicio de sesión mediante Google y Apple."""
from __future__ import annotations
from modulos.identidad.persistencia.identidades_externas import resolver_usuario_id
from fastapi import APIRouter, BackgroundTasks, HTTPException, Request
from google.auth.exceptions import GoogleAuthError, TransportError
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
import jwt

import correo
from modulos.identidad.configuracion import (
    APPLE_CLIENT_IDS,
    GOOGLE_AUDIENCIAS,
    _apple_jwks,
    log,
)
from modulos.identidad.modelos import LoginAppleBody, LoginGoogleBody
from modulos.identidad.casos_uso.sesiones import respuesta_sesion
from modulos.identidad.limites import exigir_limite_autenticacion, exigir_limite_ip, obtener_ip_cliente
from modulos.identidad.casos_uso.oauth import GestorOAuth

gestor_oauth = GestorOAuth()


def registrar_rutas_oauth(router: APIRouter) -> None:
    """Registra las rutas de autenticación mediante proveedores externos."""
    router.add_api_route("/auth/google", login_con_google, methods=["POST"])
    router.add_api_route("/auth/apple", login_con_apple, methods=["POST"])


def login_con_google(body: LoginGoogleBody, tareas: BackgroundTasks, request: Request) -> dict:
    """Verifica el token de Google y devuelve la sesión de Ruta Compartida."""
    if not GOOGLE_AUDIENCIAS:
        raise HTTPException(
            status_code=503,
            detail="El inicio de sesión con Google no está configurado en este entorno.",
        )
    ip_cliente = obtener_ip_cliente(request)
    exigir_limite_ip("oauth_google", ip_cliente, 300, 900)
    datos = _verificar_token_google(body.id_token)
    _exigir_audiencia_google(datos)
    email = _exigir_correo_google_verificado(datos)
    exigir_limite_autenticacion("oauth_google", datos["sub"], 10, 900)
    nombre = datos.get("name") or email.split("@")[0]
    usuario_id = resolver_usuario_id("google", datos["sub"])
    usuario, es_nuevo = gestor_oauth.sincronizar_google(
        usuario_id,
        email,
        nombre,
        datos.get("picture"),
        body.fecha_nacimiento,
    )
    _enviar_bienvenida_si_corresponde(tareas, usuario, es_nuevo)
    return respuesta_sesion(usuario)


def _verificar_token_google(token: str) -> dict:
    try:
        return google_id_token.verify_oauth2_token(
            token, google_requests.Request(), None, clock_skew_in_seconds=10
        )
    except TransportError as error:
        log.error("Google: sin conexión con Google para verificar el token: %s", error)
        raise HTTPException(status_code=503, detail="El servidor no pudo contactar a Google. Probá de nuevo.")
    except (ValueError, GoogleAuthError) as error:
        log.warning("Google: id_token rechazado: %s", error)
        raise HTTPException(status_code=401, detail="Token de Google inválido")
    except Exception as error:
        log.error("Google: no se pudo verificar el token: %s", error)
        raise HTTPException(status_code=503, detail="No se pudo verificar con Google. Probá de nuevo.")


def _exigir_audiencia_google(datos: dict) -> None:
    if datos.get("aud") in GOOGLE_AUDIENCIAS:
        return
    log.warning("Google: audiencia %s no permitida. Agregala a GOOGLE_CLIENT_IDS en el .env.", datos.get("aud"))
    raise HTTPException(status_code=401, detail="Token de Google inválido")


def _exigir_correo_google_verificado(datos: dict) -> str:
    """Acepta únicamente un correo declarado y verificado por Google."""
    email = datos.get("email")
    verificado = str(datos.get("email_verified") or "").strip().lower()
    if not isinstance(email, str) or not email.strip() or verificado not in {"true", "1"}:
        raise HTTPException(
            status_code=401,
            detail="Google debe proporcionar un correo electrónico verificado para iniciar sesión.",
        )
    return email.strip()


def login_con_apple(body: LoginAppleBody, tareas: BackgroundTasks, request: Request) -> dict:
    """Verifica el token de Apple y devuelve la sesión de Ruta Compartida."""
    ip_cliente = obtener_ip_cliente(request)
    exigir_limite_ip("oauth_apple", ip_cliente, 300, 900)
    datos = _verificar_token_apple(body.identity_token)
    exigir_limite_autenticacion("oauth_apple", datos["sub"], 10, 900)
    usuario_id = resolver_usuario_id("apple", datos["sub"])
    usuario, es_nuevo = gestor_oauth.sincronizar_apple(
        usuario_id,
        datos.get("email"),
        datos.get("email_verified"),
        body.fecha_nacimiento,
    )
    _enviar_bienvenida_si_corresponde(tareas, usuario, es_nuevo)
    return respuesta_sesion(usuario)


def _verificar_token_apple(token: str) -> dict:
    try:
        clave = _apple_jwks.get_signing_key_from_jwt(token)
        return jwt.decode(
            token,
            clave.key,
            algorithms=["RS256"],
            audience=APPLE_CLIENT_IDS,
            issuer="https://appleid.apple.com",
        )
    except (jwt.InvalidTokenError, jwt.PyJWKClientError) as error:
        try:
            datos_sin_verificar = jwt.decode(
                token,
                options={
                    "verify_signature": False,
                    "verify_aud": False,
                    "verify_iss": False,
                    "verify_exp": False,
                    "verify_nbf": False,
                    "verify_iat": False,
                },
            )
            audiencia_recibida = datos_sin_verificar.get("aud")
        except Exception:
            audiencia_recibida = "no disponible"

        log.warning(
            "Apple: token rechazado (audiencia recibida=%s; "
            "audiencias configuradas=%s): %s",
            str(audiencia_recibida)[:200],
            APPLE_CLIENT_IDS,
            error,
        )
        raise HTTPException(
            status_code=401,
            detail="Token de Apple inválido",
        )
    except Exception as error:
        log.error("Apple: no se pudo verificar el token: %s", error)
        raise HTTPException(
            status_code=503,
            detail="No se pudo verificar con Apple. Probá de nuevo.",
        )


def _enviar_bienvenida_si_corresponde(
    tareas: BackgroundTasks, usuario: dict, es_nuevo: bool
) -> None:
    if es_nuevo:
        tareas.add_task(correo.enviar_bienvenida, usuario["email"], usuario["nombre"])
