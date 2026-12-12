# Archivo: backend/modulos/notificaciones/paginacion.py
"""Cursor opaco y validación de paginación para la bandeja de notificaciones."""
from __future__ import annotations

import base64
import binascii
import json
import re
from datetime import datetime


class ErrorCursorNotificaciones(ValueError):
    """El cursor no corresponde a una posición válida de la bandeja."""


def crear_cursor_notificaciones(creado: str, identificador: str) -> str:
    """Codifica la última fila visible para continuar con orden estable."""
    contenido = json.dumps(
        {"v": 1, "creado": creado, "id": identificador},
        ensure_ascii=False,
        separators=(",", ":"),
    ).encode("utf-8")
    return base64.urlsafe_b64encode(contenido).decode("ascii").rstrip("=")


def leer_cursor_notificaciones(cursor: str | None) -> tuple[str, str] | None:
    """Valida un cursor antes de pasarlo al repositorio SQL parametrizado."""
    if cursor is None:
        return None
    if (
        not isinstance(cursor, str)
        or not cursor
        or len(cursor) > 512
        or re.fullmatch(r"[A-Za-z0-9_-]+", cursor) is None
    ):
        raise ErrorCursorNotificaciones("El cursor de notificaciones no es válido.")

    try:
        relleno = "=" * (-len(cursor) % 4)
        contenido = base64.b64decode(
            (cursor + relleno).encode("ascii"),
            altchars=b"-_",
            validate=True,
        )
        datos = json.loads(contenido.decode("utf-8"))
        if (
            not isinstance(datos, dict)
            or datos.get("v") != 1
            or isinstance(datos.get("v"), bool)
            or not isinstance(datos.get("creado"), str)
            or not isinstance(datos.get("id"), str)
            or not datos["creado"]
            or not 1 <= len(datos["id"]) <= 180
        ):
            raise ValueError("Estructura de cursor inválida.")
        datetime.fromisoformat(datos["creado"].replace("Z", "+00:00"))
    except (ValueError, TypeError, UnicodeDecodeError, binascii.Error) as error:
        raise ErrorCursorNotificaciones(
            "El cursor de notificaciones no es válido.",
        ) from error
    return datos["creado"], datos["id"]
