# Archivo: backend/modulos/identidad/persistencia/storage_eliminaciones.py
"""Persistencia de la cola de eliminación de objetos privados."""

from __future__ import annotations

import sqlite3
import time
import uuid


PREFIJOS_PERMITIDOS = (
    "identidad/", "viajes/", "amigos/", "perfiles/", "vehiculos/", "licencias/",
)
_LEASE_SEGUNDOS = 300


def ruta_storage_valida(ruta: object) -> bool:
    """Acepta claves internas conocidas, nunca URLs ni rutas de filesystem."""
    if not isinstance(ruta, str) or not ruta or ruta.startswith("/") or "\\" in ruta:
        return False
    partes = ruta.split("/")
    return (
        len(partes) >= 3
        and ruta.startswith(PREFIJOS_PERMITIDOS)
        and all(parte not in ("", ".", "..") for parte in partes)
    )


def encolar_objetos(con: sqlite3.Connection, rutas: list[str]) -> int:
    """Registra objetos a borrar en la misma transacción que elimina sus referencias."""
    ahora = int(time.time())
    encolados = 0
    for ruta in sorted(set(rutas)):
        if not ruta_storage_valida(ruta):
            continue
        cursor = con.execute(
            """INSERT OR IGNORE INTO eliminaciones_storage_pendientes
               (id, ruta, creado, proximo_intento, intentos, ultimo_error)
               VALUES (?, ?, ?, ?, 0, NULL)""",
            (uuid.uuid4().hex, ruta, ahora, ahora),
        )
        encolados += max(0, cursor.rowcount)
    return encolados


def listar_pendientes(
    con: sqlite3.Connection, ahora: int | None = None, limite: int = 50,
) -> list[dict]:
    """Lista trabajos cuyo próximo intento ya está disponible, sin reclamarlos."""
    instante = int(time.time()) if ahora is None else int(ahora)
    filas = con.execute(
        """SELECT id, ruta, intentos FROM eliminaciones_storage_pendientes
           WHERE proximo_intento <= ?
           ORDER BY proximo_intento ASC, creado ASC LIMIT ?""",
        (instante, max(1, min(int(limite), 200))),
    ).fetchall()
    return [dict(fila) for fila in filas]


def tomar_pendientes(
    con: sqlite3.Connection, ahora: int | None = None, limite: int = 50,
) -> list[dict]:
    """Reclama trabajos y devuelve un fencing token por lease concedido.

    El valor de lease_hasta se guarda en proximo_intento. Toda finalización o
    reintento del worker debe presentar ese valor para no sobrescribir un lease
    que otro proceso haya adquirido después de vencer el anterior.
    """
    instante = int(time.time()) if ahora is None else int(ahora)
    lease_hasta = instante + _LEASE_SEGUNDOS
    filas = con.execute(
        """SELECT id, ruta, intentos FROM eliminaciones_storage_pendientes
           WHERE proximo_intento <= ?
           ORDER BY proximo_intento ASC, creado ASC LIMIT ?""",
        (instante, max(1, min(int(limite), 200))),
    ).fetchall()
    tomados = []
    for fila in filas:
        cursor = con.execute(
            """UPDATE eliminaciones_storage_pendientes
               SET proximo_intento = ?
               WHERE id = ? AND proximo_intento <= ?""",
            (lease_hasta, fila["id"], instante),
        )
        if cursor.rowcount == 1:
            tomados.append({**dict(fila), "lease_hasta": lease_hasta})
    return tomados


def marcar_completada(
    con, identificador: str, lease_hasta: int | None = None,
) -> bool:
    """Elimina el trabajo solo si el proceso todavía posee el lease."""
    if lease_hasta is None:
        cursor = con.execute(
            "DELETE FROM eliminaciones_storage_pendientes WHERE id = ?",
            (identificador,),
        )
    else:
        cursor = con.execute(
            """DELETE FROM eliminaciones_storage_pendientes
               WHERE id = ? AND proximo_intento = ?""",
            (identificador, lease_hasta),
        )
    return cursor.rowcount == 1


def registrar_fallo(
    con, identificador: str, error: str, ahora: int | None = None,
    lease_hasta: int | None = None,
) -> bool:
    """Aplica backoff solo si el worker conserva el lease reclamado."""
    instante = int(time.time()) if ahora is None else int(ahora)
    if lease_hasta is None:
        fila = con.execute(
            "SELECT intentos FROM eliminaciones_storage_pendientes WHERE id = ?",
            (identificador,),
        ).fetchone()
    else:
        fila = con.execute(
            """SELECT intentos FROM eliminaciones_storage_pendientes
               WHERE id = ? AND proximo_intento = ?""",
            (identificador, lease_hasta),
        ).fetchone()
    if not fila:
        return False

    intentos = int(fila["intentos"]) + 1
    espera = min(6 * 60 * 60, 30 * (2 ** min(intentos - 1, 10)))
    if lease_hasta is None:
        cursor = con.execute(
            """UPDATE eliminaciones_storage_pendientes
               SET intentos = ?, proximo_intento = ?, ultimo_error = ?
               WHERE id = ?""",
            (intentos, instante + espera, str(error)[:500], identificador),
        )
    else:
        cursor = con.execute(
            """UPDATE eliminaciones_storage_pendientes
               SET intentos = ?, proximo_intento = ?, ultimo_error = ?
               WHERE id = ? AND proximo_intento = ?""",
            (
                intentos, instante + espera, str(error)[:500],
                identificador, lease_hasta,
            ),
        )
    return cursor.rowcount == 1


def marcar_ruta_completada(con, ruta: str) -> None:
    """Elimina de la cola todas las entradas para una clave ya borrada."""
    con.execute(
        "DELETE FROM eliminaciones_storage_pendientes WHERE ruta = ?",
        (ruta,),
    )
