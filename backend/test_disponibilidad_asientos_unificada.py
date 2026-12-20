# Archivo: backend/test_disponibilidad_asientos_unificada.py
"""Regresiones del ciclo de disponibilidad de plazas de un viaje."""
from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager

from modulos.viajes.asientos import generar_layout_asientos
from modulos.viajes.casos_uso import solicitudes
from modulos.viajes.estado_asientos import sincronizar_disponibilidad_viaje
from modulos.viajes.persistencia import solicitudes as repositorio


def _conexion():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    layout = generar_layout_asientos(1, "Sedán")
    asiento_id = next(
        item["id"] for item in layout if item["rol"] == "pasajero"
    )
    con.executescript(
        """
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY, conductor_id TEXT NOT NULL, estado TEXT NOT NULL,
            fecha_salida TEXT NOT NULL, origen TEXT NOT NULL, destino TEXT NOT NULL,
            asientos_totales INTEGER NOT NULL, asientos_disponibles INTEGER NOT NULL,
            layout_asientos TEXT, asientos_no_disponibles TEXT,
            asientos_ocupados_conductor TEXT, tipo_vehiculo TEXT,
            vehiculo_marca_modelo_snapshot TEXT
        );
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY, viaje_id TEXT NOT NULL, pasajero_id TEXT NOT NULL,
            cantidad_asientos INTEGER NOT NULL, asientos_ids TEXT,
            propuesta_cantidad_asientos INTEGER, propuesta_asientos_ids TEXT,
            propuesta_vencimiento TEXT, estado TEXT NOT NULL,
            creado TEXT NOT NULL, actualizado TEXT
        );
        CREATE TABLE solicitudes_asientos_activos (
            viaje_id TEXT NOT NULL, solicitud_id TEXT NOT NULL, asiento_id TEXT NOT NULL,
            PRIMARY KEY (viaje_id, asiento_id), UNIQUE (solicitud_id, asiento_id)
        );
        CREATE TABLE solicitudes_identidades_activas (
            solicitud_id TEXT NOT NULL, identidad_hash TEXT NOT NULL,
            PRIMARY KEY (solicitud_id, identidad_hash)
        );
        """
    )
    con.execute(
        """INSERT INTO viajes (
            id, conductor_id, estado, fecha_salida, origen, destino,
            asientos_totales, asientos_disponibles, layout_asientos,
            asientos_no_disponibles, asientos_ocupados_conductor,
            tipo_vehiculo, vehiculo_marca_modelo_snapshot
        ) VALUES (?, ?, 'publicado', '2099-01-01T10:00:00+00:00',
                  'Origen', 'Destino', 1, 1, ?, '[]', '[]', 'auto', 'Sedán')""",
        ("viaje-1", "conductor-1", json.dumps(layout, ensure_ascii=False)),
    )
    return con, asiento_id


def _crear_reserva(con, asiento_id, estado="pendiente"):
    con.execute(
        """INSERT INTO solicitudes_reserva (
            id, viaje_id, pasajero_id, cantidad_asientos, asientos_ids,
            estado, creado, actualizado
        ) VALUES ('reserva-1', 'viaje-1', 'pasajero-1', 1, ?, ?, 'ahora', 'ahora')""",
        (json.dumps([asiento_id]), estado),
    )
    repositorio.registrar_asientos_activos(
        con, "viaje-1", "reserva-1", [asiento_id],
    )


def _decision(con, accion):
    fila = repositorio.buscar_para_decision(con, "reserva-1")
    return solicitudes._guardar_decision(
        con, "reserva-1", accion, {"google_id": "conductor-1"}, fila,
        repositorio_solicitudes=repositorio,
        reloj=lambda: "despues",
        notificar_usuario=lambda *_args: None,
        registrar=lambda *_args: None,
    )


def test_aceptar_no_descuenta_por_segunda_vez_la_plaza_pendiente():
    con, asiento_id = _conexion()
    _crear_reserva(con, asiento_id)

    assert sincronizar_disponibilidad_viaje(con, "viaje-1") == 0
    viaje = con.execute(
        "SELECT estado, asientos_disponibles FROM viajes WHERE id = 'viaje-1'"
    ).fetchone()
    assert (viaje["estado"], viaje["asientos_disponibles"]) == ("completo", 0)

    fila = repositorio.buscar_para_decision(con, "reserva-1")
    assert solicitudes._validar_decision(
        fila, "reserva-1", "aceptar", "conductor-1",
    ) is None
    resultado = _decision(con, "aceptar")

    viaje = con.execute(
        "SELECT estado, asientos_disponibles FROM viajes WHERE id = 'viaje-1'"
    ).fetchone()
    assert resultado["ok"] is True
    assert viaje["estado"] == "completo"
    assert viaje["asientos_disponibles"] == 0
    con.close()


