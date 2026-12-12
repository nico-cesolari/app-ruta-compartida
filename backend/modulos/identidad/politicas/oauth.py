# Archivo: backend/modulos/identidad/politicas/oauth.py
"""Políticas puras para sincronizar perfiles de proveedores OAuth."""
from __future__ import annotations

import re


_REGEX_EMAIL = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def correo_apple_valido(email: str) -> bool:
    """Acepta correos reales y descarta identificadores locales de proveedores."""
    return bool(
        _REGEX_EMAIL.match(email)
        and not email.endswith(("@apple.local", "@google.local"))
    )


def usuario_google(
    usuario_id: str, email: str, nombre: str, foto: str | None,
    existente: dict | None, fecha_nacimiento: str | None = None,
) -> dict:
    """Fusiona claims Google sin sobrescribir nombre ni foto elegidos por la persona."""
    return {
        "google_id": usuario_id,
        "email": email,
        "nombre": existente["nombre"] if existente else nombre,
        "foto": existente["foto"] if existente and existente["foto"] else foto,
        "fecha_nacimiento": (
            existente.get("fecha_nacimiento") if existente and existente.get("fecha_nacimiento")
            else fecha_nacimiento
        ),
    }


def usuario_apple(
    usuario_id: str, email: str, existente: dict | None,
    fecha_nacimiento: str | None = None,
) -> dict:
    """Construye el perfil Apple y conserva los datos locales ya personalizados."""
    return {
        "google_id": usuario_id,
        "email": email,
        "nombre": existente["nombre"] if existente else email.split("@")[0],
        "foto": existente["foto"] if existente else None,
        "fecha_nacimiento": (
            existente.get("fecha_nacimiento") if existente and existente.get("fecha_nacimiento")
            else fecha_nacimiento
        ),
    }
