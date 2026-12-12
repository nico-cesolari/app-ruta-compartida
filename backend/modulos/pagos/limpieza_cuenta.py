# Archivo: backend/modulos/pagos/limpieza_cuenta.py
"""Limpieza de paquetes y métodos de pago de una cuenta."""
from __future__ import annotations

import sqlite3
import uuid

from modulos.notificaciones.api import notificar

SQL_PAQUETES_AFECTADOS = """SELECT id, usuario_id, viaje_id, estado, estado_pago_sena FROM paquetes
    WHERE usuario_id != ? AND viaje_id IN (
        SELECT id FROM viajes WHERE conductor_id = ?
    ) AND (
        estado NOT IN ('cancelado', 'rechazado', 'completado', 'entregado')
        OR (estado IN ('cancelado', 'rechazado') AND estado_pago_sena = 'pagada')
    )"""


def eliminar_datos_de_cuenta(con: sqlite3.Connection, usuario_id: str) -> None:
    _notificar_paquetes_afectados(con, usuario_id)
    _anonimizar_paquetes_con_pagos(con, usuario_id)
    _eliminar_paquetes_no_pagados(con, usuario_id)
    _eliminar_metodos_pago(con, usuario_id)


def _notificar_paquetes_afectados(con: sqlite3.Connection, usuario_id: str) -> None:
    paquetes = con.execute(SQL_PAQUETES_AFECTADOS, (usuario_id, usuario_id)).fetchall()
    for paquete in paquetes:
        if paquete["estado_pago_sena"] == "pagada":
            mensaje = (
                "El viaje fue retirado porque el conductor eliminó su cuenta. "
                "La seña abonada quedó conservada y registrada en la cola de reintegros. "
                "Contactá a soporte para gestionar la devolución."
            )
        else:
            mensaje = (
                "El viaje fue retirado porque el conductor eliminó su cuenta. "
                "El envío quedó cancelado y no debés realizar el pago de la seña."
            )
        notificar(
            con, paquete["usuario_id"], "viaje_cancelado", "Viaje eliminado",
            mensaje, "cuenta", uuid.uuid4().hex, enviar_push=False,
        )


def _condicion_paquetes_cuenta() -> str:
    return """(usuario_id = ? OR viaje_id IN (
        SELECT id FROM viajes WHERE conductor_id = ?
    ))"""


def _anonimizar_paquetes_con_pagos(con, usuario_id: str) -> None:
    """Conserva importes y ledger, eliminando los datos personales del envío."""
    condicion = _condicion_paquetes_cuenta()
    con.execute(
        f"""UPDATE paquetes SET
                viaje_resumen = 'Viaje anonimizado',
                descripcion = 'Envío anonimizado',
                tamano = 'anonimizado',
                peso_kg = 0,
                destinatario = 'Datos protegidos',
                telefono_dest = '',
                estado = CASE
                    WHEN estado IN ('cancelado', 'rechazado', 'completado', 'entregado')
                    THEN estado ELSE 'cancelado' END,
                preferencia_pago_sena = NULL,
                checkout_sena_token = NULL,
                checkout_sena_lease_hasta = 0
            WHERE {condicion}
              AND (
                  estado_pago_sena = 'pagada'
                  OR id IN (SELECT paquete_id FROM pagos_sena_confirmados)
              )""",
        (usuario_id, usuario_id),
    )

    # La baja de una cuenta cancela los envíos activos, pero conserva el estado
    # de los que ya se completaron/entregaron y encola los pagos aún por devolver.
    from modulos.pagos.persistencia.paquetes import registrar_reintegro_paquete_cancelado

    filas = con.execute(
        f"""SELECT id FROM paquetes
            WHERE {condicion}
              AND estado IN ('cancelado', 'rechazado')
              AND estado_pago_sena = 'pagada'""",
        (usuario_id, usuario_id),
    ).fetchall()
    for fila in filas:
        registrar_reintegro_paquete_cancelado(con, fila["id"])


def _eliminar_paquetes_no_pagados(con, usuario_id: str) -> None:
    """Elimina envíos sin movimientos financieros preservados."""
    condicion = _condicion_paquetes_cuenta()
    con.execute(
        f"""DELETE FROM paquetes
            WHERE {condicion}
              AND estado_pago_sena != 'pagada'
              AND id NOT IN (SELECT paquete_id FROM pagos_sena_confirmados)""",
        (usuario_id, usuario_id),
    )


def _eliminar_metodos_pago(con: sqlite3.Connection, usuario_id: str) -> None:
    con.execute("DELETE FROM metodos_pago WHERE usuario_id = ?", (usuario_id,))
