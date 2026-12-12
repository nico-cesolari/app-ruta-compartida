# Archivo: backend/test_solicitudes_contexto.py
"""Pruebas del acceso mínimo y privado al contexto de una reserva."""

import sqlite3
from contextlib import contextmanager

import pytest

from modulos.viajes.casos_uso.solicitudes import ErrorSolicitud, GestorConsultaSolicitudes
from modulos.viajes.persistencia import solicitudes as repositorio
from modulos.viajes.rutas.solicitudes import crear_router


def _crear_gestor(tmp_path):
    ruta = tmp_path / "contexto-solicitud.db"
    con = sqlite3.connect(ruta)
    con.executescript(
        """
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY,
            conductor_id TEXT NOT NULL
        );
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY,
            viaje_id TEXT NOT NULL,
            pasajero_id TEXT NOT NULL
        );
        INSERT INTO viajes VALUES ('viaje-1', 'conductor-1');
        INSERT INTO solicitudes_reserva VALUES
            ('solicitud-1', 'viaje-1', 'pasajero-1');
        """
    )
    con.commit()
    con.close()

    @contextmanager
    def abrir_conexion():
        conexion = sqlite3.connect(ruta)
        conexion.row_factory = sqlite3.Row
        try:
            yield conexion
        finally:
            conexion.close()

    return GestorConsultaSolicitudes(
        abrir_conexion=abrir_conexion,
        repositorio_consultas=repositorio,
    )


@pytest.mark.parametrize("usuario_id", ["pasajero-1", "conductor-1"])
def test_participantes_pueden_resolver_el_viaje_de_su_solicitud(tmp_path, usuario_id):
    gestor = _crear_gestor(tmp_path)

    resultado = gestor.obtener_contexto("solicitud-1", {"google_id": usuario_id})

    assert resultado == {"viaje_id": "viaje-1"}


@pytest.mark.parametrize("solicitud_id,usuario_id", [
    ("solicitud-1", "otra-cuenta"),
    ("solicitud-inexistente", "pasajero-1"),
])
def test_solicitud_ajena_o_inexistente_devuelve_el_mismo_404(
    tmp_path, solicitud_id, usuario_id,
):
    gestor = _crear_gestor(tmp_path)

    with pytest.raises(ErrorSolicitud) as error:
        gestor.obtener_contexto(solicitud_id, {"google_id": usuario_id})

    assert error.value.codigo == "no_encontrada"
    assert error.value.mensaje == "Solicitud no encontrada."


def test_router_publica_contexto_solo_por_get():
    router = crear_router(lambda: {"google_id": "pasajero-1"})
    contratos = {
        (ruta.path, metodo, ruta.name)
        for ruta in router.routes
        for metodo in getattr(ruta, "methods", set())
    }

    assert (
        "/solicitudes/{solicitud_id}/contexto",
        "GET",
        "contexto_solicitud",
    ) in contratos

def test_listar_por_pasajero_conserva_la_consulta_de_reservas():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY,
            es_demo INTEGER,
            fecha_salida TEXT,
            origen TEXT,
            origen_tipo TEXT,
            origen_evento_id TEXT,
            destino TEXT,
            destino_tipo TEXT,
            destino_evento_id TEXT,
            estado TEXT,
            precio_por_asiento REAL,
            conductor_id TEXT
        );
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY,
            viaje_id TEXT,
            pasajero_id TEXT,
            estado TEXT,
            creado TEXT
        );
        CREATE TABLE usuarios (
            google_id TEXT PRIMARY KEY,
            nombre TEXT,
            foto TEXT
        );
        INSERT INTO viajes VALUES (
            'viaje-1', 0, '2099-01-01T10:00:00Z', 'Origen', 'lugar',
            NULL, 'Destino', 'lugar', NULL, 'publicado', 2500, 'conductor-1'
        );
        INSERT INTO solicitudes_reserva VALUES (
            'solicitud-1', 'viaje-1', 'pasajero-1', 'pendiente', '2098-01-01T10:00:00Z'
        );
        INSERT INTO usuarios VALUES ('conductor-1', 'Conductor', NULL);
        """
    )

    reservas = repositorio.listar_por_pasajero(con, "pasajero-1")

    assert len(reservas) == 1
    assert reservas[0]["id"] == "solicitud-1"
    assert reservas[0]["viaje_id"] == "viaje-1"
    assert reservas[0]["conductor_nombre"] == "Conductor"
    assert reservas[0]["estado_viaje"] == "publicado"
    con.close()
