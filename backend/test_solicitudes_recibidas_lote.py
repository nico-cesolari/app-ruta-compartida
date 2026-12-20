# Archivo: backend/test_solicitudes_recibidas_lote.py
"""Regresiones del listado agregado de solicitudes recibidas por conductor."""
from __future__ import annotations

import sqlite3

from modulos.viajes.casos_uso.solicitudes import GestorConsultaSolicitudes
from modulos.viajes.persistencia import solicitudes as repositorio


def _crear_db():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE usuarios (
            google_id TEXT PRIMARY KEY,
            nombre TEXT,
            foto TEXT
        );
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY,
            conductor_id TEXT NOT NULL
        );
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY,
            viaje_id TEXT NOT NULL,
            pasajero_id TEXT NOT NULL,
            estado TEXT NOT NULL,
            cantidad_asientos INTEGER NOT NULL,
            asientos_ids TEXT,
            pasajeros_json TEXT,
            creado TEXT NOT NULL,
            actualizado TEXT NOT NULL
        );
        CREATE TABLE solicitudes_encuentros_pasajeros (
            solicitud_id TEXT NOT NULL
                REFERENCES solicitudes_reserva(id) ON DELETE CASCADE,
            pasajero_indice INTEGER NOT NULL
                CHECK (pasajero_indice >= 0 AND pasajero_indice < 60),
            punto_encuentro TEXT NOT NULL DEFAULT '',
            hora_encuentro TEXT,
            latitud REAL,
            longitud REAL,
            actualizado TEXT NOT NULL,
            PRIMARY KEY (solicitud_id, pasajero_indice),
            CHECK ((latitud IS NULL) = (longitud IS NULL))
        );
        CREATE INDEX idx_viajes_conductor_estado
            ON viajes (conductor_id, id);
        CREATE INDEX idx_reservas_viaje_fecha_id
            ON solicitudes_reserva (viaje_id, creado DESC, id DESC);
        INSERT INTO usuarios VALUES
            ('pasajero-1', 'Ana', NULL),
            ('pasajero-2', 'Juan', NULL),
            ('pasajero-ajeno', 'Sofía', NULL);
        INSERT INTO viajes VALUES
            ('viaje-1', 'conductor-1'),
            ('viaje-2', 'conductor-1'),
            ('viaje-ajeno', 'conductor-2');
        INSERT INTO solicitudes_reserva VALUES
            ('reserva-1', 'viaje-1', 'pasajero-1', 'pendiente', 1, '[]', '[]', '2026-12-01T10:00:00Z', '2026-12-01T10:00:00Z'),
            ('reserva-2', 'viaje-2', 'pasajero-2', 'aceptada', 1, '[]', '[]', '2026-12-02T10:00:00Z', '2026-12-02T10:00:00Z'),
            ('reserva-ajena', 'viaje-ajeno', 'pasajero-ajeno', 'pendiente', 1, '[]', '[]', '2026-12-03T10:00:00Z', '2026-12-03T10:00:00Z');
        INSERT INTO solicitudes_encuentros_pasajeros (
            solicitud_id, pasajero_indice, punto_encuentro,
            hora_encuentro, latitud, longitud, actualizado
        ) VALUES (
            'reserva-2', 0, 'Terminal de ómnibus',
            '08:30', NULL, NULL, '2026-12-02T11:00:00Z'
        );
        """
    )
    return con


def test_repositorio_lista_solicitudes_de_todos_los_viajes_del_conductor():
    con = _crear_db()

    filas = repositorio.listar_por_conductor(con, "conductor-1")

    assert [fila["id"] for fila in filas] == ["reserva-2", "reserva-1"]
    assert {fila["pasajero_nombre"] for fila in filas} == {"Ana", "Juan"}
    con.close()


def test_caso_de_uso_autoriza_rol_y_devuelve_un_listado_agregado():
    base = _crear_db()
    llamadas_autorizacion = []

    def abrir():
        return base

    def autorizar(con, usuario_id, rol):
        llamadas_autorizacion.append((usuario_id, rol))

    gestor = GestorConsultaSolicitudes(
        abrir_conexion=abrir,
        autorizar_rol=autorizar,
    )

    resultado = gestor.listar_recibidas({"google_id": "conductor-1"})

    assert llamadas_autorizacion == [("conductor-1", "conductor")]
    assert [item["id"] for item in resultado["solicitudes"]] == [
        "reserva-2", "reserva-1",
    ]
    reserva_confirmada = resultado["solicitudes"][0]
    reserva_pendiente = resultado["solicitudes"][1]

    assert reserva_confirmada["encuentros"] == [{
        "solicitud_id": "reserva-2",
        "pasajero_indice": 0,
        "punto_encuentro": "Terminal de ómnibus",
        "hora_encuentro": "08:30",
        "latitud": None,
        "longitud": None,
        "actualizado": "2026-12-02T11:00:00Z",
    }]
    assert reserva_pendiente["encuentros"] == []
    base.close()


def test_listado_agregado_filtra_solicitudes_de_otros_conductores():
    con = _crear_db()
    filas = repositorio.listar_por_conductor(con, "conductor-2")

    assert [fila["id"] for fila in filas] == ["reserva-ajena"]
    con.close()
