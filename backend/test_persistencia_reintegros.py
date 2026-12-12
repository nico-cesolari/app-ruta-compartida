# Archivo: backend/test_persistencia_reintegros.py
"""Pruebas de persistencia, leases e historial de reintegros."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager

from modulos.pagos.persistencia import reintegros as persistencia


def _preparar_db(monkeypatch):
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE pagos_sena_reintegros (
            id TEXT PRIMARY KEY, pago_id TEXT UNIQUE, paquete_id TEXT,
            importe_centavos INTEGER, moneda_codigo TEXT, motivo TEXT,
            estado TEXT, registrado_en TEXT, resuelto_en TEXT,
            referencia_reintegro TEXT, clave_idempotencia TEXT,
            solicitado_por TEXT, solicitado_en TEXT, estado_proveedor TEXT,
            lease_token TEXT, lease_hasta INTEGER NOT NULL DEFAULT 0,
            ultimo_error TEXT, detalle_estado TEXT
        );
        CREATE TABLE historial_reintegros_sena (
            id TEXT PRIMARY KEY, reintegro_id TEXT, actor_id TEXT,
            accion TEXT, estado_anterior TEXT, estado_nuevo TEXT,
            estado_proveedor TEXT, referencia_proveedor TEXT,
            detalle TEXT, creado TEXT
        );
        CREATE TABLE pagos_sena_excedentes (
            id TEXT PRIMARY KEY, pago_id TEXT UNIQUE, paquete_id TEXT,
            importe_centavos INTEGER, moneda_codigo TEXT,
            estado_conciliacion TEXT, registrado_en TEXT
        );
        INSERT INTO pagos_sena_reintegros (
            id, pago_id, paquete_id, importe_centavos, moneda_codigo,
            motivo, estado, registrado_en
        ) VALUES (
            'r1', 'pay-1', 'p1', 100000, 'ARS',
            'paquete_cancelado', 'pendiente', '2026-11-23T10:00:00Z'
        );
        INSERT INTO pagos_sena_excedentes VALUES (
            'x1', 'pay-1', 'p1', 100000, 'ARS',
            'reintegro_pendiente', '2026-11-23T10:00:00Z'
        );
        """
    )

    @contextmanager
    def abrir():
        try:
            yield con
            con.commit()
        except BaseException:
            con.rollback()
            raise

    monkeypatch.setattr(persistencia, "conexion", abrir)
    monkeypatch.setattr(persistencia, "bloquear_recurso", lambda *_: None)
    return con


def test_lease_impide_dos_operaciones_simultaneas(monkeypatch):
    con = _preparar_db(monkeypatch)

    primera = persistencia.reservar_solicitud("r1", "admin-1", 1000, 90)
    segunda = persistencia.reservar_solicitud("r1", "admin-2", 1050, 90)

    assert primera["lease_token_operacion"]
    assert primera["clave_idempotencia"]
    assert segunda["ocupado"] is True
    assert con.execute(
        "SELECT COUNT(*) FROM historial_reintegros_sena"
    ).fetchone()[0] == 1
    con.close()


def test_reintentos_conservan_clave_idempotente_y_cambian_lease(monkeypatch):
    con = _preparar_db(monkeypatch)

    primera = persistencia.reservar_solicitud("r1", "admin-1", 1000, 90)
    clave = primera["clave_idempotencia"]
    assert persistencia.registrar_error(
        "r1", primera["lease_token_operacion"], "admin-1",
        "Respuesta de proveedor ambigua.", requiere_revision=False,
    )

    ledger_pendiente = con.execute(
        "SELECT estado_conciliacion FROM pagos_sena_excedentes WHERE pago_id = 'pay-1'"
    ).fetchone()
    assert ledger_pendiente["estado_conciliacion"] == "reintegro_pendiente"

    segunda = persistencia.reservar_solicitud("r1", "admin-2", 1100, 90)

    assert segunda["clave_idempotencia"] == clave
    assert segunda["lease_token_operacion"] != primera["lease_token_operacion"]
    assert segunda["estado"] == "solicitando"
    assert segunda["solicitado_por"] == "admin-2"
    con.close()


def test_error_permanente_sincroniza_ledger_a_revision_manual(monkeypatch):
    con = _preparar_db(monkeypatch)
    reserva = persistencia.reservar_solicitud("r1", "admin-1", 1000, 90)

    assert persistencia.registrar_error(
        "r1", reserva["lease_token_operacion"], "admin-1",
        "Importe del pago distinto.", requiere_revision=True,
    )

    fila = con.execute(
        "SELECT estado, ultimo_error FROM pagos_sena_reintegros WHERE id = 'r1'"
    ).fetchone()
    ledger = con.execute(
        "SELECT estado_conciliacion FROM pagos_sena_excedentes WHERE pago_id = 'pay-1'"
    ).fetchone()
    assert fila["estado"] == "requiere_revision"
    assert ledger["estado_conciliacion"] == "requiere_revision"
    con.close()


