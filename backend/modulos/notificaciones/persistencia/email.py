# Archivo: backend/modulos/notificaciones/persistencia/email.py
"""Tokens y preferencias de baja para correos opcionales."""
from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timezone

from compartido.persistencia import conexion
from compartido.cifrado_correo import indice_correo


def crear_token_baja_email(email: str) -> str | None:
    """Genera una URL de baja sin persistir el correo ni el token en claro.

    Una preferencia ya desactivada nunca se reactiva al reenviar un correo.
    """
    email_hash = indice_correo(email)
    if not email_hash:
        return None
    token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    actualizado = datetime.now(timezone.utc).isoformat()
    with conexion() as con:
        fila = con.execute(
            "SELECT habilitada FROM preferencias_email WHERE email_hash = ?",
            (email_hash,),
        ).fetchone()
        if fila is not None and not bool(fila["habilitada"]):
            return None
        con.execute(
            """INSERT INTO preferencias_email
               (email_hash, token_hash, habilitada, actualizado_en)
               VALUES (?, ?, 1, ?)
               ON CONFLICT(email_hash) DO UPDATE SET
                 token_hash = excluded.token_hash,
                 actualizado_en = excluded.actualizado_en
               WHERE preferencias_email.habilitada = 1""",
            (email_hash, token_hash, actualizado),
        )
        guardado = con.execute(
            "SELECT 1 FROM preferencias_email WHERE email_hash = ? AND token_hash = ? AND habilitada = 1",
            (email_hash, token_hash),
        ).fetchone()
    return token if guardado else None


def dar_de_baja_email(token: str) -> bool:
    """Desactiva los correos opcionales solo si el token sigue vigente."""
    if not token or len(token) > 256:
        return False
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    actualizado = datetime.now(timezone.utc).isoformat()
    with conexion() as con:
        cursor = con.execute(
            """UPDATE preferencias_email
               SET habilitada = 0, actualizado_en = ?
               WHERE token_hash = ? AND habilitada = 1""",
            (actualizado, token_hash),
        )
    return cursor.rowcount == 1


def email_habilitado(email: str) -> bool:
    """Devuelve el estado opcional sin revelar el correo ni su existencia."""
    email_hash = indice_correo(email)
    if not email_hash:
        return False
    with conexion() as con:
        fila = con.execute(
            "SELECT habilitada FROM preferencias_email WHERE email_hash = ?",
            (email_hash,),
        ).fetchone()
    return fila is None or bool(fila["habilitada"])
