# Archivo: backend/test_listado_solicitudes_viaje.py
"""Regresiones del orden estable de los pedidos de viaje."""

import sqlite3

from modulos.viajes.casos_uso.solicitudes_viaje import GestorSolicitudesViaje


def _crear_base(tmp_path):
    ruta = tmp_path / "solicitudes.db"
    con = sqlite3.connect(ruta)
    con.executescript(
        """
        CREATE TABLE roles_usuario (usuario_id TEXT, rol TEXT);
        CREATE TABLE usuarios (google_id TEXT PRIMARY KEY, nombre TEXT, ciudad TEXT, eliminada_en TEXT);
        CREATE TABLE solicitudes_viaje (
            id TEXT PRIMARY KEY, pasajero_id TEXT, origen TEXT, destino TEXT,
            fecha_salida TEXT, estado TEXT, creado TEXT,
            origen_latitud REAL, origen_longitud REAL,
            destino_latitud REAL, destino_longitud REAL,
            evento_id TEXT, evento_nombre TEXT, evento_ubicacion TEXT,
            hora_salida TEXT, cantidad_pasajeros INTEGER DEFAULT 1,
            codigo_compartir TEXT
        );
        INSERT INTO usuarios VALUES ('pasajero', 'Pasajero', NULL, NULL), ('conductor', 'Conductor', 'A', NULL);
        INSERT INTO roles_usuario VALUES ('conductor', 'conductor');
        INSERT INTO solicitudes_viaje
            (id, pasajero_id, origen, destino, fecha_salida, estado, creado)
        VALUES
            ('pedido-b', 'pasajero', 'A', 'B', '2099-01-01T10:00:00Z', 'activa', '2098-01-01T10:00:00Z'),
            ('pedido-a', 'pasajero', 'A', 'B', '2099-01-01T10:00:00Z', 'activa', '2098-01-01T10:00:00Z');
        """
    )
    con.commit()
    con.close()

    def abrir():
        conexion = sqlite3.connect(ruta)
        conexion.row_factory = sqlite3.Row
        return conexion

    return abrir


def test_listado_de_conductor_desempata_por_id(tmp_path):
    gestor = GestorSolicitudesViaje(abrir_conexion=_crear_base(tmp_path))

    resultado = gestor.listar({"google_id": "conductor"})

    assert [item["id"] for item in resultado["solicitudes"]] == [
        "pedido-a", "pedido-b"
    ]


def test_historial_de_pasajero_desempata_por_id_descendente(tmp_path):
    gestor = GestorSolicitudesViaje(abrir_conexion=_crear_base(tmp_path))

    resultado = gestor.listar({"google_id": "pasajero"})

    assert [item["id"] for item in resultado["solicitudes"]] == [
        "pedido-b", "pedido-a"
    ]
