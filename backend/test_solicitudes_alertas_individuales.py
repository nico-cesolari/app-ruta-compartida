# Archivo: backend/test_solicitudes_alertas_individuales.py
"""Regresiones de creación sin cupo diario, enlaces y cancelación individual."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager

from modulos.viajes.casos_uso.solicitudes_viaje import (
    ErrorSolicitudViaje,
    GestorSolicitudesViaje,
)
from modulos.viajes.modelos import SolicitudViajeBody


def _crear_gestor():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE roles_usuario (usuario_id TEXT, rol TEXT);
        CREATE TABLE usuarios (
            google_id TEXT PRIMARY KEY, nombre TEXT, ciudad TEXT, eliminada_en TEXT
        );
        CREATE TABLE eventos (
            id TEXT PRIMARY KEY, nombre TEXT, ubicacion TEXT, estado_moderacion TEXT
        );
        CREATE TABLE solicitudes_viaje (
            id TEXT PRIMARY KEY,
            pasajero_id TEXT NOT NULL,
            origen TEXT NOT NULL,
            destino TEXT NOT NULL,
            fecha_salida TEXT NOT NULL,
            estado TEXT NOT NULL DEFAULT 'activa',
            creado TEXT NOT NULL,
            origen_latitud REAL,
            origen_longitud REAL,
            destino_latitud REAL,
            destino_longitud REAL,
            evento_id TEXT,
            evento_nombre TEXT,
            evento_ubicacion TEXT,
            hora_salida TEXT,
            cantidad_pasajeros INTEGER NOT NULL DEFAULT 1,
            codigo_compartir TEXT
        );
        INSERT INTO usuarios VALUES ('pasajero', 'Pasajero', NULL, NULL);
        INSERT INTO roles_usuario VALUES ('pasajero', 'pasajero');
        """
    )

    @contextmanager
    def abrir_conexion():
        yield con

    ahora = "2026-12-20T12:00:00+00:00"
    return con, GestorSolicitudesViaje(
        abrir_conexion=abrir_conexion,
        reloj=lambda: ahora,
    )


def test_crear_alerta_sin_hora_y_con_codigo_no_depende_de_limite_diario():
    con, gestor = _crear_gestor()
    for indice in range(3):
        con.execute(
            """INSERT INTO solicitudes_viaje
               (id, pasajero_id, origen, destino, fecha_salida, creado)
               VALUES (?, 'pasajero', 'Córdoba', 'Leones', ?, ?)""",
            (f"anterior-{indice}", "2099-01-01T12:00:00+00:00", "2026-12-20T08:00:00+00:00"),
        )

    alerta = gestor.crear(SolicitudViajeBody(
        origen="Córdoba, Córdoba",
        destino="Leones, Córdoba",
        fecha_salida="2099-01-02",
        cantidad_pasajeros=4,
    ), {"google_id": "pasajero"})

    assert alerta["hora_salida"] is None
    assert alerta["cantidad_pasajeros"] == 4
    assert len(alerta["codigo_compartir"]) == 8
    assert alerta["codigo_compartir"].isupper()
    assert alerta["estado"] == "activa"
    con.close()


def test_cancelar_alerta_individual_conserva_el_registro_en_historial():
    con, gestor = _crear_gestor()
    creada = gestor.crear(SolicitudViajeBody(
        origen="Villa María, Córdoba",
        destino="Córdoba, Córdoba",
        fecha_salida="2099-01-03",
        hora_salida="19:30",
        cantidad_pasajeros=2,
    ), {"google_id": "pasajero"})

    resultado = gestor.cancelar(creada["id"], {"google_id": "pasajero"})
    historial = gestor.listar({"google_id": "pasajero"}, modo="pasajero")

    assert resultado == {"ok": True, "estado": "cancelada"}
    assert len(historial["solicitudes"]) == 1
    assert historial["solicitudes"][0]["estado"] == "cancelada"
    assert historial["solicitudes"][0]["codigo_compartir"] == creada["codigo_compartir"]
    con.close()


def test_no_se_puede_cancelar_una_alerta_de_otra_persona():
    con, gestor = _crear_gestor()
    creada = gestor.crear(SolicitudViajeBody(
        origen="Córdoba",
        destino="Leones",
        fecha_salida="2099-01-04",
    ), {"google_id": "pasajero"})

    try:
        gestor.cancelar(creada["id"], {"google_id": "otra-persona"})
    except ErrorSolicitudViaje as error:
        assert error.codigo == 404
    else:
        raise AssertionError("No debe cancelarse una alerta ajena.")
    con.close()


def test_listado_conductor_no_recorta_alertas_coincidentes_a_doscientas():
    con, gestor = _crear_gestor()
    con.execute(
        "INSERT INTO usuarios (google_id, nombre, ciudad) VALUES ('conductor', 'Conductor', 'Villa María')"
    )
    con.execute(
        "INSERT INTO roles_usuario (usuario_id, rol) VALUES ('conductor', 'conductor')"
    )

    salida = "2099-01-01T12:00:00+00:00"
    creado = "2026-12-20T08:00:00+00:00"
    con.executemany(
        """INSERT INTO solicitudes_viaje
           (id, pasajero_id, origen, destino, fecha_salida, estado, creado)
           VALUES (?, 'pasajero', 'Villa María, Córdoba', 'Córdoba, Córdoba',
                   ?, 'activa', ?)""",
        [(f"alerta-{indice:03d}", salida, creado) for indice in range(205)],
    )

    resultado = gestor.listar({"google_id": "conductor"}, modo="conductor")
    alertas = resultado["solicitudes"]

    assert len(alertas) == 205
    assert alertas[0]["id"] == "alerta-000"
    assert alertas[-1]["id"] == "alerta-204"
    assert all(alerta["pasajero_nombre"] == "Pasajero" for alerta in alertas)
    con.close()


def test_listado_conserva_historial_y_deriva_estado_vencida():
    con, gestor = _crear_gestor()
    con.execute(
        """INSERT INTO solicitudes_viaje
           (id, pasajero_id, origen, destino, fecha_salida, estado, creado)
           VALUES ('vencida-1', 'pasajero', 'Córdoba', 'Leones',
                   '2026-12-19T10:00:00+00:00', 'activa', '2026-12-18T10:00:00+00:00')"""
    )

    resultado = gestor.listar({"google_id": "pasajero"}, modo="pasajero")
    alerta = resultado["solicitudes"][0]

    assert alerta["estado"] == "vencida"
    assert len(alerta["codigo_compartir"]) == 8
    assert alerta["codigo_compartir"].isalnum()
    con.close()
