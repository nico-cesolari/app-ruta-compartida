# Archivo: backend/modulos/pagos/persistencia/cobros_viaje.py
"""Persistencia de confirmaciones manuales de cobro por asiento."""
from __future__ import annotations

import sqlite3
from typing import Any

from compartido.dinero import a_centavos


def listar_confirmaciones_viaje(
    con: sqlite3.Connection, viaje_id: str
) -> list[Any]:
    return con.execute(
        """SELECT solicitud_id, asiento_numero FROM confirmaciones_cobro
           WHERE viaje_id = ?""",
        (viaje_id,),
    ).fetchall()


def listar_detalles_confirmaciones_viaje(
    con: sqlite3.Connection, viaje_id: str,
) -> list[Any]:
    """Devuelve el libro de cobros del viaje ordenado por fecha y asiento."""
    try:
        return con.execute(
            """SELECT id, solicitud_id, pasajero_id, asiento_numero, importe,
                      importe_centavos, moneda_codigo, confirmado_en,
                      metodo_confirmacion, referencia_proveedor, solicitud_pago_qr_id,
                      estado_pago, estado_pago_actualizado_en
               FROM confirmaciones_cobro
               WHERE viaje_id = ?
               ORDER BY confirmado_en DESC, solicitud_id, asiento_numero""",
            (viaje_id,),
        ).fetchall()
    except sqlite3.OperationalError:
        # Compatibilidad con bases históricas sin columnas normalizadas de moneda.
        return con.execute(
            """SELECT id, solicitud_id, pasajero_id, asiento_numero, importe,
                      NULL AS importe_centavos, 'ARS' AS moneda_codigo, confirmado_en,
                      'manual' AS metodo_confirmacion, NULL AS referencia_proveedor,
                      NULL AS solicitud_pago_qr_id, 'pagado' AS estado_pago,
                      NULL AS estado_pago_actualizado_en
               FROM confirmaciones_cobro
               WHERE viaje_id = ?
               ORDER BY confirmado_en DESC, solicitud_id, asiento_numero""",
            (viaje_id,),
        ).fetchall()


def obtener_confirmacion_asiento(
    con: sqlite3.Connection, solicitud_id: str, asiento_numero: int
) -> Any:
    try:
        return con.execute(
            """SELECT id, importe, importe_centavos, moneda_codigo,
                      confirmado_en, conductor_id, metodo_confirmacion, referencia_proveedor,
                      solicitud_pago_qr_id, estado_pago, estado_pago_actualizado_en
               FROM confirmaciones_cobro
               WHERE solicitud_id = ? AND asiento_numero = ?""",
            (solicitud_id, asiento_numero),
        ).fetchone()
    except sqlite3.OperationalError:
        return con.execute(
            """SELECT id, importe, importe_centavos, 'ARS' AS moneda_codigo,
                      confirmado_en, conductor_id, 'manual' AS metodo_confirmacion,
                      NULL AS referencia_proveedor, NULL AS solicitud_pago_qr_id,
                      'pagado' AS estado_pago, NULL AS estado_pago_actualizado_en
               FROM confirmaciones_cobro
               WHERE solicitud_id = ? AND asiento_numero = ?""",
            (solicitud_id, asiento_numero),
        ).fetchone()


