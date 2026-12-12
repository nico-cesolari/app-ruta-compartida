# Archivo: backend/modulos/pagos/paginacion_paquetes.py
"""Codificación y validación de cursores opacos para listados de paquetes."""

from __future__ import annotations

import base64
import binascii
import json
from typing import Any

MAX_LONGITUD_CURSOR = 512
MAXIMO_ELEMENTOS_PAGINA = 100
LIMITE_PAGINA_PREDETERMINADO = 30
MAX_EPOCH_PAQUETE = 253402300799


class CursorPaquetesInvalido(ValueError):
    """El cursor no tiene una estructura o un contenido admitido."""


class LimitePaginaInvalido(ValueError):
    """El tamaño de página no es convertible a un entero."""


def limitar_pagina(limite: int | None) -> int:
    """Aplica límites de servidor aunque el caso de uso se invoque sin HTTP."""
    if limite is None:
        return LIMITE_PAGINA_PREDETERMINADO
    try:
        valor = int(limite)
    except (TypeError, ValueError, OverflowError) as error:
        raise LimitePaginaInvalido(
            "El límite de la página no es válido."
        ) from error
    return max(1, min(valor, MAXIMO_ELEMENTOS_PAGINA))


def decodificar_cursor(cursor: str | None) -> tuple[int, str] | None:
    """Valida un cursor de clave compuesta (creado, id)."""
    if cursor is None or cursor == "":
        return None
    if not isinstance(cursor, str) or len(cursor) > MAX_LONGITUD_CURSOR:
        raise CursorPaquetesInvalido("El cursor de paquetes no es válido.")
    try:
        relleno = cursor + "=" * (-len(cursor) % 4)
        contenido = base64.b64decode(
            relleno, altchars=b"-_", validate=True,
        )
        datos: Any = json.loads(contenido.decode("utf-8"))
        creado = datos["creado"]
        paquete_id = datos["id"]
        if type(creado) is not int or not 0 <= creado <= MAX_EPOCH_PAQUETE:
            raise ValueError("fecha inválida")
        if (
            not isinstance(paquete_id, str)
            or not paquete_id
            or len(paquete_id) > 128
        ):
            raise ValueError("identificador inválido")
        return creado, paquete_id
    except (
        binascii.Error, KeyError, TypeError, ValueError,
        UnicodeDecodeError, json.JSONDecodeError,
    ) as error:
        raise CursorPaquetesInvalido(
            "El cursor de paquetes no es válido."
        ) from error


def codificar_cursor(fila) -> str:
    """Genera el siguiente cursor a partir del último registro de una página."""
    datos = {
        "creado": int(fila["creado"]),
        "id": str(fila["id"]),
    }
    contenido = json.dumps(
        datos, separators=(",", ":"), ensure_ascii=False,
    ).encode("utf-8")
    return base64.urlsafe_b64encode(contenido).decode("ascii").rstrip("=")
