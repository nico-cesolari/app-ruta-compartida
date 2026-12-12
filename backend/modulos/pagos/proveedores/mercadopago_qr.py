# Archivo: backend/modulos/pagos/proveedores/mercadopago_qr.py
"""Adaptador Mercado Pago Orders API para QR dinámico por operación.

El proveedor recibe un token OAuth del vendedor. Las notificaciones solo
identifican una orden para consultar: nunca confirman por sí mismas un pago.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Any


class MercadoPagoQrError(Exception):
    """Error controlado al crear o consultar una orden QR."""

    def __init__(self, codigo: int, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje


_PATRON_REFERENCIA = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
_PATRON_IDEMPOTENCIA = re.compile(r"^[A-Za-z0-9._:-]{1,128}$")


def _decimal_positivo(importe: Any, decimales: int) -> Decimal:
    """Normaliza dinero sin aceptar NaN, infinito, cero ni negativos."""
    try:
        valor = Decimal(str(importe))
    except (InvalidOperation, TypeError, ValueError) as error:
        raise ValueError("El importe del cobro no es válido.") from error
    if not valor.is_finite() or valor <= 0:
        raise ValueError("El importe del cobro debe ser mayor que cero.")
    if not isinstance(decimales, int) or decimales < 0 or decimales > 4:
        raise ValueError("La precisión de la moneda no es válida.")
    unidad = Decimal("1").scaleb(-decimales)
    normalizado = valor.quantize(unidad, rounding=ROUND_HALF_UP)
    if normalizado != valor:
        raise ValueError("El importe tiene más decimales que los permitidos por la moneda.")
    return normalizado


def _importe_texto(importe: Decimal, decimales: int) -> str:
    return f"{importe:.{decimales}f}"


def construir_payload_orden_qr(
    *,
    referencia_externa: str,
    importe: Any,
    descripcion: str,
    decimales: int = 2,
) -> dict[str, Any]:
    """Construye una orden QR dinámica de una sola transacción y un solo asiento."""
    referencia = str(referencia_externa or "").strip()
    if not _PATRON_REFERENCIA.fullmatch(referencia):
        raise ValueError("La referencia externa debe contener solo letras, números, guion o guion bajo.")
    valor = _decimal_positivo(importe, decimales)
    monto = _importe_texto(valor, decimales)
    concepto = " ".join(str(descripcion or "").split()).strip()[:150]
    if not concepto:
        concepto = "Pago de viaje compartido"

    return {
        "type": "qr",
        "total_amount": monto,
        "description": concepto,
        "external_reference": referencia,
        "expiration_time": "PT15M",
        "config": {"qr": {"mode": "dynamic"}},
        "transactions": {"payments": [{"amount": monto}]},
        "items": [
            {
                "title": "Asiento de viaje compartido",
                "unit_price": monto,
                "quantity": 1,
                "unit_measure": "unit",
                "external_code": referencia,
            }
        ],
    }


def validar_orden_creada(
    respuesta: Any, referencia_esperada: str,
) -> dict[str, str]:
    """Exige una orden creada con QR EMVCo y referencia idéntica."""
    if not isinstance(respuesta, dict):
        raise ValueError("Mercado Pago devolvió una respuesta de orden inválida.")
    identificador = str(respuesta.get("id") or "").strip()
    referencia = str(respuesta.get("external_reference") or "").strip()
    tipo = str(respuesta.get("type") or "").strip().lower()
    estado = str(respuesta.get("status") or "").strip().lower()
    tipo_respuesta = respuesta.get("type_response")
    qr_data = (
        str(tipo_respuesta.get("qr_data") or "").strip()
        if isinstance(tipo_respuesta, dict) else ""
    )
    if (
        not identificador
        or referencia != str(referencia_esperada)
        or tipo != "qr"
        or estado != "created"
        or not qr_data
    ):
        raise ValueError(
            "Mercado Pago no devolvió una orden QR válida para esta solicitud."
        )
    return {
        "id": identificador,
        "external_reference": referencia,
        "qr_data": qr_data,
        "status": estado,
    }


def validar_orden_pagada(
    orden: Any,
    *,
    referencia_externa: str,
    importe_esperado: Any,
    moneda_esperada: str,
    vendedor_esperado: str,
    decimales: int = 2,
) -> bool:
    """Comprueba todos los datos sensibles antes de registrar un cobro."""
    if not isinstance(orden, dict):
        return False
    try:
        importe = _decimal_positivo(importe_esperado, decimales)
        importe_proveedor = _decimal_positivo(orden.get("total_amount"), decimales)
        total_acreditado = _decimal_positivo(
            orden.get("total_paid_amount", orden.get("total_amount")),
            decimales,
        )
    except (ValueError, TypeError):
        return False

    return bool(
        str(orden.get("id") or "").strip()
        and str(orden.get("type") or "").lower() == "qr"
        and str(orden.get("status") or "").lower() == "processed"
        and str(orden.get("status_detail") or "").lower() == "accredited"
        and str(orden.get("external_reference") or "") == str(referencia_externa)
        and str(orden.get("user_id") or "") == str(vendedor_esperado)
        and str(orden.get("currency") or orden.get("currency_id") or "").upper() == str(moneda_esperada).upper()
        and importe_proveedor == importe
        and total_acreditado == importe
    )


def verificar_firma_webhook(
    firma: str | None,
    request_id: str | None,
    data_id: str | None,
    secreto: str | None,
    *,
    ahora_ms: int | None = None,
    tolerancia_ms: int = 300_000,
) -> bool:
    """Valida HMAC-SHA256 y rechaza firmas fuera de una ventana de cinco minutos.

    Mercado Pago expresa ts en milisegundos. La ventana acota la reutilización
    de firmas antiguas; la conciliación del recurso sigue siendo idempotente.
    """
    secreto_limpio = str(secreto or "").strip()
    firma_limpia = str(firma or "").strip()
    request_limpio = str(request_id or "").strip()
    identificador = str(data_id or "").strip().lower()
    if not secreto_limpio or not firma_limpia or not request_limpio or not identificador:
        return False
    partes = {}
    for fragmento in firma_limpia.split(","):
        clave, separador, valor = fragmento.strip().partition("=")
        if separador and clave.strip() and valor.strip():
            partes[clave.strip()] = valor.strip()
    timestamp = partes.get("ts")
    recibida = partes.get("v1")
    if not timestamp or not timestamp.isdigit() or not recibida:
        return False
    if not isinstance(tolerancia_ms, int) or tolerancia_ms < 0:
        return False
    instante_actual = int(time.time() * 1000) if ahora_ms is None else ahora_ms
    try:
        timestamp_ms = int(timestamp)
    except (TypeError, ValueError):
        return False
    if timestamp_ms <= 0 or abs(instante_actual - timestamp_ms) > tolerancia_ms:
        return False
    manifest = f"id:{identificador};request-id:{request_limpio};ts:{timestamp};"
    esperada = hmac.new(
        secreto_limpio.encode("utf-8"),
        manifest.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(esperada, recibida.lower())


def normalizar_estado_orden(estado: str | None) -> str:
    """Mapea exclusivamente estados documentados de Orders API."""
    return {
        "created": "pendiente",
        "processed": "pagado",
        "canceled": "cancelado",
        "refunded": "reintegrado",
        "expired": "vencido",
    }.get(str(estado or "").strip().lower(), "requiere_revision")


def extraer_id_orden_notificada(
    data_id: str | None, body: dict[str, Any] | None,
) -> str | None:
    """Obtiene el ID para conciliar consultando Orders API; no valida ni aprueba."""
    candidato = str(data_id or "").strip()
    if not candidato and isinstance(body, dict):
        datos = body.get("data")
        if isinstance(datos, dict):
            candidato = str(datos.get("id") or "").strip()
    return candidato or None


def _decodificar_respuesta(datos: bytes) -> dict[str, Any]:
    try:
        respuesta = json.loads(datos.decode("utf-8")) if datos else {}
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise MercadoPagoQrError(
            502, "Mercado Pago devolvió una respuesta ilegible."
        ) from error
    if not isinstance(respuesta, dict):
        raise MercadoPagoQrError(
            502, "Mercado Pago devolvió una respuesta inesperada."
        )
    return respuesta


def solicitar_orders_api(
    metodo: str,
    ruta: str,
    *,
    access_token: str,
    payload: dict[str, Any] | None = None,
    clave_idempotencia: str | None = None,
    transporte=None,
) -> dict[str, Any]:
    """Llama a Orders API usando el token privado OAuth del vendedor."""
    token = str(access_token or "").strip()
    if not token:
        raise MercadoPagoQrError(
            503, "El conductor todavía no conectó su cuenta de Mercado Pago."
        )
    if not ruta.startswith("/") or ruta.startswith("//"):
        raise ValueError("La ruta de Mercado Pago no es válida.")
    encabezados = {
        "Authorization": "Bearer " + token,
        "Accept": "application/json",
        "Content-Type": "application/json",
    }
    if clave_idempotencia is not None:
        clave = str(clave_idempotencia).strip()
        if not _PATRON_IDEMPOTENCIA.fullmatch(clave):
            raise ValueError("La clave de idempotencia no es válida.")
        encabezados["X-Idempotency-Key"] = clave

    datos = json.dumps(payload).encode("utf-8") if payload is not None else None
    solicitud = urllib.request.Request(
        "https://api.mercadopago.com" + ruta,
        data=datos,
        headers=encabezados,
        method=str(metodo).upper(),
    )
    enviar = transporte or urllib.request.urlopen
    try:
        with enviar(solicitud, timeout=20) as respuesta:
            return _decodificar_respuesta(respuesta.read())
    except urllib.error.HTTPError as error:
        codigo = int(error.code)
        try:
            error.close()
        except Exception:
            pass
        if codigo in (401, 403):
            raise MercadoPagoQrError(
                409,
                "La autorización de Mercado Pago venció o fue revocada. Volvé a conectar la cuenta.",
            ) from error
        if codigo == 404:
            raise MercadoPagoQrError(
                404, "Mercado Pago no encontró la orden solicitada."
            ) from error
        if codigo == 429 or codigo >= 500 or codigo == 408:
            raise MercadoPagoQrError(
                503,
                "Mercado Pago no está disponible temporalmente. No se confirmó ningún pago.",
            ) from error
        raise MercadoPagoQrError(
            409,
            "Mercado Pago rechazó los datos de la operación. No se confirmó ningún pago.",
        ) from error
    except (urllib.error.URLError, TimeoutError, OSError) as error:
        raise MercadoPagoQrError(
            503,
            "No se pudo contactar a Mercado Pago. La operación debe conciliarse antes de reintentar.",
        ) from error


def crear_orden_qr_dinamica(
    *,
    access_token: str,
    referencia_externa: str,
    importe: Any,
    descripcion: str,
    decimales: int = 2,
    clave_idempotencia: str | None = None,
    transporte=None,
) -> dict[str, str]:
    """Crea y valida una orden QR; las notificaciones se configuran en el panel MP."""
    clave = clave_idempotencia or str(uuid.uuid4())
    payload = construir_payload_orden_qr(
        referencia_externa=referencia_externa,
        importe=importe,
        descripcion=descripcion,
        decimales=decimales,
    )
    respuesta = solicitar_orders_api(
        "POST",
        "/v1/orders",
        access_token=access_token,
        payload=payload,
        clave_idempotencia=clave,
        transporte=transporte,
    )
    return validar_orden_creada(respuesta, referencia_externa)


def consultar_orden_qr(
    *, access_token: str, orden_id: str, transporte=None,
) -> dict[str, Any]:
    """Consulta el estado autoritativo de una orden en Mercado Pago."""
    identificador = str(orden_id or "").strip()
    if not identificador or len(identificador) > 128:
        raise ValueError("El identificador de orden no es válido.")
    return solicitar_orders_api(
        "GET",
        "/v1/orders/" + urllib.parse.quote(identificador, safe=""),
        access_token=access_token,
        transporte=transporte,
    )


__all__ = [
    "MercadoPagoQrError",
    "construir_payload_orden_qr",
    "validar_orden_creada",
    "validar_orden_pagada",
    "normalizar_estado_orden",
    "verificar_firma_webhook",
    "extraer_id_orden_notificada",
    "solicitar_orders_api",
    "crear_orden_qr_dinamica",
    "consultar_orden_qr",
]