def insertar_confirmacion(
    con: sqlite3.Connection, datos: dict[str, Any]
) -> None:
    # RN-033: La restricción única por solicitud y asiento vuelve idempotente la confirmación del cobro.
    valores = dict(datos)
    moneda_codigo = str(valores.get("moneda_codigo") or "").strip().upper()
    if not moneda_codigo:
        try:
            viaje = con.execute(
                "SELECT moneda_precio_codigo FROM viajes WHERE id = ?",
                (valores["viaje_id"],),
            ).fetchone()
            moneda_codigo = str(
                viaje["moneda_precio_codigo"] or "ARS"
            ).strip().upper() if viaje else "ARS"
        except sqlite3.OperationalError:
            moneda_codigo = "ARS"
    valores["moneda_codigo"] = moneda_codigo
    valores.setdefault("metodo_confirmacion", "manual")
    valores.setdefault("referencia_proveedor", None)
    valores.setdefault("solicitud_pago_qr_id", None)
    valores.setdefault("estado_pago", "pagado")
    valores.setdefault("estado_pago_actualizado_en", None)
    valores.setdefault(
        "importe_centavos",
        a_centavos(valores.get("importe", 0), codigo=moneda_codigo),
    )

    try:
        con.execute(
            """INSERT INTO confirmaciones_cobro
               (id, viaje_id, solicitud_id, pasajero_id, conductor_id,
                asiento_numero, importe, importe_centavos, moneda_codigo, confirmado_en,
                metodo_confirmacion, referencia_proveedor, solicitud_pago_qr_id,
                estado_pago, estado_pago_actualizado_en)
               VALUES (:id, :viaje_id, :solicitud_id, :pasajero_id, :conductor_id,
                :asiento_numero, :importe, :importe_centavos, :moneda_codigo, :confirmado_en,
                :metodo_confirmacion, :referencia_proveedor, :solicitud_pago_qr_id,
                :estado_pago, :estado_pago_actualizado_en)
               ON CONFLICT(solicitud_id, asiento_numero) DO UPDATE SET
                 importe = excluded.importe,
                 importe_centavos = excluded.importe_centavos,
                 moneda_codigo = excluded.moneda_codigo,
                 confirmado_en = excluded.confirmado_en,
                 conductor_id = excluded.conductor_id,
                 metodo_confirmacion = excluded.metodo_confirmacion,
                 referencia_proveedor = excluded.referencia_proveedor,
                 solicitud_pago_qr_id = excluded.solicitud_pago_qr_id,
                 estado_pago = 'pagado',
                 estado_pago_actualizado_en = NULL
               WHERE confirmaciones_cobro.estado_pago = 'reintegrado'""",
            valores,
        )
    except sqlite3.OperationalError:
        try:
            con.execute(
                """INSERT INTO confirmaciones_cobro
                   (id, viaje_id, solicitud_id, pasajero_id, conductor_id,
                    asiento_numero, importe, importe_centavos, moneda_codigo, confirmado_en)
                   VALUES (:id, :viaje_id, :solicitud_id, :pasajero_id, :conductor_id,
                    :asiento_numero, :importe, :importe_centavos, :moneda_codigo, :confirmado_en)
                   ON CONFLICT(solicitud_id, asiento_numero) DO NOTHING""",
                valores,
            )
            return
        except sqlite3.OperationalError:
            pass
        # Compatibilidad con esquemas históricos sin las columnas nuevas.
        con.execute(
            """INSERT INTO confirmaciones_cobro
               (id, viaje_id, solicitud_id, pasajero_id, conductor_id,
                asiento_numero, importe, importe_centavos, confirmado_en)
               VALUES (:id, :viaje_id, :solicitud_id, :pasajero_id, :conductor_id,
                :asiento_numero, :importe, :importe_centavos, :confirmado_en)
               ON CONFLICT(solicitud_id, asiento_numero) DO NOTHING""",
            valores,
        )



def listar_metodos_cobro(con: sqlite3.Connection, usuario_id: str) -> list[Any]:
    """Devuelve los medios digitales del conductor para cobro QR o transferencia."""
    return con.execute(
        """SELECT tipo, titular, referencia FROM metodos_pago
           WHERE usuario_id = ? AND finalidad = 'cobro'
             AND tipo IN ('mercadopago', 'transferencia')
           ORDER BY principal DESC, creado_iso DESC, creado DESC""",
        (usuario_id,),
    ).fetchall()


def obtener_metodo_cobro(con: sqlite3.Connection, usuario_id: str) -> Any:
    """Fachada compatible: devuelve el link Mercado Pago preferido."""
    return next(
        (
            metodo for metodo in listar_metodos_cobro(con, usuario_id)
            if metodo["tipo"] == "mercadopago"
        ),
        None,
    )
