# Archivo: backend/test_solicitudes_indices.py
"""Regresiones de índices y orden de listados de solicitudes."""
from __future__ import annotations

import sqlite3
from datetime import datetime, timedelta, timezone

from modulos.viajes.persistencia import solicitudes as repositorio
from modulos.viajes.persistencia import solicitudes_creacion as repositorio_creacion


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
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY,
            viaje_id TEXT NOT NULL,
            pasajero_id TEXT NOT NULL,
            cantidad_asientos INTEGER NOT NULL,
            estado TEXT NOT NULL,
            creado TEXT NOT NULL,
            actualizado TEXT NOT NULL
        );
        CREATE INDEX idx_reservas_viaje_fecha_id
            ON solicitudes_reserva (viaje_id, creado DESC, id DESC);
        INSERT INTO usuarios VALUES
            ('p1', 'Ana', NULL), ('p2', 'Juan', NULL), ('p3', 'Sofía', NULL);
        INSERT INTO solicitudes_reserva VALUES
            ('r-a', 'v1', 'p1', 1, 'pendiente', '2026-11-23', '2026-11-23'),
            ('r-c', 'v1', 'p2', 1, 'aceptada', '2026-11-23', '2026-11-23'),
            ('r-b', 'v1', 'p3', 1, 'rechazada', '2026-11-22', '2026-11-22'),
            ('r-otra', 'v2', 'p3', 1, 'pendiente', '2026-11-24', '2026-11-24');
        """
    )
    return con


def test_listado_por_viaje_tiene_orden_estable_y_usa_indice():
    con = _crear_db()
    filas = repositorio.listar_por_viaje(con, "v1")

    assert [fila["id"] for fila in filas] == ["r-c", "r-a", "r-b"]

    plan = con.execute(
        """EXPLAIN QUERY PLAN
           SELECT s.*, u.nombre AS pasajero_nombre, u.foto AS pasajero_foto
           FROM solicitudes_reserva s
           JOIN usuarios u ON u.google_id = s.pasajero_id
           WHERE s.viaje_id = ?
           ORDER BY s.creado DESC, s.id DESC""",
        ("v1",),
    ).fetchall()
    detalle = " ".join(str(fila["detail"]) for fila in plan)
    assert "idx_reservas_viaje_fecha_id" in detalle
    assert "TEMP B-TREE FOR ORDER BY" not in detalle.upper()
    con.close()


def test_solapamiento_filtra_por_ventana_y_usa_indice_de_fecha():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY,
            fecha_salida TEXT NOT NULL,
            estado TEXT NOT NULL DEFAULT 'publicado',
            origen_latitud REAL,
            origen_longitud REAL,
            destino_latitud REAL,
            destino_longitud REAL
        );
        CREATE INDEX idx_viajes_fecha_salida_id
            ON viajes (fecha_salida, id);
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY,
            viaje_id TEXT NOT NULL,
            pasajero_id TEXT,
            pasajeros_json TEXT,
            estado TEXT NOT NULL,
            creado TEXT
        );
        CREATE INDEX idx_reservas_viaje_estado
            ON solicitudes_reserva (viaje_id, estado, creado);
        """
    )

    base = datetime(2020, 1, 1, tzinfo=timezone.utc)
    viajes = []
    solicitudes = []
    for indice in range(10000):
        fecha = (base + timedelta(days=indice)).isoformat(
            timespec="microseconds"
        ).replace("+00:00", "Z")
        viaje_id = f"viaje-{indice}"
        viajes.append((viaje_id, fecha))
        solicitudes.append((
            f"solicitud-{indice}", viaje_id, f"pasajero-{indice}",
            "[]", "pendiente", fecha,
        ))

    con.executemany(
        "INSERT INTO viajes (id, fecha_salida) VALUES (?, ?)", viajes
    )
    con.executemany(
        """INSERT INTO solicitudes_reserva
           (id, viaje_id, pasajero_id, pasajeros_json, estado, creado)
           VALUES (?, ?, ?, ?, ?, ?)""",
        solicitudes,
    )
    con.execute("ANALYZE")

    desde = base + timedelta(days=5000)
    hasta = base + timedelta(days=5010)
    filas = repositorio_creacion.listar_reservas_activas_para_solapamiento(
        con, desde, hasta,
    )

    assert [fila["viaje_id"] for fila in filas] == [
        f"viaje-{indice}" for indice in range(5000, 5010)
    ]

    inferior = desde.isoformat(timespec="microseconds").replace("+00:00", "Z")
    superior = hasta.isoformat(timespec="microseconds").replace("+00:00", "Z")
    plan = con.execute(
        """EXPLAIN QUERY PLAN
           SELECT s.viaje_id, s.pasajero_id, s.pasajeros_json,
                  v.fecha_salida, v.origen_latitud, v.origen_longitud,
                  v.destino_latitud, v.destino_longitud
           FROM viajes v
           JOIN solicitudes_reserva s ON s.viaje_id = v.id
           WHERE s.estado IN ('pendiente', 'aceptada')
             AND v.fecha_salida >= ? AND v.fecha_salida < ?""",
        (inferior, superior),
    ).fetchall()
    detalle = " ".join(str(fila["detail"]) for fila in plan)
    assert "idx_viajes_fecha_salida_id" in detalle
    assert "idx_reservas_viaje_estado" in detalle

    import pytest
    with pytest.raises(ValueError):
        repositorio_creacion.listar_reservas_activas_para_solapamiento(
            con, desde, None,
        )
    con.close()


