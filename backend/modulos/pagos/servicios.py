# Archivo: backend/modulos/pagos/servicios.py
"""Reglas de métodos de pago y acceso al proveedor Mercado Pago."""
from __future__ import annotations

import json
import logging
import os
import urllib.error
import urllib.request
from compartido.dinero import a_centavos, desde_centavos
from modulos.pagos.errores import ErrorServicioPago
from modulos.identidad.api import conductor_habilitado, obtener_roles

log = logging.getLogger("ruta")
SENA_PAQUETE_SEGURIDAD_CENTAVOS = max(
    10_000, a_centavos(os.getenv("SENA_PAQUETE_SEGURIDAD", "1000")),
)
SENA_PAQUETE_SEGURIDAD = desde_centavos(SENA_PAQUETE_SEGURIDAD_CENTAVOS)

def exigir_finalidad_metodo(usuario: dict, finalidad: str) -> None:
    usuario_id = usuario["google_id"]
    roles = obtener_roles(usuario_id)
    if finalidad == "cobro" and ("conductor" not in roles or not conductor_habilitado(usuario_id)):
        raise ErrorServicioPago(403, "Necesitás tener una licencia vigente y el rol conductor para configurar cobros.")
    if finalidad == "pago" and "pasajero" not in roles:
        raise ErrorServicioPago(403, "Necesitás el rol pasajero para configurar pagos.")



def mercadopago_request(
    metodo: str, ruta: str, payload: dict | None = None, *,
    headers_adicionales: dict[str, str] | None = None,
) -> dict:
    """Realiza una petición al API oficial sin exponer credenciales.

    Solo permite encabezados adicionales expresamente necesarios para
    idempotencia; no admite reemplazar Authorization ni Content-Type.
    """
    token = _exigir_token_mercadopago()
    solicitud = _crear_solicitud_mercadopago(
        metodo, ruta, payload, token, headers_adicionales,
    )
    return _enviar_solicitud_mercadopago(solicitud)


def _exigir_token_mercadopago() -> str:
    token = os.getenv("MERCADOPAGO_ACCESS_TOKEN")
    if not token:
        raise ErrorServicioPago(
            503, "Los cobros con Mercado Pago todavía no están configurados en el servidor."
        )
    return token


def _crear_solicitud_mercadopago(
    metodo: str, ruta: str, payload: dict | None, token: str,
    headers_adicionales: dict[str, str] | None = None,
) -> urllib.request.Request:
    datos = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {
        "Authorization": "Bearer " + token,
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    for nombre, valor in (headers_adicionales or {}).items():
        if nombre.lower() != "x-idempotency-key":
            raise ValueError("Encabezado adicional no permitido para Mercado Pago.")
        clave = str(valor or "").strip()
        if not clave or len(clave) > 128:
            raise ValueError("La clave de idempotencia de Mercado Pago no es válida.")
        headers["X-Idempotency-Key"] = clave
    return urllib.request.Request(
        "https://api.mercadopago.com" + ruta,
        data=datos,
        headers=headers,
        method=metodo,
    )


def _enviar_solicitud_mercadopago(solicitud: urllib.request.Request) -> dict:
    try:
        with urllib.request.urlopen(solicitud, timeout=25) as respuesta:
            contenido = respuesta.read().decode("utf-8")
        return json.loads(contenido) if contenido else {}
    except urllib.error.HTTPError as error:
        _traducir_error_mercadopago(error)
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as error:
        _traducir_error_conexion_mercadopago(error)


def _traducir_error_mercadopago(error: urllib.error.HTTPError) -> None:
    """Clasifica errores sin copiar respuestas del proveedor a los logs.

    Los errores de validación/recurso requieren conciliación; problemas de
    credenciales, rate limit y 5xx son transitorios desde el punto de vista
    de la operación y pueden reintentarse después de corregir la causa.
    """
    codigo_proveedor = int(error.code)
    # Cierra el stream sin leer ni registrar el cuerpo, que puede contener
    # metadatos del pago u otra información devuelta por el proveedor.
    try:
        error.close()
    except Exception:
        pass
    log.warning(
        "Mercado Pago respondió HTTP %s al procesar una operación de pagos.",
        codigo_proveedor,
    )
    if 400 <= codigo_proveedor < 500 and codigo_proveedor not in (401, 403, 408, 429):
        raise ErrorServicioPago(
            409,
            "Mercado Pago rechazó la operación por sus datos o estado actual. "
            "El movimiento quedó pendiente de revisión y no se marcará como completado.",
        )
    if codigo_proveedor in (401, 403):
        raise ErrorServicioPago(
            503,
            "Mercado Pago no autorizó la operación. Revisá las credenciales y permisos del proveedor.",
        )
    if codigo_proveedor == 429 or codigo_proveedor == 408 or codigo_proveedor >= 500:
        raise ErrorServicioPago(
            503,
            "Mercado Pago está temporalmente limitado o no disponible. "
            "La operación conserva su clave para un reintento seguro.",
        )
    raise ErrorServicioPago(
        502,
        "Mercado Pago no pudo procesar la solicitud. Consultá el estado antes de volver a intentarlo.",
    )


def _traducir_error_conexion_mercadopago(error: Exception) -> None:
    log.error("No se pudo completar la solicitud de Mercado Pago: %s", error)
    raise ErrorServicioPago(503, "No se pudo contactar a Mercado Pago. Intentá de nuevo.")