def test_solo_el_poseedor_del_lease_puede_confirmar_reintegro(monkeypatch):
    con = _preparar_db(monkeypatch)
    reserva = persistencia.reservar_solicitud("r1", "admin-1", 1000, 90)

    assert not persistencia.registrar_resultado(
        "r1", "token-ajeno", "admin-2", "reintegrado",
        "approved", "refund-1",
    )
    assert persistencia.registrar_resultado(
        "r1", reserva["lease_token_operacion"], "admin-1",
        "reintegrado", "approved", "refund-1",
    )

    fila = con.execute(
        """SELECT estado, estado_proveedor, referencia_reintegro,
                  lease_token, lease_hasta, resuelto_en
           FROM pagos_sena_reintegros WHERE id = 'r1'"""
    ).fetchone()
    assert tuple(fila[:5]) == ("reintegrado", "approved", "refund-1", None, 0)
    assert fila["resuelto_en"]
    historial = persistencia.listar_historial("r1")
    assert [evento["accion"] for evento in historial] == [
        "solicitud_reembolso_iniciada", "respuesta_proveedor",
    ]
    assert historial[-1]["actor_id"] == "admin-1"
    ledger = con.execute(
        "SELECT estado_conciliacion FROM pagos_sena_excedentes WHERE pago_id = 'pay-1'"
    ).fetchone()
    assert ledger["estado_conciliacion"] == "reintegrado"
    con.close()


def test_lease_vencido_no_puede_sobrescribir_el_resultado_del_nuevo_operador(monkeypatch):
    con = _preparar_db(monkeypatch)

    primera = persistencia.reservar_solicitud("r1", "admin-1", 1000, 30)
    segunda = persistencia.reservar_solicitud("r1", "admin-2", 1031, 30)

    assert primera["lease_token_operacion"] != segunda["lease_token_operacion"]
    assert primera["clave_idempotencia"] == segunda["clave_idempotencia"]

    assert not persistencia.registrar_resultado(
        "r1", primera["lease_token_operacion"], "admin-1",
        "reintegrado", "approved", "refund-antiguo",
    )
    assert not persistencia.registrar_error(
        "r1", primera["lease_token_operacion"], "admin-1",
        "Respuesta tardía del primer operador.", requiere_revision=True,
    )

    assert persistencia.registrar_resultado(
        "r1", segunda["lease_token_operacion"], "admin-2",
        "reintegrado", "approved", "refund-actual",
    )
    fila = con.execute(
        """SELECT estado, referencia_reintegro, lease_token
           FROM pagos_sena_reintegros WHERE id = 'r1'"""
    ).fetchone()
    assert tuple(fila) == ("reintegrado", "refund-actual", None)

    historial = persistencia.listar_historial("r1")
    assert [evento["actor_id"] for evento in historial] == [
        "admin-1", "admin-2", "admin-2",
    ]
    assert historial[-1]["referencia_proveedor"] == "refund-actual"
    con.close()


def test_reintegro_finalizado_no_se_puede_reservar_nuevamente(monkeypatch):
    con = _preparar_db(monkeypatch)
    reserva = persistencia.reservar_solicitud("r1", "admin-1", 1000, 90)
    persistencia.registrar_resultado(
        "r1", reserva["lease_token_operacion"], "admin-1",
        "reintegrado", "approved", "refund-1",
    )

    otra = persistencia.reservar_solicitud("r1", "admin-2", 2000, 90)

    assert otra["ya_reintegrado"] is True
    assert otra["estado"] == "reintegrado"
    assert otra["lease_token"] is None
    con.close()


def test_reintegro_en_revision_manual_no_adquiere_lease_automatico(monkeypatch):
    con = _preparar_db(monkeypatch)
    con.execute(
        "UPDATE pagos_sena_reintegros SET estado = 'requiere_revision' WHERE id = 'r1'"
    )
    con.commit()

    resultado = persistencia.reservar_solicitud("r1", "admin-1", 2000, 90)

    assert resultado["estado_no_operable"] is True
    assert resultado["estado"] == "requiere_revision"
    assert resultado["lease_token"] is None
    con.close()


def test_historial_no_existe_para_un_reintegro_desconocido(monkeypatch):
    con = _preparar_db(monkeypatch)

    assert persistencia.listar_historial("inexistente") == []
    con.close()
