# Archivo: backend/test_idempotencia_solicitudes.py
"""Regresiones de idempotencia para la creación de reservas."""
from __future__ import annotations

import sqlite3

import pytest

from compartido.migraciones import _crear_idempotencia_solicitudes
from modulos.viajes.casos_uso.solicitudes_creacion import (
    ErrorSolicitudCreacion,
    _hash_clave_idempotencia,
    _huella_solicitud,
)
from modulos.viajes.modelos import SolicitudBody
from modulos.viajes.persistencia import solicitudes_creacion as repositorio


def test_clave_idempotencia_se_almacena_como_hash_y_es_determinista():
    clave = "reserva-movil-2026-0001"
    digest = _hash_clave_idempotencia(clave)

    assert digest == _hash_clave_idempotencia(clave)
    assert len(digest) == 64
    assert clave not in digest


@pytest.mark.parametrize("clave", ["", "corta", "clave\ncon salto", "x" * 129])
def test_clave_idempotencia_invalida_se_rechaza(clave):
    with pytest.raises(ErrorSolicitudCreacion) as error:
        _hash_clave_idempotencia(clave)
    assert error.value.codigo == 400


def test_huella_de_solicitud_es_estable_y_depende_del_viaje_y_del_body():
    body = SolicitudBody(cantidad_asientos=1, asientos_ids=["seat-1"])
    mismo_body = SolicitudBody(asientos_ids=["seat-1"], cantidad_asientos=1)
    otro_body = SolicitudBody(cantidad_asientos=1, asientos_ids=["seat-2"])

    assert _huella_solicitud("viaje-1", body) == _huella_solicitud("viaje-1", mismo_body)
    assert _huella_solicitud("viaje-1", body) != _huella_solicitud("viaje-2", body)
    assert _huella_solicitud("viaje-1", body) != _huella_solicitud("viaje-1", otro_body)


def test_reintento_con_la_misma_clave_reutiliza_la_solicitud_existente(monkeypatch):
    from contextlib import contextmanager

    from modulos.viajes.casos_uso.solicitudes_creacion import GestorCreacionSolicitud

    usuario = {"google_id": "usuario-1"}
    body = SolicitudBody(cantidad_asientos=1, asientos_ids=["seat-1"])
    huella = _huella_solicitud("viaje-1", body)
    fila = {"id": "solicitud-original", "estado": "pendiente"}
    consultas = []

    class Conexion:
        pass

    @contextmanager
    def abrir_conexion():
        yield Conexion()

    monkeypatch.setattr(
        "modulos.viajes.casos_uso.solicitudes_creacion.repositorio.obtener_idempotencia",
        lambda *_: {"huella_solicitud": huella, "solicitud_id": "solicitud-original"},
    )
    monkeypatch.setattr(
        "modulos.viajes.casos_uso.solicitudes_creacion.repositorio.obtener_solicitud",
        lambda _con, solicitud_id: consultas.append(solicitud_id) or fila,
    )
    monkeypatch.setattr(
        "modulos.viajes.casos_uso.solicitudes_creacion.presentar_solicitud",
        lambda registro: {"id": registro["id"], "estado": registro["estado"]},
    )

    gestor = GestorCreacionSolicitud(
        abrir_conexion=abrir_conexion,
        bloquear=lambda *_: None,
        autorizar_rol=lambda *_: None,
    )
    resultado = gestor.ejecutar(
        "viaje-1", body, usuario, "reserva-movil-2026-0002",
    )

    assert resultado == {"id": "solicitud-original", "estado": "pendiente"}
    assert consultas == ["solicitud-original"]


def test_reutilizar_clave_con_otro_contenido_devuelve_conflicto(monkeypatch):
    from contextlib import contextmanager

    from modulos.viajes.casos_uso.solicitudes_creacion import GestorCreacionSolicitud

    @contextmanager
    def abrir_conexion():
        yield object()

    monkeypatch.setattr(
        "modulos.viajes.casos_uso.solicitudes_creacion.repositorio.obtener_idempotencia",
        lambda *_: {"huella_solicitud": "0" * 64, "solicitud_id": "solicitud-original"},
    )
    gestor = GestorCreacionSolicitud(
        abrir_conexion=abrir_conexion,
        bloquear=lambda *_: None,
        autorizar_rol=lambda *_: None,
    )

    with pytest.raises(ErrorSolicitudCreacion) as error:
        gestor.ejecutar(
            "viaje-1",
            SolicitudBody(cantidad_asientos=1, asientos_ids=["seat-1"]),
            {"google_id": "usuario-1"},
            "reserva-movil-2026-0003",
        )
    assert error.value.codigo == 409


def test_migracion_idempotencia_es_repetible_y_crea_clave_unica_por_cuenta():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row

    _crear_idempotencia_solicitudes(con)
    _crear_idempotencia_solicitudes(con)

    repositorio.registrar_idempotencia(
        con, "usuario-1", "a" * 64, "b" * 64, "solicitud-1", "2026-11-24T10:00:00Z",
    )
    encontrada = repositorio.obtener_idempotencia(con, "usuario-1", "a" * 64)
    assert encontrada["solicitud_id"] == "solicitud-1"
    assert encontrada["huella_solicitud"] == "b" * 64

    with pytest.raises(sqlite3.IntegrityError):
        repositorio.registrar_idempotencia(
            con, "usuario-1", "a" * 64, "c" * 64, "solicitud-2", "2026-11-24T10:01:00Z",
        )

    # La misma clave puede existir en otra cuenta sin filtrar ni colisionar.
    repositorio.registrar_idempotencia(
        con, "usuario-2", "a" * 64, "c" * 64, "solicitud-3", "2026-11-24T10:02:00Z",
    )
    assert repositorio.obtener_idempotencia(con, "usuario-2", "a" * 64)["solicitud_id"] == "solicitud-3"
    con.close()
