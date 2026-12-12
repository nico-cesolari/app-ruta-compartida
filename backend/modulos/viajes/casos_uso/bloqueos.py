# Archivo: backend/modulos/viajes/casos_uso/bloqueos.py
"""Reglas de integración entre Viajes y los bloqueos de Social."""
from __future__ import annotations

from modulos.social.api import bloqueo_activo
from modulos.viajes.errores import ErrorReglaViaje


def exigir_sin_bloqueo(con, usuario_id: str, otro_usuario_id: str) -> None:
    """Impide compartir multimedia cuando existe un bloqueo en cualquier dirección."""
    if bloqueo_activo(con, usuario_id, otro_usuario_id):
        raise ErrorReglaViaje(
            "sin_permiso",
            "No podés enviar adjuntos porque existe un bloqueo entre las cuentas.",
        )
