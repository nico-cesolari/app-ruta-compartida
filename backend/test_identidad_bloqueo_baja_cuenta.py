# Archivo: backend/test_identidad_bloqueo_baja_cuenta.py
"""Regresiones para impedir escrituras de Identidad tras anonimizar una cuenta."""

from __future__ import annotations

import sqlite3
from contextlib import contextmanager

import pytest

from modulos.identidad.errores import ErrorIdentidad
from modulos.identidad.persistencia import cuentas, licencias, perfiles, vehiculos


def _preparar_usuario_eliminado(con):
    con.execute(
        """CREATE TABLE usuarios (
            google_id TEXT PRIMARY KEY,
            eliminada_en TEXT
        )"""
    )
    con.execute(
        "INSERT INTO usuarios (google_id, eliminada_en) VALUES (?, ?)",
        ("usuario-eliminado", "2026-12-03T00:00:00Z"),
    )
    con.commit()


def _inyectar_conexion(monkeypatch, modulo, con):
    @contextmanager
    def abrir():
        try:
            yield con
            con.commit()
        except Exception:
            con.rollback()
            raise

    monkeypatch.setattr(modulo, "conexion", abrir)


def _registrar_bloqueo(monkeypatch):
    bloqueos = []
    monkeypatch.setattr(
        cuentas,
        "bloquear_recurso",
        lambda _con, recurso: bloqueos.append(recurso),
    )
    return bloqueos


def test_bloquear_cuenta_activa_rechaza_una_cuenta_anonimizada(monkeypatch):
    con = sqlite3.connect(":memory:")
    _preparar_usuario_eliminado(con)
    bloqueos = _registrar_bloqueo(monkeypatch)

    with pytest.raises(ErrorIdentidad) as error:
        cuentas.bloquear_cuenta_activa(con, "usuario-eliminado")

    assert error.value.codigo_http == 404
    assert bloqueos == ["cuenta:usuario-eliminado"]
    con.close()


def test_actualizar_perfil_no_reintroduce_datos_personales_tras_la_baja(monkeypatch):
    con = sqlite3.connect(":memory:")
    _preparar_usuario_eliminado(con)
    _inyectar_conexion(monkeypatch, perfiles, con)
    _registrar_bloqueo(monkeypatch)

    with pytest.raises(ErrorIdentidad) as error:
        perfiles.actualizar_perfil("usuario-eliminado", {"nombre": "Nombre recuperado"})

    assert error.value.codigo_http == 404
    nombre = con.execute(
        "SELECT google_id FROM usuarios WHERE google_id = ?",
        ("usuario-eliminado",),
    ).fetchone()[0]
    assert nombre == "usuario-eliminado"
    con.close()


def test_guardar_perfil_conductor_no_recrea_la_ficha_de_una_cuenta_eliminada(monkeypatch):
    con = sqlite3.connect(":memory:")
    _preparar_usuario_eliminado(con)
    _inyectar_conexion(monkeypatch, perfiles, con)
    _registrar_bloqueo(monkeypatch)

    with pytest.raises(ErrorIdentidad) as error:
        perfiles.guardar_perfil_conductor({
            "usuario_id": "usuario-eliminado",
            "marca_modelo": "Toyota Corolla",
            "marca": "Toyota",
            "modelo": "Corolla",
            "version": None,
            "anio": 2023,
            "patente": "AA123BB",
            "color": "Blanco",
            "foto_vehiculo": "vehiculos/usuario-eliminado/foto.jpg",
            "creado": "2026-12-03T00:00:00Z",
            "actualizado": "2026-12-03T00:00:00Z",
        })

    assert error.value.codigo_http == 404
    assert con.execute(
        "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'perfiles_conductor'"
    ).fetchone()[0] == 0
    con.close()


