# Archivo: backend/compartido/postgres.py
"""Utilidades compartidas para conexiones PostgreSQL seguras."""

from __future__ import annotations

from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit


def _es_host_loopback(host: str | None) -> bool:
    """Reconoce únicamente localhost e IP explícitas de loopback."""
    if not host:
        return False
    if host.lower() == "localhost":
        return True
    try:
        from ipaddress import ip_address

        return ip_address(host).is_loopback
    except ValueError:
        return False


def normalizar_url_postgres_tls(
    url: object, *, permitir_tls_local_sin_cifrar: bool = False,
) -> str:
    """Normaliza una URL PostgreSQL y aplica la política TLS.

    Las conexiones remotas siempre requieren TLS; verify-ca/full se conservan.
    La excepción sin cifrar debe habilitarse explícitamente y solo se admite
    para localhost/loopback, destinada a bases descartables de pruebas locales.
    """
    partes = urlsplit(str(url or "").strip())
    esquema = (
        "postgresql"
        if partes.scheme.lower() == "postgres"
        else partes.scheme.lower()
    )
    if esquema != "postgresql":
        raise RuntimeError("La conexión de base de datos debe usar PostgreSQL.")

    parametros = parse_qsl(partes.query, keep_blank_values=True)
    modos = [
        valor.strip().lower()
        for clave, valor in parametros
        if clave.lower() == "sslmode"
    ]
    modos_validos = {
        "disable", "allow", "prefer", "require", "verify-ca", "verify-full",
    }
    if any(modo not in modos_validos for modo in modos):
        raise RuntimeError(
            "La URL PostgreSQL contiene un sslmode no reconocido."
        )

    try:
        host = partes.hostname
    except ValueError:
        host = None
    conservar_sin_tls_local = (
        permitir_tls_local_sin_cifrar
        and _es_host_loopback(host)
        and bool(modos)
        and all(modo == "disable" for modo in modos)
    )

    if conservar_sin_tls_local:
        modo_seguro = "disable"
    elif "verify-full" in modos:
        modo_seguro = "verify-full"
    elif "verify-ca" in modos:
        modo_seguro = "verify-ca"
    else:
        modo_seguro = "require"

    parametros = [
        (clave, valor)
        for clave, valor in parametros
        if clave.lower() != "sslmode"
    ]
    parametros.append(("sslmode", modo_seguro))
    return urlunsplit((
        esquema,
        partes.netloc,
        partes.path,
        urlencode(parametros),
        partes.fragment,
    ))
