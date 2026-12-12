# Archivo: backend/test_repositorio_pagos_sena.py
"""Pruebas de idempotencia y auditoría de pagos de señas."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager

from modulos.pagos import repositorio_paquetes as repositorio
from modulos.pagos.persistencia import paquetes as persistencia


def _conexion_con_paquetes(monkeypatch):
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE paquetes (
            id TEXT PRIMARY KEY,
            usuario_id TEXT NOT NULL DEFAULT 'usuario-1',
            viaje_id TEXT NOT NULL DEFAULT 'viaje-1',
            estado TEXT NOT NULL,
            estado_pago_sena TEXT NOT NULL,
            metodo_pago_sena TEXT NOT NULL DEFAULT 'mercadopago',
            preferencia_pago_sena TEXT,
            pago_sena_id TEXT,
            sena_pagada_en TEXT,
            checkout_sena_token TEXT,
            checkout_sena_lease_hasta INTEGER NOT NULL DEFAULT 0,
            sena_seguridad_centavos INTEGER NOT NULL DEFAULT 100000,
            sena_seguridad REAL NOT NULL DEFAULT 1000,
            moneda_sena_codigo TEXT NOT NULL DEFAULT 'ARS'
        );
        CREATE TABLE pagos_sena_preferencias (
            preferencia_id TEXT PRIMARY KEY,
            paquete_id TEXT NOT NULL REFERENCES paquetes(id),
            registrada_en TEXT NOT NULL
        );
        CREATE TABLE pagos_sena_confirmados (
            id TEXT PRIMARY KEY,
            pago_id TEXT NOT NULL UNIQUE,
            paquete_id TEXT NOT NULL UNIQUE REFERENCES paquetes(id),
            confirmado_en TEXT NOT NULL
        );
        CREATE TABLE pagos_sena_excedentes (
            id TEXT PRIMARY KEY,
            pago_id TEXT NOT NULL UNIQUE,
            paquete_id TEXT NOT NULL REFERENCES paquetes(id),
            importe_centavos INTEGER NOT NULL,
            moneda_codigo TEXT NOT NULL,
            estado_conciliacion TEXT NOT NULL DEFAULT 'reintegro_pendiente',
            registrado_en TEXT NOT NULL
        );
        CREATE TABLE pagos_sena_movimientos (
            pago_id TEXT PRIMARY KEY,
            paquete_id TEXT NOT NULL REFERENCES paquetes(id),
            tipo TEXT NOT NULL CHECK (tipo IN ('principal', 'excedente')),
            importe_centavos INTEGER NOT NULL CHECK (importe_centavos > 0),
            moneda_codigo TEXT NOT NULL,
            registrado_en TEXT NOT NULL,
            conflicto_integridad INTEGER NOT NULL DEFAULT 0
                CHECK (conflicto_integridad IN (0, 1))
        );
        CREATE TABLE pagos_sena_reintegros (
            id TEXT PRIMARY KEY,
            pago_id TEXT NOT NULL UNIQUE,
            paquete_id TEXT NOT NULL REFERENCES paquetes(id),
            importe_centavos INTEGER NOT NULL,
            moneda_codigo TEXT NOT NULL,
            motivo TEXT NOT NULL,
            estado TEXT NOT NULL DEFAULT 'pendiente',
            registrado_en TEXT NOT NULL,
            resuelto_en TEXT,
            referencia_reintegro TEXT
        );
        CREATE TABLE historial_reintegros_sena (
            id TEXT PRIMARY KEY, reintegro_id TEXT, actor_id TEXT, accion TEXT,
            estado_anterior TEXT, estado_nuevo TEXT, estado_proveedor TEXT,
            referencia_proveedor TEXT, detalle TEXT, creado TEXT
        );
        CREATE TABLE usuarios (
            google_id TEXT PRIMARY KEY, nombre TEXT NOT NULL DEFAULT ''
        );
        INSERT INTO usuarios (google_id, nombre)
        VALUES ('usuario-1', 'Ana'), ('conductor-1', 'Nicolás');
        CREATE TABLE viajes (id TEXT PRIMARY KEY, conductor_id TEXT);
        INSERT INTO viajes (id, conductor_id) VALUES ('viaje-1', 'conductor-1');
        INSERT INTO paquetes (id, estado, estado_pago_sena)
        VALUES ('paquete-1', 'pendiente_pago', 'pendiente'),
               ('paquete-2', 'pendiente_pago', 'pendiente'),
               ('paquete-cancelado', 'cancelado', 'pendiente'),
               ('paquete-aceptado', 'aceptado', 'pagada'),
               ('paquete-entregado', 'entregado', 'pagada'),
               ('paquete-rechazado', 'rechazado', 'pendiente');
        """
    )

    from modulos.notificaciones.persistencia.esquema import crear_tablas_notificaciones
    crear_tablas_notificaciones(con)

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
    return con, abrir


