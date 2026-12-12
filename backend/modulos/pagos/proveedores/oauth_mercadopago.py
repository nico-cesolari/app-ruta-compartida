# Archivo: backend/modulos/pagos/proveedores/oauth_mercadopago.py
"""Cliente OAuth server-side de Mercado Pago."""
from __future__ import annotations

import json
import urllib.error
import urllib.request
from typing import Any

from modulos.pagos.proveedores.mercadopago_qr import MercadoPagoQrError


def solicitar_token_oauth(
    payload: dict[str, Any], transporte=None,
) -> dict[str, Any]:
    """Intercambia authorization_code o refresh_token sin exponer secretos."""
    datos = json.dumps(payload).encode("utf-8")
    solicitud = urllib.request.Request(
        "https://api.mercadopago.com/oauth/token",
        data=datos,
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        method="POST",
    )
    enviar = transporte or urllib.request.urlopen
    try:
        with enviar(solicitud, timeout=20) as respuesta:
            contenido = respuesta.read().decode("utf-8")
        resultado = json.loads(contenido) if contenido else {}
        if not isinstance(resultado, dict) or not resultado.get("access_token"):
            raise MercadoPagoQrError(
                502, "Mercado Pago no devolvió credenciales OAuth utilizables."
            )
        return resultado
    except urllib.error.HTTPError as error:
        codigo = int(error.code)
        try:
            error.close()
        except Exception:
            pass
        if codigo in (400, 401, 403):
            raise MercadoPagoQrError(
                409, "Mercado Pago rechazó la autorización. Volvé a conectar tu cuenta."
            ) from error
        raise MercadoPagoQrError(
            503, "No se pudo completar la autorización con Mercado Pago."
        ) from error
    except (urllib.error.URLError, TimeoutError, OSError, json.JSONDecodeError) as error:
        raise MercadoPagoQrError(
            503, "No se pudo contactar a Mercado Pago para autorizar la cuenta."
        ) from error


__all__ = ["solicitar_token_oauth"]
