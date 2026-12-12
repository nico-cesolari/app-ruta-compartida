# Archivo: backend/test_viajes_conductor_paginacion.py
"""Pruebas de paginación keyset del historial de viajes del conductor."""

from __future__ import annotations

import sqlite3
from contextlib import contextmanager

import pytest
from fastapi import APIRouter

from modulos.viajes.casos_uso import busqueda_viajes as casos
from modulos.viajes.persistencia import busqueda_viajes as repositorio
from modulos.viajes.rutas.busqueda_viajes import crear_router


def _conexion():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript("""
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY,
            conductor_id TEXT NOT NULL,
            estado TEXT NOT NULL,
            fecha_salida TEXT NOT NULL
        );
        CREATE INDEX idx_viajes_conductor_fecha_id
            ON viajes (conductor_id, fecha_salida, id);
        CREATE INDEX idx_viajes_conductor_activos_fecha_id
            ON viajes (conductor_id, fecha_salida, id)
            WHERE estado IN ('publicado', 'completo');
    """)
    con.executemany(
        "INSERT INTO viajes (id, conductor_id, estado, fecha_salida) VALUES (?, ?, ?, ?)",
        [
            ("activo-b", "conductor-a", "publicado", "2026-12-10T10:00:00+00:00"),
            ("activo-a", "conductor-a", "completo", "2026-12-10T10:00:00+00:00"),
            ("activo-c", "conductor-a", "publicado", "2026-12-11T10:00:00+00:00"),
            ("cerrado-c", "conductor-a", "finalizado", "2026-12-09T10:00:00+00:00"),
            ("cerrado-b", "conductor-a", "cancelado", "2026-12-09T10:00:00+00:00"),
            ("cerrado-a", "conductor-a", "finalizado", "2026-12-08T10:00:00+00:00"),
            ("privado", "conductor-b", "publicado", "2026-12-01T10:00:00+00:00"),
        ],
    )
    return con


def test_keyset_recupera_activos_primero_y_cerrados_despues_sin_duplicados():
    con = _conexion()
    ids = []
    cursor = None
    while True:
        pagina = repositorio.obtener_ids_viajes_conductor_pagina(
            con, "conductor-a", cursor=cursor, limite=2,
        )
        ids.extend(fila["id"] for fila in pagina["filas"])
        cursor = pagina["siguiente_posicion"]
        if cursor is None:
            break

    assert ids == [
        "activo-a", "activo-b", "activo-c",
        "cerrado-c", "cerrado-b", "cerrado-a",
    ]
    assert len(ids) == len(set(ids))
    con.close()


def test_cursor_de_grupo_activo_puede_continuar_directamente_en_cerrados():
    con = _conexion()
    primera = repositorio.obtener_ids_viajes_conductor_pagina(
        con, "conductor-a", limite=2,
    )
    segunda = repositorio.obtener_ids_viajes_conductor_pagina(
        con, "conductor-a",
        cursor=primera["siguiente_posicion"], limite=2,
    )

    assert [fila["id"] for fila in primera["filas"]] == ["activo-a", "activo-b"]
    assert [fila["id"] for fila in segunda["filas"]] == ["activo-c", "cerrado-c"]
    assert segunda["siguiente_posicion"][0] == 1
    con.close()


def test_pagina_cerrada_usa_fecha_y_id_como_clave_de_continuacion():
    con = _conexion()
    primera = repositorio.obtener_ids_viajes_conductor_pagina(
        con, "conductor-a", limite=3,
    )
    segunda = repositorio.obtener_ids_viajes_conductor_pagina(
        con, "conductor-a",
        cursor=primera["siguiente_posicion"], limite=2,
    )

    assert [fila["id"] for fila in primera["filas"]] == [
        "activo-a", "activo-b", "activo-c",
    ]
    assert [fila["id"] for fila in segunda["filas"]] == [
        "cerrado-c", "cerrado-b",
    ]
    assert segunda["siguiente_posicion"][0] == 1
    con.close()