def test_busqueda_por_identidad_tambien_respeta_la_ventana_temporal():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY, fecha_salida TEXT NOT NULL,
            estado TEXT NOT NULL DEFAULT 'publicado',
            origen_latitud REAL, origen_longitud REAL,
            destino_latitud REAL, destino_longitud REAL
        );
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY, viaje_id TEXT, pasajero_id TEXT,
            pasajeros_json TEXT, estado TEXT NOT NULL
        );
        CREATE TABLE solicitudes_identidades_activas (
            solicitud_id TEXT NOT NULL, identidad_hash TEXT NOT NULL,
            PRIMARY KEY (solicitud_id, identidad_hash)
        );
        CREATE INDEX idx_solicitudes_identidad_hash
            ON solicitudes_identidades_activas (identidad_hash, solicitud_id);
        INSERT INTO viajes (id, fecha_salida, origen_latitud, origen_longitud,
        destino_latitud, destino_longitud) VALUES
            ('v-dentro', '2026-12-01T10:00:00.000000Z', NULL, NULL, NULL, NULL),
            ('v-fuera', '2027-01-15T10:00:00.000000Z', NULL, NULL, NULL, NULL),
            ('v-otro', '2026-12-02T10:00:00.000000Z', NULL, NULL, NULL, NULL);
        INSERT INTO solicitudes_reserva VALUES
            ('r-dentro', 'v-dentro', 'p1', '[]', 'pendiente'),
            ('r-fuera', 'v-fuera', 'p1', '[]', 'aceptada'),
            ('r-otro', 'v-otro', 'p2', '[]', 'pendiente'),
            ('r-cerrada', 'v-dentro', 'p1', '[]', 'cancelada');
        INSERT INTO solicitudes_identidades_activas VALUES
            ('r-dentro', 'k1:identidad-a'),
            ('r-fuera', 'k1:identidad-a'),
            ('r-otro', 'k1:identidad-b'),
            ('r-cerrada', 'k1:identidad-a');
        """
    )

    # Los límites con otro offset se convierten a UTC antes de enlazarse a SQL.
    desde = datetime(2026, 11, 19, 21, tzinfo=timezone(timedelta(hours=-3)))
    hasta = datetime(2026, 12, 19, 21, tzinfo=timezone(timedelta(hours=-3)))
    filas = repositorio_creacion.listar_reservas_activas_por_identidades(
        con, ["k1:identidad-a"], desde, hasta,
    )
    assert [fila["viaje_id"] for fila in filas] == ["v-dentro"]

    plan = con.execute(
        """EXPLAIN QUERY PLAN
           SELECT DISTINCT s.viaje_id, s.pasajero_id, s.pasajeros_json,
                  v.fecha_salida
           FROM solicitudes_identidades_activas i
           JOIN solicitudes_reserva s ON s.id = i.solicitud_id
           JOIN viajes v ON v.id = s.viaje_id
           WHERE i.identidad_hash IN (?)
             AND s.estado IN ('pendiente', 'aceptada')
             AND v.fecha_salida >= ? AND v.fecha_salida < ?""",
        ("k1:identidad-a", "2026-11-20T00:00:00.000000Z",
         "2026-12-20T00:00:00.000000Z"),
    ).fetchall()
    detalle = " ".join(str(fila["detail"]) for fila in plan)
    assert "idx_solicitudes_identidad_hash" in detalle
    con.close()


def test_ventana_de_solapamiento_cubre_duracion_maxima_estimada():
    from modulos.viajes.politicas_solapamiento import (
        DURACION_MAXIMA_SOLAPAMIENTO,
        ventana_inicios_candidatos,
    )

    inicio = datetime(2026, 11, 23, 10, 0, tzinfo=timezone.utc)
    fin = datetime(2026, 11, 23, 12, 0, tzinfo=timezone.utc)
    desde, hasta = ventana_inicios_candidatos((inicio, fin))

    from modulos.viajes.utilidades import estimar_duracion_minutos_viaje

    duracion_extrema = estimar_duracion_minutos_viaje(0, 0, 0, 180)
    assert duracion_extrema is not None
    assert timedelta(minutes=duracion_extrema) < DURACION_MAXIMA_SOLAPAMIENTO
    assert DURACION_MAXIMA_SOLAPAMIENTO == timedelta(days=18)
    assert desde == inicio - timedelta(days=18)
    assert hasta == fin


def test_historial_pasajero_ordena_empates_por_id_y_usa_indice():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE usuarios (
            google_id TEXT PRIMARY KEY,
            nombre TEXT,
            foto TEXT,
            telefono TEXT
        );
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY, es_demo INTEGER, fecha_salida TEXT,
            origen TEXT, origen_tipo TEXT, origen_evento_id TEXT,
            destino TEXT, destino_tipo TEXT, destino_evento_id TEXT,
            estado TEXT NOT NULL DEFAULT 'publicado', precio_por_asiento REAL, conductor_id TEXT
        );
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY, viaje_id TEXT NOT NULL,
            pasajero_id TEXT NOT NULL, creado TEXT NOT NULL,
            estado TEXT NOT NULL
        );
        CREATE INDEX idx_reservas_pasajero_creado
            ON solicitudes_reserva (pasajero_id, creado DESC, id DESC);
        INSERT INTO usuarios (google_id, nombre, foto) VALUES
            ('pasajero-1', 'Pasajero', NULL),
            ('conductor-1', 'Conductor', NULL);
        INSERT INTO viajes VALUES
            ('viaje-1', 0, '2026-12-01T10:00:00Z', 'Origen', 'lugar', NULL,
             'Destino', 'lugar', NULL, 'publicado', 1000, 'conductor-1'),
            ('viaje-2', 0, '2026-12-02T10:00:00Z', 'Origen', 'lugar', NULL,
             'Destino', 'lugar', NULL, 'publicado', 1000, 'conductor-1'),
            ('viaje-3', 0, '2026-12-03T10:00:00Z', 'Origen', 'lugar', NULL,
             'Destino', 'lugar', NULL, 'publicado', 1000, 'conductor-1');
        INSERT INTO solicitudes_reserva VALUES
            ('reserva-a', 'viaje-1', 'pasajero-1', '2026-11-24T10:00:00.000000Z', 'pendiente'),
            ('reserva-c', 'viaje-2', 'pasajero-1', '2026-11-24T10:00:00.000000Z', 'aceptada'),
            ('reserva-b', 'viaje-3', 'pasajero-1', '2026-11-23T10:00:00.000000Z', 'rechazada');
        """
    )

    filas = repositorio.listar_por_pasajero(con, "pasajero-1")

    assert [fila["id"] for fila in filas] == [
        "reserva-c", "reserva-a", "reserva-b",
    ]

    plan = con.execute(
        """EXPLAIN QUERY PLAN
           SELECT s.*, v.es_demo, v.fecha_salida, v.origen, v.origen_tipo,
                  v.origen_evento_id, v.destino, v.destino_tipo, v.destino_evento_id,
                  v.estado AS estado_viaje, v.precio_por_asiento,
                  v.conductor_id, u.nombre AS conductor_nombre, u.foto AS conductor_foto
           FROM solicitudes_reserva s JOIN viajes v ON v.id = s.viaje_id
           JOIN usuarios u ON u.google_id = v.conductor_id
           WHERE s.pasajero_id = ?
           ORDER BY s.creado DESC, s.id DESC LIMIT 200""",
        ("pasajero-1",),
    ).fetchall()
    detalle = " ".join(str(fila["detail"]) for fila in plan)
    assert "idx_reservas_pasajero_creado" in detalle
    assert "TEMP B-TREE FOR ORDER BY" not in detalle.upper()
    con.close()


def test_busqueda_por_identidad_rechaza_limites_sin_zona_horaria_o_invertidos():
    import pytest

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    with pytest.raises(ValueError, match="zona horaria"):
        repositorio_creacion.listar_reservas_activas_por_identidades(
            con,
            ["k1:identidad-a"],
            datetime(2026, 11, 20),
            datetime(2026, 12, 20, tzinfo=timezone.utc),
        )
    with pytest.raises(ValueError, match="límite inferior"):
        repositorio_creacion.listar_reservas_activas_por_identidades(
            con,
            ["k1:identidad-a"],
            datetime(2026, 12, 20, tzinfo=timezone.utc),
            datetime(2026, 11, 20, tzinfo=timezone.utc),
        )
    con.close()