def test_rechazar_libera_la_plaza_y_reabre_el_viaje():
    con, asiento_id = _conexion()
    _crear_reserva(con, asiento_id)
    sincronizar_disponibilidad_viaje(con, "viaje-1")

    resultado = _decision(con, "rechazar")
    viaje = con.execute(
        "SELECT estado, asientos_disponibles FROM viajes WHERE id = 'viaje-1'"
    ).fetchone()

    assert resultado["ok"] is True
    assert viaje["estado"] == "publicado"
    assert viaje["asientos_disponibles"] == 1
    assert con.execute(
        "SELECT COUNT(*) FROM solicitudes_asientos_activos"
    ).fetchone()[0] == 0
    con.close()


def test_cancelar_reserva_pendiente_o_aceptada_recalcula_disponibilidad():
    for estado_inicial in ("pendiente", "aceptada"):
        con, asiento_id = _conexion()
        _crear_reserva(con, asiento_id, estado_inicial)
        sincronizar_disponibilidad_viaje(con, "viaje-1")

        @contextmanager
        def abrir_conexion():
            yield con

        gestor = solicitudes.GestorCancelacionSolicitud(
            abrir_conexion=abrir_conexion,
            bloquear=lambda *_args: None,
            notificar_usuario=lambda *_args: None,
            registrar=lambda *_args: None,
            reloj=lambda: "cancelado",
        )
        resultado = gestor.ejecutar(
            "reserva-1", {"google_id": "pasajero-1"},
        )
        viaje = con.execute(
            "SELECT estado, asientos_disponibles FROM viajes WHERE id = 'viaje-1'"
        ).fetchone()

        assert resultado == {"ok": True, "estado": "cancelada"}
        assert viaje["estado"] == "publicado"
        assert viaje["asientos_disponibles"] == 1
        assert con.execute(
            "SELECT COUNT(*) FROM solicitudes_asientos_activos"
        ).fetchone()[0] == 0
        con.close()



def test_no_se_puede_aceptar_una_reserva_sin_todos_los_asientos_asignados():
    """Una reserva reparada sin plazas completas nunca debe aceptarse."""
    filas_incompletas = (
        None,
        "[]",
        '["seat-1"]',
        '["seat-1", "seat-1"]',
        "no-es-json",
    )
    for asientos_ids in filas_incompletas:
        fila = {
            "id": "reserva-incompleta",
            "estado": "pendiente",
            "conductor_id": "conductor-1",
            "estado_viaje": "publicado",
            "fecha_salida": "2099-01-01T10:00:00+00:00",
            "cantidad_asientos": 2,
            "asientos_ids": asientos_ids,
        }
        resultado = solicitudes._validar_decision(
            fila, "reserva-incompleta", "aceptar", "conductor-1",
        )

        assert resultado is not None
        assert resultado["ok"] is False
        assert "asientos" in resultado["motivo"].lower()


def test_reserva_incompleta_sigue_pudiendo_rechazarse():
    """El bloqueo protege la aceptación, no impide cerrar una reserva defectuosa."""
    fila = {
        "id": "reserva-incompleta",
        "estado": "pendiente",
        "conductor_id": "conductor-1",
        "estado_viaje": "publicado",
        "fecha_salida": "2099-01-01T10:00:00+00:00",
        "cantidad_asientos": 2,
        "asientos_ids": "[]",
    }

    assert solicitudes._validar_decision(
        fila, "reserva-incompleta", "rechazar", "conductor-1",
    ) is None



def test_decision_no_actualiza_reserva_si_la_reconciliacion_no_asigno_todas_las_plazas():
    """El caso de uso no confirma ni notifica una aceptación incompleta."""
    con, asiento_id = _conexion()
    _crear_reserva(con, asiento_id)
    con.execute(
        """UPDATE solicitudes_reserva
           SET cantidad_asientos = 2, asientos_ids = '[]'
           WHERE id = 'reserva-1'"""
    )
    con.execute(
        "DELETE FROM solicitudes_asientos_activos WHERE solicitud_id = 'reserva-1'"
    )
    efectos = []

    resultado = solicitudes._decidir_una(
        con,
        "reserva-1",
        "aceptar",
        {"google_id": "conductor-1"},
        repositorio_solicitudes=repositorio,
        reloj=lambda: "nunca-debe-guardar",
        notificar_usuario=lambda *args: efectos.append(("notificacion", args)),
        registrar=lambda *args: efectos.append(("actividad", args)),
    )

    reserva = repositorio.obtener_por_id(con, "reserva-1")
    assert resultado["ok"] is False
    assert "asientos" in resultado["motivo"].lower()
    assert reserva["estado"] == "pendiente"
    assert reserva["actualizado"] == "ahora"
    assert efectos == []
    assert con.execute(
        "SELECT COUNT(*) FROM solicitudes_asientos_activos"
    ).fetchone()[0] == 0
    con.close()
