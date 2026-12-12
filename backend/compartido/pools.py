# Archivo: backend/compartido/pools.py
"""Políticas compartidas para limitar pools por proceso y por instancia."""

from __future__ import annotations


def maximo_pool_por_proceso(
    maximo_configurado: object,
    maximo_total: object,
    cantidad_workers: object,
    nombre_pool: str,
) -> int:
    """Distribuye un presupuesto total entre workers sin excederlo."""
    try:
        configurado = int(maximo_configurado)
        total = int(maximo_total)
        workers = int(cantidad_workers)
    except (TypeError, ValueError) as error:
        raise RuntimeError(
            f"La configuración de conexiones de {nombre_pool} debe ser entera."
        ) from error

    if configurado < 1 or total < 1 or workers < 1:
        raise RuntimeError(
            f"Los límites de conexiones de {nombre_pool} deben ser positivos."
        )
    if total < workers:
        raise RuntimeError(
            f"El presupuesto total de {nombre_pool} debe permitir al menos "
            "una conexión por worker."
        )
    return min(configurado, total // workers)
