# Archivo: backend/modulos/soporte/persistencia/sesiones_admin.py
"""Persistencia de sesiones administrativas revocables."""

from __future__ import annotations

import sqlite3


def crear_sesion(
    con: sqlite3.Connection, jti: str, usuario: str, creado: int, expira: int,
) -> None:
    con.execute(
        """INSERT INTO sesiones_admin (jti, usuario, creado, expira, revocado)
           VALUES (?, ?, ?, ?, NULL)""",
        (jti, usuario, creado, expira),
    )


def esta_activa(
    con: sqlite3.Connection, jti: str, usuario: str, ahora: int,
) -> bool:
    fila = con.execute(
        """SELECT 1 FROM sesiones_admin
           WHERE jti = ? AND usuario = ? AND revocado IS NULL AND expira > ?""",
        (jti, usuario, ahora),
    ).fetchone()
    return fila is not None


def revocar_sesion(
    con: sqlite3.Connection, jti: str, usuario: str, ahora: int,
) -> bool:
    cursor = con.execute(
        """UPDATE sesiones_admin SET revocado = ?
           WHERE jti = ? AND usuario = ? AND revocado IS NULL""",
        (ahora, jti, usuario),
    )
    return cursor.rowcount == 1


def registrar_uso_totp(
    con: sqlite3.Connection, usuario: str, contador: int, actualizado: int,
) -> bool:
    """Consume un contador TOTP una sola vez, incluso ante logins concurrentes."""
    cursor = con.execute(
        """INSERT INTO usos_totp_admin (usuario, ultimo_contador, actualizado)
           VALUES (?, ?, ?)
           ON CONFLICT(usuario) DO UPDATE SET
             ultimo_contador = excluded.ultimo_contador,
             actualizado = excluded.actualizado
           WHERE usos_totp_admin.ultimo_contador < excluded.ultimo_contador""",
        (usuario, contador, actualizado),
    )
    return cursor.rowcount == 1
