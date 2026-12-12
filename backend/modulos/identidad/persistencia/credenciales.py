# Archivo: backend/modulos/identidad/persistencia/credenciales.py
"""Persistencia de credenciales y tokens de recuperación."""
from __future__ import annotations

import sqlite3

from compartido.persistencia import bloquear_recurso, conexion
from modulos.identidad.cifrado_correo import indice_correo, preparar_correo

def insertar_credencial(
    con: sqlite3.Connection, email: str, usuario_id: str, salt: bytes, hash_: bytes,
) -> None:
    """Inserta una credencial cifrando el correo y guardando su índice HMAC."""
    correo_cifrado, correo_hash = preparar_correo(email)
    con.execute(
        """INSERT INTO credenciales (email, email_hash, salt, hash, usuario_id)
           VALUES (?, ?, ?, ?, ?)""",
        (correo_cifrado, correo_hash, salt, hash_, usuario_id),
    )


def guardar_token_recuperacion(
    email: str, token_hash: str, expira: int, creado: int
) -> bool:
    correo_cifrado, correo_hash = preparar_correo(email)
    with conexion() as con:
        bloquear_recurso(con, f"recuperacion-email:{correo_hash}")
        if not _puede_reenviar(con, correo_hash, creado):
            return False
        _guardar_token(con, correo_cifrado, correo_hash, token_hash, expira, creado)
    return True


def _puede_reenviar(con, correo_hash: str, creado: int) -> bool:
    fila = con.execute(
        "SELECT creado FROM tokens_recuperacion_contrasena WHERE email_hash = ?",
        (correo_hash,),
    ).fetchone()
    return not fila or creado - int(fila["creado"]) >= 60


def _guardar_token(
    con, email_cifrado: str, correo_hash: str, token_hash: str, expira: int, creado: int
) -> None:
    con.execute(
        """INSERT INTO tokens_recuperacion_contrasena
           (email, email_hash, token_hash, expira, creado)
           VALUES (?, ?, ?, ?, ?) ON CONFLICT(email_hash) DO UPDATE SET
             email = excluded.email, token_hash = excluded.token_hash,
             expira = excluded.expira, creado = excluded.creado""",
        (email_cifrado, correo_hash, token_hash, expira, creado),
    )


def restablecer_contrasena_con_token(
    token_hash: str, salt: bytes, hash_: bytes, ahora: int
) -> bool:
    with conexion() as con:
        correo_hash = _obtener_correo_token_bloqueado(con, token_hash, ahora)
        if not correo_hash:
            return False
        actualizado = _actualizar_credencial(con, correo_hash, salt, hash_)
        if actualizado:
            _revocar_sesiones_y_consumir_token(con, correo_hash, ahora)
    return actualizado


def _obtener_correo_token_bloqueado(con, token_hash: str, ahora: int) -> str | None:
    token = _buscar_token(con, token_hash, ahora)
    if not token:
        return None
    correo_hash = str(token["email_hash"])
    bloquear_recurso(con, f"recuperacion-email:{correo_hash}")
    return correo_hash if _buscar_token(con, token_hash, ahora) else None


def _buscar_token(con, token_hash: str, ahora: int):
    return con.execute(
        """SELECT email_hash FROM tokens_recuperacion_contrasena
           WHERE token_hash = ? AND expira > ?""",
        (token_hash, ahora),
    ).fetchone()


def _revocar_sesiones_y_consumir_token(con, correo_hash: str, ahora: int) -> None:
    usuario = con.execute(
        "SELECT usuario_id FROM credenciales WHERE email_hash = ?",
        (correo_hash,),
    ).fetchone()
    if usuario:
        _revocar_sesiones_usuario(con, usuario["usuario_id"], ahora)
    con.execute(
        "DELETE FROM tokens_recuperacion_contrasena WHERE email_hash = ?",
        (correo_hash,),
    )


def _revocar_sesiones_usuario(con, usuario_id: str, ahora: int) -> None:
    con.execute(
        """UPDATE usuarios SET token_version = token_version + 1
           WHERE google_id = ?""",
        (usuario_id,),
    )
    con.execute(
        """UPDATE sesiones_refresh SET revocado_en = ?
           WHERE usuario_id = ? AND revocado_en IS NULL""",
        (ahora, usuario_id),
    )


def _actualizar_credencial(con, correo_hash: str, salt: bytes, hash_: bytes) -> bool:
    cursor = con.execute(
        "UPDATE credenciales SET salt = ?, hash = ? WHERE email_hash = ?",
        (salt, hash_, correo_hash),
    )
    return cursor.rowcount == 1


def obtener_credencial(email: str) -> sqlite3.Row | None:
    with conexion() as con:
        return con.execute(
            "SELECT * FROM credenciales WHERE email_hash = ?",
            (indice_correo(email),),
        ).fetchone()


def migrar_hash_credencial(
    email: str, salt_anterior: bytes, hash_anterior: bytes,
    salt_nuevo: bytes, hash_nuevo: bytes,
) -> bool:
    """Actualiza PBKDF2 a Argon2id sin pisar cambios de clave concurrentes."""
    with conexion() as con:
        cursor = con.execute(
            """UPDATE credenciales SET salt = ?, hash = ?
               WHERE email_hash = ? AND salt = ? AND hash = ?""",
            (salt_nuevo, hash_nuevo, indice_correo(email), salt_anterior, hash_anterior),
        )
    return cursor.rowcount == 1
