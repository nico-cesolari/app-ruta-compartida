# Archivo: backend/modulos/viajes/persistencia/pasajeros.py
"""Consultas de identidad y relación usadas al agregar pasajeros."""
from __future__ import annotations
import sqlite3

SQL_USUARIO_PASAJERO = """
SELECT google_id, nombre, fecha_nacimiento
FROM usuarios WHERE google_id = ?
"""
SQL_AMISTAD_ACEPTADA = """
SELECT 1 FROM amistades
WHERE estado = 'aceptada'
  AND ((usuario_1_id = ? AND usuario_2_id = ?)
    OR (usuario_1_id = ? AND usuario_2_id = ?))
LIMIT 1
"""

def obtener_usuario_pasajero(con: sqlite3.Connection, usuario_id: str):
    return con.execute(SQL_USUARIO_PASAJERO, (usuario_id,)).fetchone()

def existe_amistad(con: sqlite3.Connection, propietario_id: str, pasajero_id: str) -> bool:
    parametros = (propietario_id, pasajero_id, pasajero_id, propietario_id)
    return con.execute(SQL_AMISTAD_ACEPTADA, parametros).fetchone() is not None



def obtener_usuarios_pasajeros(con: sqlite3.Connection, usuarios_ids: list[str]):
    """Recupera en una consulta los perfiles de todos los pasajeros registrados."""
    ids = tuple(sorted({
        str(usuario_id).strip()
        for usuario_id in usuarios_ids
        if isinstance(usuario_id, str) and usuario_id.strip()
    }))
    if not ids:
        return {}
    # SolicitudBody limita los acompañantes a 60; el lote queda por debajo
    # del límite de parámetros habitual de SQLite y evita una consulta por usuario.
    placeholders = ", ".join("?" for _ in ids)
    filas = con.execute(
        f"""SELECT google_id, nombre, fecha_nacimiento
            FROM usuarios WHERE google_id IN ({placeholders})""",
        ids,
    ).fetchall()
    return {str(fila["google_id"]): fila for fila in filas}


def listar_amigos_aceptados(
    con: sqlite3.Connection, propietario_id: str, pasajeros_ids: list[str],
) -> set[str]:
    """Recupera en una consulta qué pasajeros mantienen amistad activa con el titular."""
    ids = tuple(sorted({
        str(usuario_id).strip()
        for usuario_id in pasajeros_ids
        if isinstance(usuario_id, str)
        and usuario_id.strip()
        and usuario_id.strip() != propietario_id
    }))
    if not ids:
        return set()
    placeholders = ", ".join("?" for _ in ids)
    filas = con.execute(
        f"""SELECT usuario_1_id, usuario_2_id
            FROM amistades
            WHERE estado = 'aceptada'
              AND (
                  (usuario_1_id = ? AND usuario_2_id IN ({placeholders}))
                  OR (usuario_2_id = ? AND usuario_1_id IN ({placeholders}))
              )""",
        (propietario_id, *ids, propietario_id, *ids),
    ).fetchall()
    amigos = set()
    for fila in filas:
        amigo_id = (
            fila["usuario_2_id"]
            if fila["usuario_1_id"] == propietario_id
            else fila["usuario_1_id"]
        )
        amigos.add(str(amigo_id))
    return amigos