def test_indices_compuestos_satisfacen_orden_de_ambos_grupos():
    con = _conexion()
    planes = [
        con.execute(
            """EXPLAIN QUERY PLAN
               SELECT id FROM viajes
               WHERE conductor_id = ? AND estado IN ('publicado', 'completo')
               ORDER BY fecha_salida ASC, id ASC LIMIT ?""",
            ("conductor-a", 31),
        ).fetchall(),
        con.execute(
            """EXPLAIN QUERY PLAN
               SELECT id FROM viajes
               WHERE conductor_id = ? AND estado NOT IN ('publicado', 'completo')
               ORDER BY fecha_salida DESC, id DESC LIMIT ?""",
            ("conductor-a", 31),
        ).fetchall(),
    ]
    indices_esperados = (
        "IDX_VIAJES_CONDUCTOR_ACTIVOS_FECHA_ID",
        "IDX_VIAJES_CONDUCTOR_FECHA_ID",
    )
    for plan, indice in zip(planes, indices_esperados):
        detalle = " ".join(str(fila["detail"]) for fila in plan).upper()
        assert indice in detalle
        assert "TEMP B-TREE FOR ORDER BY" not in detalle
    con.close()


def test_busquedas_de_siguiente_pagina_se_posicionan_en_indice_compuesto():
    con = _conexion()
    activos = con.execute(
        """EXPLAIN QUERY PLAN
           SELECT id FROM viajes
           WHERE conductor_id = ?
             AND estado IN ('publicado', 'completo')
             AND (fecha_salida, id) > (?, ?)
           ORDER BY fecha_salida ASC, id ASC LIMIT ?""",
        ("conductor-a", "2026-12-10T10:00:00+00:00", "activo-a", 31),
    ).fetchall()
    cerrados = con.execute(
        """EXPLAIN QUERY PLAN
           SELECT id FROM viajes
           WHERE conductor_id = ?
             AND estado NOT IN ('publicado', 'completo')
             AND (fecha_salida, id) < (?, ?)
           ORDER BY fecha_salida DESC, id DESC LIMIT ?""",
        ("conductor-a", "2026-12-09T10:00:00+00:00", "cerrado-c", 31),
    ).fetchall()

    for plan, indice in (
        (activos, "IDX_VIAJES_CONDUCTOR_ACTIVOS_FECHA_ID"),
        (cerrados, "IDX_VIAJES_CONDUCTOR_FECHA_ID"),
    ):
        detalle = " ".join(str(fila["detail"]) for fila in plan).upper()
        assert indice in detalle
        assert "TEMP B-TREE FOR ORDER BY" not in detalle
    con.close()


def test_cursor_codificado_preserva_grupo_fecha_e_identificador():
    posicion = (1, "2026-12-09T10:00:00+00:00", "viaje-123")
    cursor = casos._codificar_cursor_viajes_conductor(posicion)

    assert casos._decodificar_cursor_viajes_conductor(cursor) == posicion
    with pytest.raises(casos.ErrorFiltrosViaje):
        casos._decodificar_cursor_viajes_conductor("cursor-invalido")


def test_gestor_presenta_lote_paginado_y_rechaza_cursor_invalido(monkeypatch):
    con = _conexion()

    @contextmanager
    def abrir():
        yield con

    gestor = casos.GestorViajesDelConductor(
        abrir_conexion=abrir,
        repositorio_busqueda=repositorio,
        autorizar_rol=lambda _con, _uid, _rol: None,
        consultar_viaje=lambda _con, viaje_id: {"id": viaje_id},
    )
    monkeypatch.setattr(casos, "presentar_fotos_viajes", lambda viajes: viajes)

    pagina = gestor.ejecutar_pagina(
        {"google_id": "conductor-a"}, limite=2,
    )
    assert [viaje["id"] for viaje in pagina["viajes"]] == ["activo-a", "activo-b"]
    assert pagina["siguiente_cursor"]

    with pytest.raises(casos.ErrorFiltrosViaje):
        gestor.ejecutar_pagina(
            {"google_id": "conductor-a"}, cursor="invalido",
        )
    con.close()


