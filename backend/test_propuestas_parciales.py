# Archivo: backend/test_propuestas_parciales.py
"""Pruebas transaccionales de ofertas parciales en reservas grupales."""

from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager

from modulos.viajes.casos_uso import propuestas_parciales as propuestas
from modulos.viajes.casos_uso import solicitudes as decisiones
from modulos.viajes.modelos import (
    PropuestaParcialSolicitudBody,
    RespuestaPropuestaParcialBody,
)
from modulos.viajes.persistencia import solicitudes as repositorio
from modulos.viajes.casos_uso import solicitudes_creacion as reglas


AHORA = "2026-12-20T10:00:00Z"
SALIDA = "2099-01-01T10:00:00Z"


def _conexion():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY,
            conductor_id TEXT NOT NULL,
            estado TEXT NOT NULL,
            asientos_disponibles INTEGER NOT NULL,
            fecha_salida TEXT NOT NULL,
            origen TEXT NOT NULL,
            destino TEXT NOT NULL
        );

        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY,
            viaje_id TEXT NOT NULL,
            pasajero_id TEXT NOT NULL,
            cantidad_asientos INTEGER NOT NULL,
            estado TEXT NOT NULL,
            asientos_ids TEXT,
            pasajeros_json TEXT,
            creado TEXT NOT NULL,
            actualizado TEXT NOT NULL,
            propuesta_cantidad_asientos INTEGER,
            propuesta_asientos_ids TEXT,
            propuesta_vencimiento TEXT,
            motivo_cancelacion TEXT,
            cancelada_por TEXT
        );

        CREATE TABLE solicitudes_asientos_activos (
            viaje_id TEXT NOT NULL,
            solicitud_id TEXT NOT NULL,
            asiento_id TEXT NOT NULL,
            PRIMARY KEY (viaje_id, asiento_id),
            UNIQUE (solicitud_id, asiento_id)
        );

        CREATE TABLE solicitudes_identidades_activas (
            solicitud_id TEXT NOT NULL,
            identidad_hash TEXT NOT NULL,
            PRIMARY KEY (solicitud_id, identidad_hash)
        );

        INSERT INTO viajes (
            id, conductor_id, estado, asientos_disponibles,
            fecha_salida, origen, destino
        ) VALUES (
            'viaje-1', 'conductor-1', 'publicado', 0,
            '2099-01-01T10:00:00Z', 'Córdoba', 'Villa María'
        );
        """
    )

    pasajeros = [
        {"usuario_id": f"pasajero-{i}", "nombre_completo": f"Pasajero {i}"}
        for i in range(1, 5)
    ]
    asientos = [f"seat-{i}" for i in range(1, 5)]

    con.execute(
        """INSERT INTO solicitudes_reserva (
            id, viaje_id, pasajero_id, cantidad_asientos,
            estado, asientos_ids, pasajeros_json, creado, actualizado
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            "solicitud-1",
            "viaje-1",
            "organizador-1",
            4,
            "pendiente",
            json.dumps(asientos),
            json.dumps(pasajeros, ensure_ascii=False),
            AHORA,
            AHORA,
        ),
    )

    con.executemany(
        """INSERT INTO solicitudes_asientos_activos
           (viaje_id, solicitud_id, asiento_id) VALUES (?, ?, ?)""",
        [("viaje-1", "solicitud-1", asiento) for asiento in asientos],
    )

    con.executemany(
        """INSERT INTO solicitudes_identidades_activas
           (solicitud_id, identidad_hash) VALUES (?, ?)""",
        [
            ("solicitud-1", f"hash:{pasajero['usuario_id']}")
            for pasajero in pasajeros
        ],
    )

    con.commit()
    return con


def _preparar(monkeypatch):
    con = _conexion()
    notificaciones = []
    actividades = []
    bloqueos = []

    @contextmanager
    def abrir_conexion():
        with con:
            yield con

    def bloquear(_con, recurso):
        bloqueos.append(recurso)

    def hash_pasajeros(pasajeros):
        return sorted({
            f"hash:{pasajero['usuario_id']}"
            for pasajero in pasajeros
            if pasajero.get("usuario_id")
        })

    monkeypatch.setattr(
        reglas, "_hashes_identidades_pasajeros", hash_pasajeros,
    )
    monkeypatch.setattr(
        reglas, "_validar_superposicion", lambda *_args: None,
    )
    monkeypatch.setattr(
        propuestas, "sincronizar_disponibilidad_viaje",
        lambda *_args: None,
    )

    gestor = propuestas.GestorPropuestasParciales(
        abrir_conexion=abrir_conexion,
        bloquear=bloquear,
        autorizar_rol=lambda *_args: None,
        notificar_usuario=lambda *args: notificaciones.append(args),
        registrar=lambda *args: actividades.append(args),
        reloj=lambda: AHORA,
    )

    return con, gestor, notificaciones, actividades, bloqueos


def _proponer(gestor):
    return gestor.proponer_parcial(
        "solicitud-1",
        PropuestaParcialSolicitudBody(cantidad_asientos=2),
        {"google_id": "conductor-1"},
    )


def _asientos_activos(con):
    return [
        fila["asiento_id"]
        for fila in con.execute(
            """SELECT asiento_id FROM solicitudes_asientos_activos
               ORDER BY asiento_id"""
        ).fetchall()
    ]


def _identidades_activas(con):
    return [
        fila["identidad_hash"]
        for fila in con.execute(
            """SELECT identidad_hash FROM solicitudes_identidades_activas
               ORDER BY identidad_hash"""
        ).fetchall()
    ]