def test_crear_vehiculo_no_asocia_un_vehiculo_a_una_cuenta_eliminada(monkeypatch):
    con = sqlite3.connect(":memory:")
    _preparar_usuario_eliminado(con)
    _inyectar_conexion(monkeypatch, vehiculos, con)
    _registrar_bloqueo(monkeypatch)

    with pytest.raises(ErrorIdentidad) as error:
        vehiculos.crear_vehiculo(
            "usuario-eliminado",
            {
                "marca_modelo": "Toyota Corolla",
                "tipo_vehiculo": "auto",
                "anio": 2023,
                "patente": "AA123BB",
                "foto_vehiculo": "vehiculos/usuario-eliminado/foto.jpg",
            },
        )

    assert error.value.codigo_http == 404
    assert con.execute(
        "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'vehiculos_conductor'"
    ).fetchone()[0] == 0
    con.close()


def test_guardar_licencia_no_recrea_documentacion_tras_la_baja(monkeypatch):
    con = sqlite3.connect(":memory:")
    _preparar_usuario_eliminado(con)
    _inyectar_conexion(monkeypatch, licencias, con)
    _registrar_bloqueo(monkeypatch)

    with pytest.raises(ErrorIdentidad) as error:
        licencias.guardar_licencia_conducir({
            "usuario_id": "usuario-eliminado",
            "imagen": "identidad/usuario-eliminado/licencia.jpg",
            "estado": "pendiente",
            "vencimiento": "2030-01-01",
            "motivo": "",
            "validada_en": None,
            "consentimiento_analisis_ia": 1,
            "consentimiento_analisis_ia_en": "2026-12-03T00:00:00Z",
            "consentimiento_analisis_ia_version": "licencia-openai-v1",
        })

    assert error.value.codigo_http == 404
    assert con.execute(
        "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'licencias_conducir'"
    ).fetchone()[0] == 0
    con.close()


def test_cambio_de_roles_no_recrea_roles_tras_la_baja(monkeypatch):
    from contextlib import contextmanager

    from modulos.identidad.modelos import RolesBody
    from modulos.viajes.casos_uso.roles import GestorRolesViaje

    con = sqlite3.connect(":memory:")
    _preparar_usuario_eliminado(con)
    _registrar_bloqueo(monkeypatch)

    @contextmanager
    def abrir():
        yield con

    gestor = GestorRolesViaje(abrir_conexion=abrir)

    with pytest.raises(ErrorIdentidad) as error:
        gestor.actualizar(
            RolesBody(roles=["pasajero"]),
            {"google_id": "usuario-eliminado"},
        )

    assert error.value.codigo_http == 404
    con.close()


def test_recoleccion_storage_incluye_fotos_actuales_y_snapshots_historicos():
    from modulos.identidad.persistencia.objetos_privados import listar_objetos_de_cuenta

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE usuarios (
            google_id TEXT PRIMARY KEY, foto TEXT, eliminada_en TEXT
        );
        CREATE TABLE perfiles_conductor (
            usuario_id TEXT PRIMARY KEY, foto_vehiculo TEXT
        );
        CREATE TABLE licencias_conducir (
            usuario_id TEXT PRIMARY KEY, imagen TEXT
        );
        CREATE TABLE vehiculos_conductor (
            id TEXT PRIMARY KEY, usuario_id TEXT, foto_vehiculo TEXT
        );
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY, conductor_id TEXT, vehiculo_foto_snapshot TEXT
        );
        INSERT INTO usuarios VALUES
            ('u1', 'identidad/u1/perfil/avatar.jpg', NULL);
        INSERT INTO perfiles_conductor VALUES
            ('u1', 'vehiculos/u1/legacy/principal.jpg');
        INSERT INTO licencias_conducir VALUES
            ('u1', 'licencias/u1/documento.jpg');
        INSERT INTO vehiculos_conductor VALUES
            ('v1', 'u1', 'vehiculos/u1/v1/foto.jpg');
        INSERT INTO viajes VALUES
            ('viaje-1', 'u1', 'vehiculos/u1/historico/snapshot.jpg');
        """
    )

    rutas = listar_objetos_de_cuenta(con, "u1")

    assert rutas == sorted([
        "identidad/u1/perfil/avatar.jpg",
        "licencias/u1/documento.jpg",
        "vehiculos/u1/legacy/principal.jpg",
        "vehiculos/u1/v1/foto.jpg",
        "vehiculos/u1/historico/snapshot.jpg",
    ])
    con.close()