def test_router_publica_ruta_paginada_sin_reemplazar_lista_legacy():
    router = crear_router(
        usuario_actual=lambda: {"google_id": "conductor-a"},
        gestor_busqueda=None,
        gestor_viajes_conductor=casos.GestorViajesDelConductor(
            abrir_conexion=lambda: None,
            autorizar_rol=lambda *_args: None,
        ),
    )
    contratos = {
        (ruta.path, metodo, ruta.name)
        for ruta in router.routes
        for metodo in getattr(ruta, "methods", set())
    }

    assert (
        "/mis-viajes-conductor/pagina", "GET", "mis_viajes_pagina",
    ) in contratos
    assert (
        "/mis-viajes-conductor", "GET", "mis_viajes",
    ) in contratos


def test_endpoint_paginado_reenvia_cursor_limite_y_exige_autenticacion():
    from unittest.mock import Mock

    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from modulos.identidad.api import obtener_usuario_actual

    usuario = {"google_id": "conductor-a"}
    gestor = Mock()
    gestor.ejecutar_pagina.return_value = {
        "viajes": [{"id": "viaje-1"}],
        "siguiente_cursor": "cursor-2",
    }
    app = FastAPI()
    app.include_router(crear_router(
        usuario_actual=obtener_usuario_actual,
        gestor_viajes_conductor=gestor,
    ))
    app.dependency_overrides[obtener_usuario_actual] = lambda: usuario
    cliente = TestClient(app)

    respuesta = cliente.get(
        "/mis-viajes-conductor/pagina?limit=2&cursor=abc",
    )
    assert respuesta.status_code == 200
    assert respuesta.json() == {
        "viajes": [{"id": "viaje-1"}],
        "siguiente_cursor": "cursor-2",
    }
    gestor.ejecutar_pagina.assert_called_once_with(usuario, "abc", 2)

    exceso = cliente.get("/mis-viajes-conductor/pagina?limit=101")
    assert exceso.status_code == 422
    gestor.ejecutar_pagina.assert_called_once()

def test_historial_con_muchos_viajes_cerrados_busca_activos_con_indice_parcial():
    con = _conexion()
    cerrados = [
        (
            f"cerrado-{indice:05d}",
            "conductor-a",
            "finalizado",
            f"2020-01-{(indice % 28) + 1:02d}T10:00:00+00:00",
        )
        for indice in range(5000)
    ]
    con.executemany(
        "INSERT INTO viajes (id, conductor_id, estado, fecha_salida) VALUES (?, ?, ?, ?)",
        cerrados,
    )
    con.executemany(
        "INSERT INTO viajes (id, conductor_id, estado, fecha_salida) VALUES (?, ?, ?, ?)",
        [
            ("activo-futuro-b", "conductor-a", "publicado", "2027-01-02T10:00:00+00:00"),
            ("activo-futuro-a", "conductor-a", "completo", "2027-01-01T10:00:00+00:00"),
        ],
    )
    con.execute("ANALYZE")

    plan = con.execute(
        """EXPLAIN QUERY PLAN
           SELECT id FROM viajes
           WHERE conductor_id = ?
             AND estado IN ('publicado', 'completo')
           ORDER BY fecha_salida ASC, id ASC LIMIT ?""",
        ("conductor-a", 31),
    ).fetchall()
    detalle = " ".join(str(fila["detail"]) for fila in plan).upper()
    assert "IDX_VIAJES_CONDUCTOR_ACTIVOS_FECHA_ID" in detalle
    assert "TEMP B-TREE FOR ORDER BY" not in detalle

    pagina = repositorio.obtener_ids_viajes_conductor_pagina(
        con, "conductor-a", limite=1,
    )
    assert [fila["id"] for fila in pagina["filas"]] == ["activo-futuro-a"]
    assert pagina["siguiente_posicion"] == (
        0, "2027-01-01T10:00:00+00:00", "activo-futuro-a",
    )
    con.close()
