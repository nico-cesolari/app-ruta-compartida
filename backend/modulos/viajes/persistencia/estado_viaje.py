# Archivo: backend/modulos/viajes/persistencia/estado_viaje.py
"""Persistencia del cierre, cancelación y recursos asociados de un viaje."""
from __future__ import annotations

import sqlite3
from typing import Any


def obtener_viaje_propio(
    con: sqlite3.Connection, viaje_id: str, conductor_id: str
) -> Any:
    return con.execute(
        "SELECT * FROM viajes WHERE id = ? AND conductor_id = ?",
        (viaje_id, conductor_id),
    ).fetchone()


def actualizar_estado(con: sqlite3.Connection, viaje_id: str, estado: str) -> None:
    con.execute("UPDATE viajes SET estado = ? WHERE id = ?", (estado, viaje_id))


def finalizar_seguimiento(
    con: sqlite3.Connection, viaje_id: str, finalizado: str
) -> None:
    con.execute(
        "UPDATE seguimiento_viajes SET finalizado = ? WHERE viaje_id = ?",
        (finalizado, viaje_id),
    )


def cerrar_seguimiento_activo(
    con: sqlite3.Connection, viaje_id: str, finalizado: str
) -> None:
    con.execute(
        """UPDATE seguimiento_viajes SET finalizado = ?
           WHERE viaje_id = ? AND finalizado IS NULL""",
        (finalizado, viaje_id),
    )


def listar_pasajeros_aceptados(con: sqlite3.Connection, viaje_id: str) -> list[Any]:
    return con.execute(
        """SELECT DISTINCT pasajero_id FROM solicitudes_reserva
           WHERE viaje_id = ? AND estado = 'aceptada'""",
        (viaje_id,),
    ).fetchall()


def cancelar_reservas_pendientes(
    con: sqlite3.Connection, viaje_id: str, actualizado: str
) -> list[Any]:
    """Cierra solo las solicitudes aún pendientes y devuelve sus destinatarios.

    La operación se ejecuta dentro del bloqueo/transacción del viaje. La
    condición de estado evita pisar una decisión que ya haya sido aplicada.
    """
    pendientes = con.execute(
        """SELECT id, pasajero_id FROM solicitudes_reserva
           WHERE viaje_id = ? AND estado = 'pendiente'""",
        (viaje_id,),
    ).fetchall()
    cerradas = []
    for solicitud in pendientes:
        cursor = con.execute(
            """UPDATE solicitudes_reserva
               SET estado = 'cancelada', actualizado = ?
               WHERE id = ? AND viaje_id = ? AND estado = 'pendiente'""",
            (actualizado, solicitud["id"], viaje_id),
        )
        if cursor.rowcount == 1:
            cerradas.append(solicitud)
    return cerradas


def listar_reservas_activas(con: sqlite3.Connection, viaje_id: str) -> list[Any]:
    return con.execute(
        """SELECT id, pasajero_id FROM solicitudes_reserva
           WHERE viaje_id = ? AND estado IN ('pendiente', 'aceptada')""",
        (viaje_id,),
    ).fetchall()


def cancelar_reservas_activas(
    con: sqlite3.Connection, viaje_id: str, actualizado: str
) -> None:
    con.execute(
        """UPDATE solicitudes_reserva SET estado = 'cancelada', actualizado = ?
           WHERE viaje_id = ? AND estado IN ('pendiente', 'aceptada')""",
        (actualizado, viaje_id),
    )


def listar_paquetes_pendientes(con: sqlite3.Connection, viaje_id: str) -> list[Any]:
    """Fachada histórica; Pagos expone la consulta de sus propios paquetes."""
    from modulos.pagos.api import listar_paquetes_pendientes_de_viaje

    return listar_paquetes_pendientes_de_viaje(con, viaje_id)


def cancelar_paquetes_pendientes(con: sqlite3.Connection, viaje_id: str) -> None:
    """Fachada histórica; Pagos es propietario de la transición de paquetes."""
    from modulos.pagos.api import cancelar_paquetes_pendientes_de_viaje

    cancelar_paquetes_pendientes_de_viaje(con, viaje_id)
