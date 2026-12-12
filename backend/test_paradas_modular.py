# Archivo: backend/test_paradas_modular.py
"""Pruebas del ciclo de vida modular de paradas de viaje."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager

import pytest

from modulos.viajes import servicio_paradas as servicio
from modulos.viajes import repositorio_paradas as compatibilidad_repositorio
from modulos.viajes.persistencia import paradas as repositorio
from modulos.viajes.modelos import EstadoParadaBody, ParadaBody
from modulos.viajes.router_paradas import crear_router

ESQUEMA = """
CREATE TABLE viajes (
    id TEXT, conductor_id TEXT, estado TEXT, origen TEXT, destino TEXT
);
CREATE TABLE solicitudes_reserva (
    id TEXT, viaje_id TEXT, pasajero_id TEXT, estado TEXT
);
CREATE TABLE seguimiento_viajes (viaje_id TEXT, iniciado TEXT, finalizado TEXT);
CREATE TABLE paradas_viaje (
    id TEXT, viaje_id TEXT, conductor_id TEXT, orden INTEGER, nombre TEXT,
    latitud REAL, longitud REAL, estado TEXT, creado TEXT, actualizado TEXT
);
INSERT INTO viajes VALUES ('v1', 'conductor-1', 'publicado', 'Bell Ville', 'Villa María');
INSERT INTO solicitudes_reserva VALUES ('r1', 'v1', 'pasajero-1', 'aceptada');
INSERT INTO seguimiento_viajes VALUES ('v1', '2026-11-07T10:00:00+00:00', NULL);
"""


def _conexion() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(ESQUEMA)
    return con


def _parchear_servicio(monkeypatch, con, eventos) -> None:
    @contextmanager
    def abrir_conexion():
        yield con
    monkeypatch.setattr(servicio, "conexion", abrir_conexion)
    monkeypatch.setattr(servicio, "exigir_rol", lambda *args: None)
    monkeypatch.setattr(
        servicio, "registrar_actividad",
        lambda _con, uid, *args: eventos.append(("actividad", uid)),
    )
    monkeypatch.setattr(
        servicio, "notificar",
        lambda _con, uid, *args: eventos.append(("notificacion", uid)),
    )


def test_repositorio_lista_ordenes_y_reordena_al_eliminar() -> None:
    con = _conexion()
    datos = {
        "id": "p1", "viaje_id": "v1", "conductor_id": "conductor-1",
        "orden": 1, "nombre": "Terminal", "latitud": None, "longitud": None,
        "creado": "2026-11-07", "actualizado": "2026-11-07",
    }
    repositorio.insertar_parada(con, datos)
    assert repositorio.obtener_ultima_orden(con, "v1") == 1
    repositorio.eliminar_parada(con, "p1")
    repositorio.reordenar_paradas(con, "v1", 1)
    assert repositorio.listar_paradas(con, "v1") == []
    con.close()


def test_servicio_agrega_actualiza_y_reordena_paradas(monkeypatch) -> None:
    con, eventos = _conexion(), []
    _parchear_servicio(monkeypatch, con, eventos)
    primera = servicio.agregar_parada("v1", ParadaBody(nombre="Terminal"), {"google_id": "conductor-1"})
    segunda = servicio.agregar_parada("v1", ParadaBody(nombre="Plaza"), {"google_id": "conductor-1"})
    actualizada = servicio.actualizar_estado_parada(
        "v1", segunda["id"], EstadoParadaBody(estado="completada"),
        {"google_id": "conductor-1"},
    )
    assert primera["orden"] == 1 and segunda["orden"] == 2
    assert actualizada["estado"] == "completada"
    _verificar_parada_completada(con, segunda["id"], eventos)
    servicio.eliminar_parada("v1", primera["id"], {"google_id": "conductor-1"})
    _verificar_orden_final(con, segunda["id"])
    con.close()


def _verificar_parada_completada(con, parada_id: str, eventos) -> None:
    with pytest.raises(servicio.ErrorParada) as error:
        servicio.eliminar_parada("v1", parada_id, {"google_id": "conductor-1"})
    assert error.value.codigo == 409
    assert ("notificacion", "pasajero-1") in eventos


def _verificar_orden_final(con, parada_id: str) -> None:
    fila = repositorio.obtener_parada(con, "v1", parada_id)
    assert fila["orden"] == 1
    assert fila["estado"] == "completada"


def test_completar_parada_exige_seguimiento_iniciado(monkeypatch) -> None:
    con, eventos = _conexion(), []
    _parchear_servicio(monkeypatch, con, eventos)
    parada = servicio.agregar_parada(
        "v1", ParadaBody(nombre="Terminal"), {"google_id": "conductor-1"}
    )
    con.execute("UPDATE seguimiento_viajes SET iniciado = NULL WHERE viaje_id = 'v1'")
    with pytest.raises(servicio.ErrorParada) as error:
        servicio.actualizar_estado_parada(
            "v1", parada["id"], EstadoParadaBody(estado="completada"),
            {"google_id": "conductor-1"},
        )
    assert error.value.codigo == 409
    con.close()


def test_router_conserva_paths_metodos_y_nombres() -> None:
    router = crear_router(lambda: {"google_id": "conductor-1"})
    contratos = {
        (ruta.path, metodo, ruta.name)
        for ruta in router.routes
        for metodo in getattr(ruta, "methods", set())
    }
    assert ("/viajes/{viaje_id}/paradas", "GET", "listar_paradas_viaje") in contratos
    assert ("/viajes/{viaje_id}/paradas", "POST", "agregar_parada_viaje") in contratos
    assert ("/viajes/{viaje_id}/paradas/{parada_id}/estado", "POST", "actualizar_estado_parada") in contratos
    assert ("/viajes/{viaje_id}/paradas/{parada_id}", "DELETE", "eliminar_parada_viaje") in contratos



def test_fachada_historica_reexporta_persistencia_de_paradas() -> None:
    assert compatibilidad_repositorio.insertar_parada is repositorio.insertar_parada
    assert compatibilidad_repositorio.listar_paradas is repositorio.listar_paradas
    assert compatibilidad_repositorio.reordenar_paradas is repositorio.reordenar_paradas
