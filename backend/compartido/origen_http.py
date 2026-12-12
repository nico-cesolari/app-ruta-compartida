# Archivo: backend/compartido/origen_http.py
"""Resolución común de IP de origen detrás de proxies explícitamente confiables."""

from __future__ import annotations

import ipaddress
from ipaddress import IPv4Address, IPv6Address, IPv4Network, IPv6Network

DireccionIP = IPv4Address | IPv6Address
RedIP = IPv4Network | IPv6Network


def cargar_redes_proxy(valor: str | None, *, estricto: bool) -> tuple[RedIP, ...]:
    """Interpreta la lista CIDR sin confiar en proxies implícitos.

    En modo estricto, cualquier entrada inválida invalida la configuración.
    En modo tolerante, se descarta solo la entrada inválida; nunca se amplía
    el conjunto de redes confiables.
    """
    redes: list[RedIP] = []
    for entrada in (valor or "").split(","):
        if not entrada.strip():
            continue
        try:
            redes.append(ipaddress.ip_network(entrada.strip(), strict=False))
        except ValueError as error:
            if estricto:
                raise ValueError(f"Red de proxy confiable inválida: {entrada}") from error
    return tuple(redes)


def es_proxy_confiable(direccion: DireccionIP, redes: tuple[RedIP, ...]) -> bool:
    """Comprueba pertenencia a una de las redes de proxy configuradas."""
    return any(
        direccion.version == red.version and direccion in red
        for red in redes
    )


def resolver_ip_origen(
    remoto: str | None,
    cadena_forwarded: str | None,
    redes: tuple[RedIP, ...],
) -> str | None:
    """Resuelve la IP real caminando la cadena XFF desde el proxy más cercano."""
    if not remoto:
        return None
    try:
        direccion_remota = ipaddress.ip_address(str(remoto))
    except ValueError:
        return None

    if not es_proxy_confiable(direccion_remota, redes):
        return direccion_remota.compressed

    cadena = str(cadena_forwarded or "")
    if not cadena.strip():
        return direccion_remota.compressed

    actual = direccion_remota
    for entrada in reversed(cadena.split(",")):
        if not es_proxy_confiable(actual, redes):
            break
        try:
            actual = ipaddress.ip_address(entrada.strip())
        except ValueError:
            return direccion_remota.compressed

    return (
        direccion_remota.compressed
        if es_proxy_confiable(actual, redes)
        else actual.compressed
    )