def test_propuesta_parcial_conserva_original_y_libera_asientos_restantes(
    monkeypatch,
):
    con, gestor, _, _, _ = _preparar(monkeypatch)

    resultado = _proponer(gestor)

    fila = con.execute(
        "SELECT * FROM solicitudes_reserva WHERE id = 'solicitud-1'"
    ).fetchone()

    assert resultado["ok"] is True
    assert resultado["estado"] == "pendiente"
    assert fila["estado"] == "pendiente"
    assert fila["cantidad_asientos"] == 4
    assert json.loads(fila["asientos_ids"]) == [
        "seat-1", "seat-2", "seat-3", "seat-4",
    ]
    assert fila["propuesta_cantidad_asientos"] == 2
    assert json.loads(fila["propuesta_asientos_ids"]) == ["seat-1", "seat-2"]
    assert fila["propuesta_vencimiento"] == "2026-12-20T22:00:00Z"
    assert _asientos_activos(con) == ["seat-1", "seat-2"]
    assert len(_identidades_activas(con)) == 4

    fila_decision = repositorio.buscar_para_decision(
        con, "solicitud-1",
    )
    decision = decisiones._validar_decision(
        fila_decision, "solicitud-1", "aceptar", "conductor-1",
    )
    assert decision is not None
    assert decision["ok"] is False


def test_organizador_confirma_solo_los_pasajeros_seleccionados(monkeypatch):
    con, gestor, _, _, bloqueos = _preparar(monkeypatch)
    _proponer(gestor)

    resultado = gestor.responder_propuesta(
        "solicitud-1",
        RespuestaPropuestaParcialBody(
            accion="aceptar",
            pasajeros_indices=[0, 2],
        ),
        {"google_id": "organizador-1"},
    )

    fila = con.execute(
        "SELECT * FROM solicitudes_reserva WHERE id = 'solicitud-1'"
    ).fetchone()

    assert resultado["ok"] is True
    assert resultado["estado"] == "aceptada"
    assert fila["estado"] == "aceptada"
    assert fila["cantidad_asientos"] == 2
    assert json.loads(fila["asientos_ids"]) == ["seat-1", "seat-2"]

    pasajeros = json.loads(fila["pasajeros_json"])
    assert [p["usuario_id"] for p in pasajeros] == [
        "pasajero-1", "pasajero-3",
    ]

    assert fila["propuesta_cantidad_asientos"] is None
    assert fila["propuesta_asientos_ids"] is None
    assert fila["propuesta_vencimiento"] is None

    assert _asientos_activos(con) == ["seat-1", "seat-2"]
    assert _identidades_activas(con) == [
        "hash:pasajero-1",
        "hash:pasajero-3",
    ]
    assert "identidad-reserva:hash:pasajero-1" in bloqueos
    assert "identidad-reserva:hash:pasajero-3" in bloqueos


def test_rechazar_propuesta_cancela_y_libera_asientos_e_identidades(
    monkeypatch,
):
    con, gestor, notificaciones, _, bloqueos = _preparar(monkeypatch)
    _proponer(gestor)

    resultado = gestor.responder_propuesta(
        "solicitud-1",
        RespuestaPropuestaParcialBody(accion="rechazar"),
        {"google_id": "organizador-1"},
    )

    fila = con.execute(
        "SELECT estado, cancelada_por FROM solicitudes_reserva WHERE id = 'solicitud-1'"
    ).fetchone()

    assert resultado["ok"] is True
    assert resultado["estado"] == "cancelada"
    assert fila["estado"] == "cancelada"
    assert fila["cancelada_por"] == "organizador-1"
    assert _asientos_activos(con) == []
    assert _identidades_activas(con) == []

    destinatarios = [evento[1] for evento in notificaciones]
    assert "organizador-1" in destinatarios
    assert "conductor-1" in destinatarios

    assert "identidad-reserva:hash:pasajero-1" in bloqueos
    assert "identidad-reserva:hash:pasajero-4" in bloqueos


def test_worker_expira_propuestas_y_libera_recursos(monkeypatch):
    con, gestor, _, _, _ = _preparar(monkeypatch)
    _proponer(gestor)

    con.execute(
        """UPDATE solicitudes_reserva
           SET propuesta_vencimiento = '2026-12-20T11:59:00Z'
           WHERE id = 'solicitud-1'"""
    )
    con.commit()

    notificaciones = []
    actividades = []
    bloqueos = []

    @contextmanager
    def abrir_conexion():
        with con:
            yield con

    monkeypatch.setattr(propuestas, "conexion", abrir_conexion)
    monkeypatch.setattr(
        propuestas, "ahora_iso", lambda: "2026-12-20T12:00:00Z",
    )
    monkeypatch.setattr(
        propuestas, "bloquear_recurso",
        lambda _con, recurso: bloqueos.append(recurso),
    )
    monkeypatch.setattr(
        propuestas, "notificar",
        lambda *args: notificaciones.append(args),
    )
    monkeypatch.setattr(
        propuestas, "registrar_actividad",
        lambda *args: actividades.append(args),
    )

    cantidad = propuestas.expirar_propuestas_parciales()

    fila = con.execute(
        "SELECT estado FROM solicitudes_reserva WHERE id = 'solicitud-1'"
    ).fetchone()

    assert cantidad == 1
    assert fila["estado"] == "cancelada"
    assert _asientos_activos(con) == []
    assert _identidades_activas(con) == []
    assert len(notificaciones) == 2
    assert len(actividades) == 2
    assert "identidad-reserva:hash:pasajero-1" in bloqueos
