# Archivo: backend/test_solapamiento_offsets_sql.py
"""Regresiones: la consulta de candidatos no debe ordenar ISO por texto."""

import sqlite3
from datetime import datetime, timezone

from modulos.viajes.persistencia.solicitudes_creacion import (
    listar_reservas_activas_por_identidades,
)


def test_busqueda_por_identidad_no_descarta_salida_por_offset_lexicografico():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE solicitudes_identidades_activas (
            solicitud_id TEXT NOT NULL,
            identidad_hash TEXT NOT NULL
        );
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY,
            viaje_id TEXT NOT NULL,
            pasajero_id TEXT NOT NULL,
            pasajeros_json TEXT NOT NULL,
            estado TEXT NOT NULL
        );
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY,
            fecha_salida TEXT NOT NULL,
            origen_latitud REAL,
            origen_longitud REAL,
            destino_latitud REAL,
            destino_longitud REAL
        );
        INSERT INTO solicitudes_identidades_activas
            VALUES ('reserva-1', 'k1:identidad');
        INSERT INTO solicitudes_reserva
            VALUES ('reserva-1', 'viaje-1', 'pasajero-1', '[]', 'pendiente');
        INSERT INTO viajes (id, fecha_salida)
            VALUES ('viaje-1', '2026-11-24T13:00:00+03:00');
        """
    )

    # La salida equivale a las 10:00Z. Su texto queda fuera del rango
    # textual expresado en Z, aunque el repositorio debe devolver el candidato
    # para que el dominio compare el instante real.
    desde = datetime(2026, 11, 24, 11, 0, tzinfo=timezone.utc)
    hasta = datetime(2026, 11, 25, 12, 0, tzinfo=timezone.utc)
    filas = listar_reservas_activas_por_identidades(
        con, ["k1:identidad"], desde, hasta,
    )

    assert len(filas) == 1
    assert filas[0]["fecha_salida"] == "2026-11-24T13:00:00+03:00"
    con.close()
