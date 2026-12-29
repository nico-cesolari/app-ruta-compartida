# Archivo: backend/modulos/pagos/politicas_enlaces.py
"""Políticas puras para validar destinos externos de cobro."""

from __future__ import annotations

from urllib.parse import urlparse


_DOMINIOS_MERCADO_PAGO = frozenset({
    "link.mercadopago.com.ar",
    "www.mercadopago.com.ar",
    "mpago.la",
})


def es_enlace_mercado_pago_seguro(referencia: object) -> bool:
    """Acepta únicamente enlaces HTTPS de los dominios oficiales permitidos."""
    if not isinstance(referencia, str) or not referencia.strip():
        return False

    try:
        url = urlparse(referencia.strip())
        # RN-067: El enlace de Mercado Pago solo puede usar HTTPS y dominios oficiales.
        return (
            url.scheme == "https"
            and url.netloc.lower() in _DOMINIOS_MERCADO_PAGO
            and bool(url.path)
            and not url.username
            and not url.password
        )
    except ValueError:
        # urlparse puede rechazar autoridades malformadas, por ejemplo IPv6 inválido.
        return False
