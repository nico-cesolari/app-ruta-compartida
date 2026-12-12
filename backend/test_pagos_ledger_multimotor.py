# Archivo: backend/test_pagos_ledger_multimotor.py
"""Pruebas multimotor del ledger global e idempotente de señas."""
from __future__ import annotations

from modulos.pagos.persistencia import paquetes as repositorio


def test_ledger_sena_rechaza_duplicados_y_colisiones_globales(conexion_integracion) -> None:
    con = conexion_integracion
    con.execute(
        """CREATE TEMP TABLE pagos_sena_movimientos (
            pago_id TEXT PRIMARY KEY,
            paquete_id TEXT NOT NULL,
            tipo TEXT NOT NULL CHECK (tipo IN ('principal', 'excedente')),
            importe_centavos INTEGER NOT NULL CHECK (importe_centavos > 0),
            moneda_codigo TEXT NOT NULL,
            registrado_en TEXT NOT NULL,
            conflicto_integridad INTEGER NOT NULL DEFAULT 0
                CHECK (conflicto_integridad IN (0, 1))
        )"""
    )

    assert repositorio._registrar_movimiento_pago_sena(
        con, "paquete-a", "mp-pago-global-1", "principal",
        12500, "ARS", "2026-11-28T12:00:00+00:00",
    )
    # Un webhook repetido no puede volver a insertar ni volver a contabilizar.
    assert not repositorio._registrar_movimiento_pago_sena(
        con, "paquete-a", "mp-pago-global-1", "principal",
        12500, "ARS", "2026-11-28T12:00:01+00:00",
    )
    assert repositorio._movimiento_pago_sena_coincide(
        con, "paquete-a", "mp-pago-global-1", "principal", 12500, "ARS",
    )
    # El ID de Mercado Pago es global: no se puede reclamar para otro paquete
    # ni reinterpretar como otro tipo o importe.
    assert not repositorio._registrar_movimiento_pago_sena(
        con, "paquete-b", "mp-pago-global-1", "principal",
        12500, "ARS", "2026-11-28T12:00:02+00:00",
    )
    assert not repositorio._movimiento_pago_sena_coincide(
        con, "paquete-b", "mp-pago-global-1", "principal", 12500, "ARS",
    )
    assert not repositorio._movimiento_pago_sena_coincide(
        con, "paquete-a", "mp-pago-global-1", "excedente", 12500, "ARS",
    )

    cantidad = con.execute(
        "SELECT COUNT(*) AS total FROM pagos_sena_movimientos"
    ).fetchone()["total"]
    assert cantidad == 1