def test_confirmacion_registra_pago_y_no_repite_efectos(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    monkeypatch.setattr(repositorio, "conexion", abrir)

    assert repositorio.confirmar_sena_paquete("paquete-1", "pago-123") is True
    assert repositorio.confirmar_sena_paquete("paquete-1", "pago-123") is False

    paquete = con.execute(
        "SELECT estado, estado_pago_sena, pago_sena_id FROM paquetes WHERE id = 'paquete-1'"
    ).fetchone()
    auditoria = con.execute(
        "SELECT pago_id, paquete_id FROM pagos_sena_confirmados"
    ).fetchall()

    assert tuple(paquete) == ("pendiente", "pagada", "pago-123")
    assert [tuple(fila) for fila in auditoria] == [("pago-123", "paquete-1")]
    notificaciones = con.execute(
        """SELECT usuario_id, tipo, referencia_tipo, referencia_id
           FROM notificaciones ORDER BY usuario_id"""
    ).fetchall()
    assert [tuple(fila) for fila in notificaciones] == [
        ("conductor-1", "sena_paquete_pagada", "paquete", "paquete-1"),
        ("usuario-1", "sena_paquete_pagada", "paquete", "paquete-1"),
    ]
    assert con.execute("SELECT COUNT(*) FROM notificaciones_outbox").fetchone()[0] == 2
    con.close()


def test_un_pago_no_puede_confirmar_dos_paquetes(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    monkeypatch.setattr(repositorio, "conexion", abrir)

    assert repositorio.confirmar_sena_paquete("paquete-1", "pago-reutilizado")
    assert not repositorio.confirmar_sena_paquete("paquete-2", "pago-reutilizado")

    estados = con.execute(
        "SELECT id, estado_pago_sena FROM paquetes ORDER BY id"
    ).fetchall()
    assert [tuple(fila) for fila in estados] == [
        ("paquete-1", "pagada"),
        ("paquete-2", "pendiente"),
        ("paquete-cancelado", "pendiente"),
    ]
    assert con.execute(
        "SELECT COUNT(*) FROM pagos_sena_confirmados"
    ).fetchone()[0] == 1
    con.close()


def test_pago_aprobado_despues_de_cancelar_conserva_trazabilidad(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)

    assert repositorio.confirmar_sena_paquete(
        "paquete-cancelado", "pago-cancelado"
    )
    paquete = con.execute(
        """SELECT estado, estado_pago_sena, pago_sena_id
           FROM paquetes WHERE id = 'paquete-cancelado'"""
    ).fetchone()
    auditoria = con.execute(
        """SELECT pago_id, paquete_id FROM pagos_sena_confirmados
           WHERE paquete_id = 'paquete-cancelado'"""
    ).fetchone()

    assert tuple(paquete) == ("cancelado", "pagada", "pago-cancelado")
    assert tuple(auditoria) == ("pago-cancelado", "paquete-cancelado")
    reintegro = con.execute(
        """SELECT pago_id, paquete_id, importe_centavos, moneda_codigo, motivo, estado
           FROM pagos_sena_reintegros WHERE pago_id = 'pago-cancelado'"""
    ).fetchone()
    assert tuple(reintegro) == (
        "pago-cancelado", "paquete-cancelado", 100000, "ARS",
        "paquete_cancelado", "pendiente",
    )
    aviso = con.execute(
        """SELECT usuario_id, tipo, titulo, cuerpo, referencia_tipo, referencia_id
           FROM notificaciones"""
    ).fetchone()
    assert tuple(aviso)[:3] == (
        "usuario-1", "sena_paquete_reintegro_pendiente",
        "Pago recibido después de cancelar",
    )
    assert "todavía no figura como completada" in aviso["cuerpo"]
    assert tuple(aviso)[4:] == ("paquete", "paquete-cancelado")
    assert con.execute("SELECT COUNT(*) FROM notificaciones_outbox").fetchone()[0] == 1
    con.close()


def test_pago_tardio_tras_rechazo_encola_reintegro_y_avisa(monkeypatch):
    con, _abrir = _conexion_con_paquetes(monkeypatch)

    assert repositorio.confirmar_sena_paquete(
        "paquete-rechazado", "pago-rechazado"
    )
    assert not repositorio.confirmar_sena_paquete(
        "paquete-rechazado", "pago-rechazado"
    )

    paquete = con.execute(
        """SELECT estado, estado_pago_sena, pago_sena_id
           FROM paquetes WHERE id = 'paquete-rechazado'"""
    ).fetchone()
    auditoria = con.execute(
        """SELECT pago_id, paquete_id FROM pagos_sena_confirmados
           WHERE paquete_id = 'paquete-rechazado'"""
    ).fetchone()
    reintegro = con.execute(
        """SELECT pago_id, paquete_id, importe_centavos, moneda_codigo, motivo, estado
           FROM pagos_sena_reintegros WHERE pago_id = 'pago-rechazado'"""
    ).fetchone()
    aviso = con.execute(
        """SELECT usuario_id, tipo, titulo, cuerpo, referencia_tipo, referencia_id
           FROM notificaciones"""
    ).fetchone()

    assert tuple(paquete) == ("rechazado", "pagada", "pago-rechazado")
    assert tuple(auditoria) == ("pago-rechazado", "paquete-rechazado")
    assert tuple(reintegro) == (
        "pago-rechazado", "paquete-rechazado", 100000, "ARS",
        "paquete_cancelado", "pendiente",
    )
    assert tuple(aviso)[:3] == (
        "usuario-1", "sena_paquete_reintegro_pendiente",
        "Pago recibido después del rechazo",
    )
    assert "conductor rechazó el envío" in aviso["cuerpo"]
    assert "todavía no figura como completada" in aviso["cuerpo"]
    assert tuple(aviso)[4:] == ("paquete", "paquete-rechazado")
    assert con.execute("SELECT COUNT(*) FROM notificaciones_outbox").fetchone()[0] == 1
    con.close()


def test_cancelar_paquete_ya_pagado_conserva_el_pago(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    con.execute(
        """UPDATE paquetes SET estado = 'pendiente', estado_pago_sena = 'pagada',
           pago_sena_id = 'pago-previo', sena_pagada_en = '2026-11-22T10:00:00'
           WHERE id = 'paquete-1'"""
    )
    con.execute(
        """INSERT INTO pagos_sena_confirmados
           (id, pago_id, paquete_id, confirmado_en)
           VALUES ('ledger-previo', 'pago-previo', 'paquete-1', '2026-11-22T10:00:00Z')"""
    )
    con.execute(
        """INSERT INTO pagos_sena_movimientos
           (pago_id, paquete_id, tipo, importe_centavos, moneda_codigo, registrado_en)
           VALUES ('pago-previo', 'paquete-1', 'principal', 100000, 'ARS', '2026-11-22T10:00:00Z')"""
    )
    con.commit()

    assert persistencia.cancelar_paquete("usuario-1", "paquete-1")
    paquete = con.execute(
        """SELECT estado, estado_pago_sena, pago_sena_id
           FROM paquetes WHERE id = 'paquete-1'"""
    ).fetchone()
    assert tuple(paquete) == ("cancelado", "pagada", "pago-previo")
    reintegro = con.execute(
        "SELECT pago_id, motivo, estado FROM pagos_sena_reintegros"
    ).fetchone()
    assert tuple(reintegro) == ("pago-previo", "paquete_cancelado", "pendiente")
    movimiento = con.execute(
        "SELECT tipo, conflicto_integridad FROM pagos_sena_movimientos WHERE pago_id = 'pago-previo'"
    ).fetchone()
    assert tuple(movimiento) == ("principal", 0)
    aviso = con.execute(
        """SELECT usuario_id, tipo, titulo, referencia_tipo, referencia_id
           FROM notificaciones"""
    ).fetchone()
    assert tuple(aviso) == (
        "usuario-1", "sena_paquete_reintegro_pendiente",
        "Reintegro de seña pendiente", "paquete", "paquete-1",
    )
    assert con.execute("SELECT COUNT(*) FROM notificaciones_outbox").fetchone()[0] == 1
    con.close()


def test_cancelacion_masiva_del_viaje_cierra_todos_los_paquetes_no_terminales(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    con.execute(
        """UPDATE paquetes SET estado = 'pendiente', estado_pago_sena = 'pagada',
           pago_sena_id = 'pago-viaje' WHERE id = 'paquete-1'"""
    )
    con.execute(
        """UPDATE paquetes SET pago_sena_id = 'pago-aceptado'
           WHERE id = 'paquete-aceptado'"""
    )
    con.execute(
        """INSERT INTO pagos_sena_confirmados
           (id, pago_id, paquete_id, confirmado_en)
           VALUES
           ('ledger-1', 'pago-viaje', 'paquete-1', '2026-11-22T10:00:00+00:00'),
           ('ledger-aceptado', 'pago-aceptado', 'paquete-aceptado', '2026-11-22T11:00:00+00:00')"""
    )
    con.execute(
        """INSERT INTO pagos_sena_movimientos
           (pago_id, paquete_id, tipo, importe_centavos, moneda_codigo, registrado_en)
           VALUES
           ('pago-viaje', 'paquete-1', 'principal', 100000, 'ARS', '2026-11-22T10:00:00+00:00'),
           ('pago-aceptado', 'paquete-aceptado', 'principal', 100000, 'ARS', '2026-11-22T11:00:00+00:00')"""
    )
    con.commit()

    cancelados = persistencia.cancelar_pendientes_de_viaje(con, "viaje-1")
    con.commit()

    assert cancelados == [
        {"id": "paquete-1", "usuario_id": "usuario-1", "estado_pago_sena": "pagada"},
        {"id": "paquete-2", "usuario_id": "usuario-1", "estado_pago_sena": "pendiente"},
        {"id": "paquete-aceptado", "usuario_id": "usuario-1", "estado_pago_sena": "pagada"},
    ]
    estados = con.execute(
        "SELECT id, estado FROM paquetes ORDER BY id"
    ).fetchall()
    assert [tuple(fila) for fila in estados] == [
        ("paquete-1", "cancelado"),
        ("paquete-2", "cancelado"),
        ("paquete-aceptado", "cancelado"),
        ("paquete-cancelado", "cancelado"),
        ("paquete-entregado", "entregado"),
        ("paquete-rechazado", "rechazado"),
    ]
    pagos = con.execute(
        "SELECT pago_id, paquete_id FROM pagos_sena_confirmados ORDER BY paquete_id"
    ).fetchall()
    assert [tuple(fila) for fila in pagos] == [
        ("pago-viaje", "paquete-1"),
        ("pago-aceptado", "paquete-aceptado"),
    ]
    assert con.execute(
        "SELECT pago_sena_id FROM paquetes WHERE id = 'paquete-1'"
    ).fetchone()[0] == "pago-viaje"
    assert con.execute(
        "SELECT pago_sena_id FROM paquetes WHERE id = 'paquete-aceptado'"
    ).fetchone()[0] == "pago-aceptado"
    avisos = con.execute(
        """SELECT referencia_id, tipo FROM notificaciones
           ORDER BY referencia_id"""
    ).fetchall()
    assert [tuple(aviso) for aviso in avisos] == [
        ("paquete-1", "sena_paquete_reintegro_pendiente"),
        ("paquete-aceptado", "sena_paquete_reintegro_pendiente"),
    ]
    reintegros = con.execute(
        """SELECT pago_id, paquete_id, motivo, estado, moneda_codigo
           FROM pagos_sena_reintegros ORDER BY paquete_id"""
    ).fetchall()
    assert [tuple(fila) for fila in reintegros] == [
        ("pago-viaje", "paquete-1", "paquete_cancelado", "pendiente", "ARS"),
        ("pago-aceptado", "paquete-aceptado", "paquete_cancelado", "pendiente", "ARS"),
    ]
    con.close()

def test_pago_excedente_se_registra_sin_duplicar_y_conserva_pago_principal(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    monkeypatch.setattr(persistencia, "conexion", abrir)
    con.execute(
        """UPDATE paquetes SET estado_pago_sena = 'pagada',
           pago_sena_id = 'pago-principal' WHERE id = 'paquete-1'"""
    )
    con.execute(
        """INSERT INTO pagos_sena_confirmados
           (id, pago_id, paquete_id, confirmado_en)
           VALUES ('ledger-principal', 'pago-principal', 'paquete-1', '2026-11-22T10:00:00+00:00')"""
    )
    con.execute(
        """INSERT INTO pagos_sena_movimientos
           (pago_id, paquete_id, tipo, importe_centavos, moneda_codigo, registrado_en)
           VALUES ('pago-principal', 'paquete-1', 'principal', 100000, 'ARS', '2026-11-22T10:00:00+00:00')"""
    )
    con.commit()

    assert persistencia.registrar_pago_sena_excedente(
        "paquete-1", "pago-extra", 100000, "ARS",
    ) is True
    assert persistencia.registrar_pago_sena_excedente(
        "paquete-1", "pago-extra", 100000, "ARS",
    ) is True
    assert persistencia.registrar_pago_sena_excedente(
        "paquete-1", "pago-principal", 100000, "ARS",
    ) is False

    paquete = con.execute(
        "SELECT estado_pago_sena, pago_sena_id FROM paquetes WHERE id = 'paquete-1'"
    ).fetchone()
    excedentes = con.execute(
        """SELECT pago_id, paquete_id, importe_centavos, moneda_codigo, estado_conciliacion
           FROM pagos_sena_excedentes"""
    ).fetchall()
    assert tuple(paquete) == ("pagada", "pago-principal")
    assert [tuple(fila) for fila in excedentes] == [
        ("pago-extra", "paquete-1", 100000, "ARS", "reintegro_pendiente"),
    ]
    reintegros = con.execute(
        """SELECT pago_id, paquete_id, importe_centavos, moneda_codigo, motivo, estado
           FROM pagos_sena_reintegros"""
    ).fetchall()
    assert [tuple(fila) for fila in reintegros] == [
        ("pago-extra", "paquete-1", 100000, "ARS", "pago_excedente", "pendiente"),
    ]
    avisos = con.execute(
        """SELECT usuario_id, tipo, referencia_tipo, referencia_id
           FROM notificaciones"""
    ).fetchall()
    assert [tuple(fila) for fila in avisos] == [
        ("usuario-1", "sena_paquete_pago_excedente", "paquete", "paquete-1"),
    ]
    assert con.execute("SELECT COUNT(*) FROM notificaciones_outbox").fetchone()[0] == 1
    con.close()


def test_ledger_global_registra_tipo_importe_y_moneda_del_pago_principal(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    monkeypatch.setattr(repositorio, "conexion", abrir)

    assert repositorio.confirmar_sena_paquete("paquete-1", "pago-global-principal")
    movimiento = con.execute(
        "SELECT pago_id, paquete_id, tipo, importe_centavos, moneda_codigo, conflicto_integridad FROM pagos_sena_movimientos"
    ).fetchone()
    assert tuple(movimiento) == (
        "pago-global-principal", "paquete-1", "principal", 100000, "ARS", 0,
    )
    con.close()


def test_ledger_global_impide_reclasificar_id_principal_como_excedente(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    monkeypatch.setattr(persistencia, "conexion", abrir)
    con.execute(
        "UPDATE paquetes SET estado_pago_sena = 'pagada', pago_sena_id = 'otro-principal' WHERE id = 'paquete-2'"
    )
    # Simula la reserva global confirmada antes de que se haya escrito otro ledger.
    con.execute(
        """INSERT INTO pagos_sena_movimientos
           (pago_id, paquete_id, tipo, importe_centavos, moneda_codigo, registrado_en)
           VALUES ('pago-global', 'paquete-1', 'principal', 100000, 'ARS', '2026-11-22T10:00:00Z')"""
    )
    con.commit()

    assert not persistencia.registrar_pago_sena_excedente(
        "paquete-2", "pago-global", 100000, "ARS",
    )
    filas = con.execute(
        "SELECT pago_id, paquete_id, tipo FROM pagos_sena_movimientos ORDER BY pago_id"
    ).fetchall()
    assert [tuple(fila) for fila in filas] == [("pago-global", "paquete-1", "principal")]
    assert con.execute("SELECT COUNT(*) FROM pagos_sena_excedentes").fetchone()[0] == 0
    con.close()


def test_ledger_global_impide_promover_excedente_a_principal_de_otro_paquete(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    monkeypatch.setattr(repositorio, "conexion", abrir)
    con.execute(
        """INSERT INTO pagos_sena_movimientos
           (pago_id, paquete_id, tipo, importe_centavos, moneda_codigo, registrado_en)
           VALUES ('pago-extra-global', 'paquete-1', 'excedente', 25000, 'ARS', '2026-11-22T10:00:00Z')"""
    )
    con.commit()

    assert not repositorio.confirmar_sena_paquete("paquete-2", "pago-extra-global")
    movimiento = con.execute(
        "SELECT paquete_id, tipo, importe_centavos, moneda_codigo FROM pagos_sena_movimientos WHERE pago_id = 'pago-extra-global'"
    ).fetchone()
    assert tuple(movimiento) == ("paquete-1", "excedente", 25000, "ARS")
    assert con.execute(
        "SELECT COUNT(*) FROM pagos_sena_confirmados WHERE pago_id = 'pago-extra-global'"
    ).fetchone()[0] == 0
    con.close()


def test_repeticion_excedente_rechaza_cambio_de_importe_aunque_el_id_coincida(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    monkeypatch.setattr(persistencia, "conexion", abrir)
    con.execute(
        "UPDATE paquetes SET estado_pago_sena = 'pagada', pago_sena_id = 'pago-primario' WHERE id = 'paquete-1'"
    )
    con.commit()
    assert persistencia.registrar_pago_sena_excedente(
        "paquete-1", "pago-extra-monto", 25000, "ARS",
    )
    assert not persistencia.registrar_pago_sena_excedente(
        "paquete-1", "pago-extra-monto", 26000, "ARS",
    )
    assert con.execute(
        "SELECT importe_centavos FROM pagos_sena_movimientos WHERE pago_id = 'pago-extra-monto'"
    ).fetchone()[0] == 25000
    con.close()

def test_excedente_se_revierte_si_no_coincide_con_reintegro_ya_encolado(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    monkeypatch.setattr(persistencia, "conexion", abrir)
    con.execute(
        "UPDATE paquetes SET estado_pago_sena = 'pagada', pago_sena_id = 'pago-principal' WHERE id = 'paquete-1'"
    )
    con.execute(
        """INSERT INTO pagos_sena_confirmados
           (id, pago_id, paquete_id, confirmado_en)
           VALUES ('ledger-principal', 'pago-principal', 'paquete-1', '2026-11-22T10:00:00Z')"""
    )
    con.execute(
        """INSERT INTO pagos_sena_reintegros
           (id, pago_id, paquete_id, importe_centavos, moneda_codigo, motivo, estado, registrado_en)
           VALUES ('reintegro-previo', 'pago-extra-conflictivo', 'paquete-1',
                   99000, 'ARS', 'pago_excedente', 'requiere_revision', '2026-11-22T10:00:00Z')"""
    )
    con.commit()

    assert not persistencia.registrar_pago_sena_excedente(
        "paquete-1", "pago-extra-conflictivo", 100000, "ARS",
    )
    assert con.execute(
        "SELECT COUNT(*) FROM pagos_sena_excedentes WHERE pago_id = 'pago-extra-conflictivo'"
    ).fetchone()[0] == 0
    assert con.execute(
        "SELECT COUNT(*) FROM pagos_sena_movimientos WHERE pago_id = 'pago-extra-conflictivo'"
    ).fetchone()[0] == 0
    reintegro = con.execute(
        "SELECT importe_centavos, estado FROM pagos_sena_reintegros WHERE pago_id = 'pago-extra-conflictivo'"
    ).fetchone()
    assert tuple(reintegro) == (99000, "requiere_revision")
    con.close()

def test_pago_excedente_debe_respetar_moneda_historica_del_paquete(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    monkeypatch.setattr(persistencia, "conexion", abrir)
    con.execute(
        """UPDATE paquetes SET estado_pago_sena = 'pagada',
           pago_sena_id = 'pago-principal', moneda_sena_codigo = 'ARS'
           WHERE id = 'paquete-1'"""
    )
    con.commit()

    assert not persistencia.registrar_pago_sena_excedente(
        "paquete-1", "pago-extra-usd", 100000, "USD",
    )
    assert con.execute(
        "SELECT COUNT(*) FROM pagos_sena_excedentes"
    ).fetchone()[0] == 0
    assert con.execute(
        "SELECT COUNT(*) FROM pagos_sena_reintegros"
    ).fetchone()[0] == 0
    con.close()


def test_reintegro_idempotente_rechaza_mismo_pago_con_importe_o_moneda_distintos(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    con.execute(
        """INSERT INTO pagos_sena_movimientos
           (pago_id, paquete_id, tipo, importe_centavos, moneda_codigo, registrado_en)
           VALUES ('pago-existente', 'paquete-1', 'principal', 100000, 'ARS',
                   '2026-11-23T09:59:00Z')"""
    )
    con.execute(
        """INSERT INTO pagos_sena_reintegros
           (id, pago_id, paquete_id, importe_centavos, moneda_codigo,
            motivo, estado, registrado_en)
           VALUES
           ('r1', 'pago-existente', 'paquete-1', 100000, 'ARS',
            'paquete_cancelado', 'pendiente', '2026-11-23T10:00:00Z')"""
    )
    con.commit()

    assert persistencia._registrar_reintegro_sena(
        con, {"id": "paquete-1"}, "paquete_cancelado",
        importe_centavos=100000, pago_id="pago-existente", moneda_codigo="ARS",
    )
    assert not persistencia._registrar_reintegro_sena(
        con, {"id": "paquete-1"}, "paquete_cancelado",
        importe_centavos=99000, pago_id="pago-existente", moneda_codigo="ARS",
    )
    assert not persistencia._registrar_reintegro_sena(
        con, {"id": "paquete-1"}, "paquete_cancelado",
        importe_centavos=100000, pago_id="pago-existente", moneda_codigo="USD",
    )
    assert con.execute(
        "SELECT COUNT(*) FROM pagos_sena_reintegros WHERE pago_id = 'pago-existente'"
    ).fetchone()[0] == 1
    con.close()


def test_pago_excedente_no_se_puede_promover_a_pago_principal(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    monkeypatch.setattr(repositorio, "conexion", abrir)
    monkeypatch.setattr(persistencia, "conexion", abrir)
    con.execute(
        """UPDATE paquetes SET estado_pago_sena = 'pagada',
           pago_sena_id = 'pago-principal' WHERE id = 'paquete-1'"""
    )
    con.execute(
        """INSERT INTO pagos_sena_confirmados
           (id, pago_id, paquete_id, confirmado_en)
           VALUES ('ledger-principal', 'pago-principal', 'paquete-1', '2026-11-22T10:00:00+00:00')"""
    )
    con.commit()

    assert persistencia.registrar_pago_sena_excedente(
        "paquete-1", "pago-extra", 100000, "ARS",
    )
    assert not repositorio.confirmar_sena_paquete("paquete-2", "pago-extra")
    assert not persistencia.registrar_pago_sena_excedente(
        "paquete-2", "pago-principal", 100000, "ARS",
    )
    assert con.execute(
        "SELECT COUNT(*) FROM pagos_sena_excedentes"
    ).fetchone()[0] == 1
    assert con.execute(
        "SELECT COUNT(*) FROM pagos_sena_confirmados WHERE pago_id = 'pago-extra'"
    ).fetchone()[0] == 0
    con.close()


def test_confirmacion_y_cancelacion_comparten_el_bloqueo_por_paquete(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    bloqueos = []
    monkeypatch.setattr(
        persistencia, "bloquear_recurso",
        lambda conexion, recurso: bloqueos.append(recurso),
    )

    assert repositorio.confirmar_sena_paquete("paquete-1", "pago-lock")
    assert persistencia.cancelar_paquete("usuario-1", "paquete-1")

    assert bloqueos == ["paquete:paquete-1", "paquete:paquete-1"]
    con.close()


def test_pago_sin_identificador_no_se_confirma(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    monkeypatch.setattr(repositorio, "conexion", abrir)

    assert not repositorio.confirmar_sena_paquete("paquete-1", "  ")
    assert con.execute(
        "SELECT estado_pago_sena FROM paquetes WHERE id = 'paquete-1'"
    ).fetchone()[0] == "pendiente"
    con.close()



def test_preferencia_checkout_no_se_guarda_si_el_paquete_fue_cancelado(monkeypatch):
    from modulos.pagos.persistencia import paquetes as persistencia

    con, abrir = _conexion_con_paquetes(monkeypatch)
    monkeypatch.setattr(persistencia, "conexion", abrir)

    assert persistencia.guardar_preferencia_sena("paquete-1", "pref-activa") is True
    assert persistencia.guardar_preferencia_sena("paquete-cancelado", "pref-cancelada") is False

    activa = con.execute(
        "SELECT preferencia_pago_sena FROM paquetes WHERE id = 'paquete-1'"
    ).fetchone()
    cancelada = con.execute(
        "SELECT preferencia_pago_sena FROM paquetes WHERE id = 'paquete-cancelado'"
    ).fetchone()

    assert activa["preferencia_pago_sena"] == "pref-activa"
    assert cancelada["preferencia_pago_sena"] is None
    assert persistencia.preferencia_sena_pertenece_a_paquete(
        "paquete-1", "pref-activa",
    ) is True
    assert persistencia.preferencia_sena_pertenece_a_paquete(
        "paquete-cancelado", "pref-cancelada",
    ) is False
    con.close()


def test_historial_de_preferencias_conserva_checkout_anterior_y_evita_reasignaciones(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    monkeypatch.setattr(persistencia, "conexion", abrir)

    assert persistencia.guardar_preferencia_sena(
        "paquete-1", "pref-anterior",
    ) is True
    assert persistencia.guardar_preferencia_sena(
        "paquete-1", "pref-actual",
    ) is True

    assert persistencia.preferencia_sena_pertenece_a_paquete(
        "paquete-1", "pref-anterior",
    ) is True
    assert persistencia.preferencia_sena_pertenece_a_paquete(
        "paquete-1", "pref-actual",
    ) is True
    assert persistencia.preferencia_sena_pertenece_a_paquete(
        "paquete-2", "pref-anterior",
    ) is False

    try:
        persistencia.guardar_preferencia_sena(
            "paquete-2", "pref-anterior",
        )
        raise AssertionError("Una preferencia no puede reasignarse a otro paquete.")
    except RuntimeError as error:
        assert "otro paquete" in str(error)

    actual = con.execute(
        "SELECT preferencia_pago_sena FROM paquetes WHERE id = 'paquete-2'"
    ).fetchone()
    assert actual["preferencia_pago_sena"] is None
    historial = con.execute(
        """SELECT preferencia_id FROM pagos_sena_preferencias
           WHERE paquete_id = 'paquete-1' ORDER BY preferencia_id"""
    ).fetchall()
    assert [fila["preferencia_id"] for fila in historial] == [
        "pref-actual", "pref-anterior",
    ]
    con.close()


def test_preferencia_checkout_no_se_guarda_si_la_sena_ya_fue_pagada(monkeypatch):
    from modulos.pagos.persistencia import paquetes as persistencia

    con, abrir = _conexion_con_paquetes(monkeypatch)
    monkeypatch.setattr(persistencia, "conexion", abrir)
    con.execute(
        "UPDATE paquetes SET estado_pago_sena = 'pagada' WHERE id = 'paquete-1'"
    )
    con.commit()

    assert persistencia.guardar_preferencia_sena("paquete-1", "pref-tardia") is False
    fila = con.execute(
        "SELECT preferencia_pago_sena FROM paquetes WHERE id = 'paquete-1'"
    ).fetchone()
    assert fila["preferencia_pago_sena"] is None
    con.close()


def test_migracion_registra_pagos_historicos_confirmados():
    """La migración conserva la trazabilidad de señas pagadas previamente."""
    from compartido.esquemas.pagos import crear_tablas_pagos

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE usuarios (google_id TEXT PRIMARY KEY);
        INSERT INTO usuarios (google_id) VALUES ('usuario-1');
        CREATE TABLE paquetes (
            id TEXT PRIMARY KEY,
            usuario_id TEXT NOT NULL REFERENCES usuarios(google_id),
            viaje_id TEXT NOT NULL,
            viaje_resumen TEXT NOT NULL,
            descripcion TEXT NOT NULL,
            tamano TEXT NOT NULL,
            peso_kg REAL NOT NULL,
            destinatario TEXT NOT NULL,
            telefono_dest TEXT NOT NULL,
            estado TEXT NOT NULL,
            creado INTEGER NOT NULL,
            sena_seguridad REAL NOT NULL,
            estado_pago_sena TEXT NOT NULL,
            metodo_pago_sena TEXT,
            preferencia_pago_sena TEXT,
            pago_sena_id TEXT,
            sena_pagada_en TEXT
        );
        INSERT INTO paquetes (
            id, usuario_id, viaje_id, viaje_resumen, descripcion, tamano,
            peso_kg, destinatario, telefono_dest, estado, creado,
            sena_seguridad, estado_pago_sena, metodo_pago_sena,
            pago_sena_id, sena_pagada_en, preferencia_pago_sena
        ) VALUES (
            'paquete-historico', 'usuario-1', 'viaje-1', 'Origen - Destino',
            'Libros', 'chico', 1, 'Destinatario', '123', 'pendiente',
            1790000000, 1000, 'pagada', 'mercadopago',
            'pago-historico', '2026-11-01T10:00:00+00:00', 'pref-historica'
        );
        """
    )

    crear_tablas_pagos(con)

    fila = con.execute(
        """SELECT pago_id, paquete_id, confirmado_en
           FROM pagos_sena_confirmados WHERE pago_id = 'pago-historico'"""
    ).fetchone()
    assert tuple(fila) == (
        "pago-historico",
        "paquete-historico",
        "2026-11-01T10:00:00+00:00",
    )
    preferencia_historica = con.execute(
        """SELECT preferencia_id, paquete_id
           FROM pagos_sena_preferencias
           WHERE preferencia_id = 'pref-historica'"""
    ).fetchone()
    assert tuple(preferencia_historica) == ("pref-historica", "paquete-historico")
    crear_tablas_pagos(con)
    assert con.execute(
        "SELECT COUNT(*) FROM pagos_sena_preferencias WHERE preferencia_id = 'pref-historica'"
    ).fetchone()[0] == 1
    movimiento = con.execute(
        """SELECT pago_id, paquete_id, tipo, importe_centavos,
                  moneda_codigo, conflicto_integridad
           FROM pagos_sena_movimientos WHERE pago_id = 'pago-historico'"""
    ).fetchone()
    assert tuple(movimiento) == (
        "pago-historico", "paquete-historico", "principal", 100000, "ARS", 0,
    )
    con.close()



def test_migracion_aisla_ids_historicos_duplicados_y_exige_revision_manual():
    from compartido.esquemas.pagos import crear_tablas_pagos

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE usuarios (google_id TEXT PRIMARY KEY);
        INSERT INTO usuarios VALUES ('usuario-1');
        CREATE TABLE paquetes (
            id TEXT PRIMARY KEY, usuario_id TEXT NOT NULL REFERENCES usuarios(google_id),
            viaje_id TEXT NOT NULL, viaje_resumen TEXT NOT NULL, descripcion TEXT NOT NULL,
            tamano TEXT NOT NULL, peso_kg REAL NOT NULL, destinatario TEXT NOT NULL,
            telefono_dest TEXT NOT NULL, estado TEXT NOT NULL, creado INTEGER NOT NULL,
            sena_seguridad REAL NOT NULL, estado_pago_sena TEXT NOT NULL,
            metodo_pago_sena TEXT, preferencia_pago_sena TEXT, pago_sena_id TEXT,
            sena_pagada_en TEXT
        );
        INSERT INTO paquetes VALUES
            ('paquete-principal', 'usuario-1', 'viaje-1', 'Origen - Destino',
             'Libros', 'chico', 1, 'Ana', '123', 'pendiente', 1790000000,
             1000, 'pagada', 'mercadopago', NULL, 'pago-colisionado',
             '2026-11-01T10:00:00+00:00'),
            ('paquete-excedente', 'usuario-1', 'viaje-2', 'Origen - Destino',
             'Caja', 'chico', 1, 'Juan', '123', 'pendiente', 1790000001,
             1000, 'pagada', 'mercadopago', NULL, 'otro-principal',
             '2026-11-01T11:00:00+00:00');
        CREATE TABLE pagos_sena_excedentes (
            id TEXT PRIMARY KEY, pago_id TEXT NOT NULL UNIQUE,
            paquete_id TEXT NOT NULL REFERENCES paquetes(id),
            importe_centavos INTEGER NOT NULL, moneda_codigo TEXT NOT NULL,
            estado_conciliacion TEXT NOT NULL DEFAULT 'reintegro_pendiente',
            registrado_en TEXT NOT NULL
        );
        INSERT INTO pagos_sena_excedentes VALUES
            ('excedente-legacy', 'pago-colisionado', 'paquete-excedente',
             100000, 'ARS', 'reintegro_pendiente', '2026-11-01T11:01:00+00:00');
        """
    )

    crear_tablas_pagos(con)

    movimiento = con.execute(
        """SELECT pago_id, paquete_id, tipo, importe_centavos,
                  moneda_codigo, conflicto_integridad
           FROM pagos_sena_movimientos WHERE pago_id = 'pago-colisionado'"""
    ).fetchone()
    assert tuple(movimiento) == (
        "pago-colisionado", "paquete-principal", "principal", 100000, "ARS", 1,
    )

    reintegro = con.execute(
        """SELECT paquete_id, motivo, estado, estado_proveedor
           FROM pagos_sena_reintegros WHERE pago_id = 'pago-colisionado'"""
    ).fetchone()
    assert tuple(reintegro) == (
        "paquete-excedente", "pago_excedente", "requiere_revision", "conflicto_id_pago",
    )

    historial = con.execute(
        """SELECT accion, estado_nuevo FROM historial_reintegros_sena
           WHERE reintegro_id = (
               SELECT id FROM pagos_sena_reintegros WHERE pago_id = 'pago-colisionado'
           ) AND accion = 'conflicto_id_pago'"""
    ).fetchone()
    assert tuple(historial) == ("conflicto_id_pago", "requiere_revision")

    # Ejecutar nuevamente la migración no duplica movimientos ni eventos.
    crear_tablas_pagos(con)
    assert con.execute(
        "SELECT COUNT(*) FROM pagos_sena_movimientos WHERE pago_id = 'pago-colisionado'"
    ).fetchone()[0] == 1
    assert con.execute(
        """SELECT COUNT(*) FROM historial_reintegros_sena
           WHERE accion = 'conflicto_id_pago'"""
    ).fetchone()[0] == 1
    con.close()


def test_checkout_lease_es_exclusivo_y_se_persiste_con_el_token_propietario(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    monkeypatch.setattr(repositorio, "conexion", abrir)

    assert persistencia.reservar_checkout_sena(
        "paquete-1", "token-propio", 100, 220,
    ) is True
    assert persistencia.reservar_checkout_sena(
        "paquete-1", "token-concurrente", 101, 221,
    ) is False
    assert persistencia.guardar_preferencia_sena(
        "paquete-1", "pref-ajena", "token-concurrente",
    ) is False
    assert persistencia.guardar_preferencia_sena(
        "paquete-1", "pref-propia", "token-propio",
    ) is True

    fila = con.execute(
        """SELECT preferencia_pago_sena, checkout_sena_token,
                  checkout_sena_lease_hasta
           FROM paquetes WHERE id = 'paquete-1'"""
    ).fetchone()
    assert tuple(fila) == ("pref-propia", None, 0)
    con.close()


def test_checkout_lease_expirado_puede_ser_reemplazado_sin_liberar_el_nuevo(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    monkeypatch.setattr(repositorio, "conexion", abrir)

    assert persistencia.reservar_checkout_sena(
        "paquete-1", "token-vencido", 100, 200,
    ) is True
    assert persistencia.reservar_checkout_sena(
        "paquete-1", "token-nuevo", 201, 321,
    ) is True

    assert persistencia.liberar_checkout_sena(
        "paquete-1", "token-vencido",
    ) is False
    fila = con.execute(
        """SELECT checkout_sena_token, checkout_sena_lease_hasta
           FROM paquetes WHERE id = 'paquete-1'"""
    ).fetchone()
    assert tuple(fila) == ("token-nuevo", 321)
    con.close()


def test_lookup_pago_ya_registrado_ignora_movimientos_en_conflicto(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    monkeypatch.setattr(persistencia, "conexion", abrir)
    con.execute(
        """INSERT INTO pagos_sena_movimientos
           (pago_id, paquete_id, tipo, importe_centavos, moneda_codigo,
            registrado_en, conflicto_integridad)
           VALUES
           ('pago-integro', 'paquete-1', 'principal', 100000, 'ARS',
            '2026-11-24T10:00:00Z', 0),
           ('pago-en-cuarentena', 'paquete-2', 'principal', 100000, 'ARS',
            '2026-11-24T10:01:00Z', 1)"""
    )
    con.commit()

    assert persistencia.pago_sena_ya_registrado("pago-integro") is True
    assert persistencia.pago_sena_ya_registrado("pago-en-cuarentena") is False
    assert persistencia.pago_sena_ya_registrado("  ") is False
    con.close()





def test_cancelacion_pagada_se_revierte_si_no_puede_encolar_el_reintegro(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    con.execute(
        """UPDATE paquetes SET estado = 'pendiente', estado_pago_sena = 'pagada',
           pago_sena_id = 'pago-previo' WHERE id = 'paquete-1'"""
    )
    con.execute(
        """INSERT INTO pagos_sena_confirmados
           (id, pago_id, paquete_id, confirmado_en)
           VALUES ('ledger-previo', 'pago-previo', 'paquete-1', '2026-11-22T10:00:00Z')"""
    )
    con.execute(
        """INSERT INTO pagos_sena_movimientos
           (pago_id, paquete_id, tipo, importe_centavos, moneda_codigo, registrado_en)
           VALUES ('pago-previo', 'paquete-1', 'principal', 100000, 'ARS', '2026-11-22T10:00:00Z')"""
    )
    con.commit()
    monkeypatch.setattr(persistencia, "_registrar_reintegro_sena", lambda *_args, **_kwargs: False)

    try:
        with abrir():
            persistencia.cancelar_paquete_en_transaccion(con, "usuario-1", "paquete-1")
        raise AssertionError("La cancelación debía fallar si no podía encolar el reintegro.")
    except RuntimeError as error:
        assert "reintegro" in str(error)

    assert con.execute(
        "SELECT estado FROM paquetes WHERE id = 'paquete-1'"
    ).fetchone()[0] == "pendiente"
    assert con.execute("SELECT COUNT(*) FROM pagos_sena_reintegros").fetchone()[0] == 0
    assert con.execute("SELECT COUNT(*) FROM notificaciones").fetchone()[0] == 0
    con.close()


def test_cancelacion_masiva_se_revierte_si_no_puede_encolar_un_reintegro(monkeypatch):
    con, abrir = _conexion_con_paquetes(monkeypatch)
    con.execute(
        """UPDATE paquetes SET estado = 'pendiente', estado_pago_sena = 'pagada',
           pago_sena_id = 'pago-viaje' WHERE id = 'paquete-1'"""
    )
    con.execute(
        """INSERT INTO pagos_sena_confirmados
           (id, pago_id, paquete_id, confirmado_en)
           VALUES ('ledger-viaje', 'pago-viaje', 'paquete-1', '2026-11-22T10:00:00Z')"""
    )
    con.execute(
        """INSERT INTO pagos_sena_movimientos
           (pago_id, paquete_id, tipo, importe_centavos, moneda_codigo, registrado_en)
           VALUES ('pago-viaje', 'paquete-1', 'principal', 100000, 'ARS', '2026-11-22T10:00:00Z')"""
    )
    con.commit()
    monkeypatch.setattr(persistencia, "_registrar_reintegro_sena", lambda *_args, **_kwargs: False)

    try:
        with abrir():
            persistencia.cancelar_pendientes_de_viaje(con, "viaje-1")
        raise AssertionError("La cancelación del viaje debía revertirse si fallaba un reintegro.")
    except RuntimeError as error:
        assert "reintegro" in str(error)

    assert con.execute(
        "SELECT estado FROM paquetes WHERE id = 'paquete-1'"
    ).fetchone()[0] == "pendiente"
    assert con.execute(
        "SELECT COUNT(*) FROM notificaciones"
    ).fetchone()[0] == 0
    con.close()

def test_fallo_al_persistir_notificacion_revierte_confirmacion_financiera(monkeypatch):
    con, _abrir = _conexion_con_paquetes(monkeypatch)

    def fallar_notificacion(*_args, **_kwargs):
        raise RuntimeError("No se pudo guardar la notificación.")

    monkeypatch.setattr(persistencia, "notificar", fallar_notificacion)

    try:
        persistencia.confirmar_sena_paquete("paquete-1", "pago-sin-aviso")
        raise AssertionError("La confirmación debía revertirse si falla la notificación.")
    except RuntimeError as error:
        assert "notificación" in str(error)

    paquete = con.execute(
        "SELECT estado, estado_pago_sena, pago_sena_id FROM paquetes WHERE id = 'paquete-1'"
    ).fetchone()
    assert tuple(paquete) == ("pendiente_pago", "pendiente", None)
    assert con.execute("SELECT COUNT(*) FROM pagos_sena_confirmados").fetchone()[0] == 0
    assert con.execute("SELECT COUNT(*) FROM pagos_sena_movimientos").fetchone()[0] == 0
    assert con.execute("SELECT COUNT(*) FROM notificaciones").fetchone()[0] == 0
    assert con.execute("SELECT COUNT(*) FROM notificaciones_outbox").fetchone()[0] == 0
    con.close()
