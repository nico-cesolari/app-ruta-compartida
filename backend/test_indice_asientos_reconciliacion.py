# Archivo: backend/test_indice_asientos_reconciliacion.py
"""Regresiones del índice único de plazas durante reparaciones de reservas."""
from __future__ import annotations

import json
import sqlite3

from compartido.migraciones import _reconstruir_indice_asientos_activos
from modulos.viajes.asientos import generar_layout_asientos
from modulos.viajes.persistencia.asientos import guardar_asientos_reserva


def _conexion() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE perfiles_conductor (
            usuario_id TEXT PRIMARY KEY,
            marca_modelo TEXT
        );
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY,
            conductor_id TEXT,
            layout_asientos TEXT,
            asientos_totales INTEGER,
            asientos_no_disponibles TEXT,
            asientos_ocupados_conductor TEXT,
            tipo_vehiculo TEXT,
            vehiculo_marca_modelo_snapshot TEXT
        );
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY,
            viaje_id TEXT NOT NULL,
            cantidad_asientos INTEGER NOT NULL,
            estado TEXT NOT NULL,
            asientos_ids TEXT,
            propuesta_cantidad_asientos INTEGER,
            propuesta_asientos_ids TEXT,
            propuesta_vencimiento TEXT,
            creado TEXT NOT NULL
        );
        CREATE TABLE solicitudes_asientos_activos (
            viaje_id TEXT NOT NULL,
            solicitud_id TEXT NOT NULL,
            asiento_id TEXT NOT NULL,
            PRIMARY KEY (viaje_id, asiento_id),
            UNIQUE (solicitud_id, asiento_id)
        );
        """
    )
    return con


def test_guardar_asientos_sincroniza_json_y_asignaciones_unicas() -> None:
    con = _conexion()
    con.execute(
        """INSERT INTO solicitudes_reserva
           (id, viaje_id, cantidad_asientos, estado, asientos_ids, creado)
           VALUES ('reserva-1', 'viaje-1', 1, 'pendiente', '["seat-viejo"]', 'hoy')"""
    )
    con.execute(
        """INSERT INTO solicitudes_asientos_activos
           (viaje_id, solicitud_id, asiento_id)
           VALUES ('viaje-1', 'reserva-1', 'seat-viejo')"""
    )

    with con:
        guardar_asientos_reserva(con, "reserva-1", '["seat-nuevo"]')

    reserva = con.execute(
        "SELECT asientos_ids FROM solicitudes_reserva WHERE id = 'reserva-1'"
    ).fetchone()
    plazas = con.execute(
        """SELECT viaje_id, solicitud_id, asiento_id
           FROM solicitudes_asientos_activos"""
    ).fetchall()
    assert json.loads(reserva["asientos_ids"]) == ["seat-nuevo"]
    assert [tuple(fila) for fila in plazas] == [
        ("viaje-1", "reserva-1", "seat-nuevo")
    ]
    con.close()


def test_reconstruccion_prioriza_aceptadas_y_elimina_asignaciones_huerfanas() -> None:
    con = _conexion()
    layout = generar_layout_asientos(2, "Sedán")
    asientos = [
        item["id"] for item in layout if item["rol"] == "pasajero"
    ]
    assert len(asientos) == 2
    con.execute(
        "INSERT INTO perfiles_conductor (usuario_id, marca_modelo) VALUES (?, ?)",
        ("conductor-1", "Sedán"),
    )
    con.execute(
        """INSERT INTO viajes
           (id, conductor_id, layout_asientos, asientos_totales,
            asientos_no_disponibles, asientos_ocupados_conductor)
           VALUES (?, ?, ?, 2, '[]', '[]')""",
        ("viaje-1", "conductor-1", json.dumps(layout, ensure_ascii=False)),
    )
    con.executemany(
        """INSERT INTO solicitudes_reserva
           (id, viaje_id, cantidad_asientos, estado, asientos_ids, creado)
           VALUES (?, 'viaje-1', 1, ?, ?, ?)""",
        [
            ("reserva-aceptada", "aceptada", json.dumps([asientos[0]]), "1"),
            ("reserva-pendiente", "pendiente", json.dumps([asientos[0]]), "2"),
            ("reserva-sin-plaza", "pendiente", '["seat-inexistente"]', "3"),
        ],
    )
    # El índice legado contiene IDs obsoletos y una colisión con la primera reserva.
    con.executemany(
        """INSERT INTO solicitudes_asientos_activos
           (viaje_id, solicitud_id, asiento_id) VALUES ('viaje-1', ?, ?)""",
        [
            ("reserva-aceptada", "seat-huerfano"),
            ("reserva-pendiente", asientos[0]),
            ("reserva-sin-plaza", "seat-inexistente"),
        ],
    )

    _reconstruir_indice_asientos_activos(con)

    asignaciones = con.execute(
        """SELECT solicitud_id, asiento_id
           FROM solicitudes_asientos_activos
           ORDER BY solicitud_id"""
    ).fetchall()
    assert [(fila["solicitud_id"], fila["asiento_id"]) for fila in asignaciones] == [
        ("reserva-aceptada", asientos[0]),
        ("reserva-pendiente", asientos[1]),
    ]

    filas = con.execute(
        "SELECT id, asientos_ids FROM solicitudes_reserva ORDER BY id"
    ).fetchall()
    asignadas = {fila["id"]: json.loads(fila["asientos_ids"]) for fila in filas}
    assert asignadas == {
        "reserva-aceptada": [asientos[0]],
        "reserva-pendiente": [asientos[1]],
        "reserva-sin-plaza": [],
    }

    # La reconstrucción puede repetirse sin cambiar el resultado ni duplicar plazas.
    _reconstruir_indice_asientos_activos(con)
    asignaciones_repetidas = con.execute(
        """SELECT solicitud_id, asiento_id
           FROM solicitudes_asientos_activos
           ORDER BY solicitud_id"""
    ).fetchall()
    assert [tuple(fila) for fila in asignaciones_repetidas] == [
        ("reserva-aceptada", asientos[0]),
        ("reserva-pendiente", asientos[1]),
    ]
    con.close()
