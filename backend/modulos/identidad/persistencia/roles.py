# Archivo: backend/modulos/identidad/persistencia/roles.py
"""Persistencia de la asignación de roles de una cuenta."""
from __future__ import annotations

import sqlite3
from datetime import datetime, timezone


def asegurar_pasajero(con: sqlite3.Connection, usuario_id: str) -> None:
    """Garantiza el rol básico sin eliminar otros roles ya asignados."""
    con.execute(
        "INSERT OR IGNORE INTO roles_usuario (usuario_id, rol) VALUES (?, 'pasajero')",
        (usuario_id,),
    )


def reemplazar_roles(
    con: sqlite3.Connection, usuario_id: str, roles: list[str]
) -> None:
    """Reemplaza los roles conservando siempre Pasajero y la fecha de Conductor."""
    roles = sorted(set(roles) | {"pasajero"})

    conductor_anterior = con.execute(
        "SELECT habilitado_en FROM roles_usuario WHERE usuario_id = ? AND rol = 'conductor'",
        (usuario_id,),
    ).fetchone()

    # Conserva la fecha existente, incluso si una cuenta histórica tiene NULL.
    # Solo una primera habilitación nueva recibe una fecha UTC.
    if conductor_anterior is None:
        fecha_conductor = (
            datetime.now(timezone.utc).isoformat()
            if "conductor" in roles else None
        )
    else:
        fecha_conductor = conductor_anterior[0]

    con.execute(
        "DELETE FROM roles_usuario WHERE usuario_id = ?",
        (usuario_id,),
    )
    con.executemany(
        "INSERT INTO roles_usuario (usuario_id, rol, habilitado_en) VALUES (?, ?, ?)",
        [
            (usuario_id, rol, fecha_conductor if rol == "conductor" else None)
            for rol in roles
        ],
    )


def listar_roles(con: sqlite3.Connection, usuario_id: str) -> list[str]:
    """Devuelve los roles persistidos de una cuenta en orden estable."""
    filas = con.execute(
        "SELECT rol FROM roles_usuario WHERE usuario_id = ? ORDER BY rol",
        (usuario_id,),
    ).fetchall()
    return [fila[0] for fila in filas]


def quitar_conductor(con: sqlite3.Connection, usuario_id: str) -> None:
    """Quita únicamente el rol conductor sin alterar el rol pasajero."""
    con.execute(
        "DELETE FROM roles_usuario WHERE usuario_id = ? AND rol = 'conductor'",
        (usuario_id,),
    )


def revocar_conductores_sin_licencia(
    con: sqlite3.Connection, hoy: str
) -> int:
    """Revoca conductores que no tienen una licencia validada y vigente."""
    cursor = con.execute(
        """DELETE FROM roles_usuario
           WHERE rol = 'conductor'
             AND NOT EXISTS (
                 SELECT 1
                 FROM licencias_conducir AS licencia
                 WHERE licencia.usuario_id = roles_usuario.usuario_id
                   AND licencia.estado = 'validada'
                   AND licencia.vencimiento >= ?
             )""",
        (hoy,),
    )
    return cursor.rowcount
