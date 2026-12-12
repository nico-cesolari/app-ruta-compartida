# Archivo: backend/test_paginacion_paquetes.py
"""Pruebas de paginación keyset de paquetes propios y recibidos."""

from __future__ import annotations

import sqlite3

import pytest

from modulos.pagos.persistencia import paquetes as repositorio


def _conexion():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript("""
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY, conductor_id TEXT NOT NULL, es_demo INTEGER DEFAULT 0
        );
        CREATE TABLE paquetes (
            id TEXT PRIMARY KEY,
            usuario_id TEXT NOT NULL,
            viaje_id TEXT NOT NULL,
            estado TEXT NOT NULL,
            creado INTEGER NOT NULL,
            creado_iso TEXT,
            sena_seguridad REAL DEFAULT 1000,
            sena_seguridad_centavos INTEGER DEFAULT 100000,
            moneda_sena_codigo TEXT DEFAULT 'ARS'
        );
        CREATE INDEX idx_paquetes_usuario_cursor
            ON paquetes (usuario_id, creado DESC, id DESC);
        CREATE INDEX idx_paquetes_viaje_cursor
            ON paquetes (viaje_id, creado DESC, id DESC);
        INSERT INTO viajes (id, conductor_id, es_demo) VALUES
            ('viaje-a1', 'conductor-a', 0),
            ('viaje-a2', 'conductor-a', 0),
            ('viaje-b1', 'conductor-b', 0);
    """)
    return con


def _insertar(con, paquete_id, usuario, viaje, creado, estado="pendiente_pago"):
    con.execute(
        """INSERT INTO paquetes
           (id, usuario_id, viaje_id, estado, creado, creado_iso,
            sena_seguridad, sena_seguridad_centavos, moneda_sena_codigo)
           VALUES (?, ?, ?, ?, ?, ?, 1000, 100000, 'ARS')""",
        (
            paquete_id, usuario, viaje, estado, creado,
            f"2026-11-24T10:{creado % 60:02d}:00+00:00",
        ),
    )


def test_listado_propio_recorre_todas_las_paginas_sin_duplicados():
    con = _conexion()
    for paquete_id, creado in (
        ("paquete-a", 70),
        ("paquete-b", 80),
        ("paquete-c", 90),
        ("paquete-e", 100),
        ("paquete-f", 100),
    ):
        _insertar(con, paquete_id, "usuario-a", "viaje-a1", creado)
    _insertar(con, "paquete-privado", "usuario-b", "viaje-b1", 1000)

    ids = []
    cursor = None
    while True:
        pagina = repositorio.listar_paquetes_pagina(
            con, "usuario-a", cursor=cursor, limite=2,
        )
        ids.extend(paquete["id"] for paquete in pagina["paquetes"])
        cursor = pagina["siguiente_cursor"]
        if cursor is None:
            break

    assert ids == [
        "paquete-f", "paquete-e", "paquete-c", "paquete-b", "paquete-a",
    ]
    assert len(ids) == len(set(ids))
    con.close()


def test_listado_recibido_filtra_por_conductor_y_excluye_cancelados():
    con = _conexion()
    _insertar(con, "paquete-a", "usuario-1", "viaje-a1", 100)
    _insertar(con, "paquete-b", "usuario-2", "viaje-a2", 100)
    _insertar(con, "paquete-c", "usuario-3", "viaje-a1", 90, "aceptado")
    _insertar(con, "paquete-d", "usuario-4", "viaje-a2", 80, "cancelado")
    _insertar(con, "paquete-privado", "usuario-5", "viaje-b1", 1000)

    primera = repositorio.listar_paquetes_recibidos_pagina(
        con, "conductor-a", limite=2,
    )
    segunda = repositorio.listar_paquetes_recibidos_pagina(
        con, "conductor-a", cursor=primera["siguiente_cursor"], limite=2,
    )

    ids = [
        paquete["id"] for paquete in primera["paquetes"] + segunda["paquetes"]
    ]
    assert ids == ["paquete-b", "paquete-a", "paquete-c"]
    assert primera["siguiente_cursor"] is not None
    assert segunda["siguiente_cursor"] is None
    con.close()


def test_cursor_invalido_se_rechaza_sin_consultar_datos():
    con = _conexion()
    with pytest.raises(ValueError, match="cursor"):
        repositorio.listar_paquetes_pagina(
            con, "usuario-a", cursor="esto-no-es-un-cursor", limite=10,
        )
    con.close()


def test_listado_propio_usa_indice_compuesto_de_cursor():
    con = _conexion()
    plan = con.execute(
        """EXPLAIN QUERY PLAN
           SELECT p.*, COALESCE(v.es_demo, 0) AS es_demo
           FROM paquetes p LEFT JOIN viajes v ON v.id = p.viaje_id
           WHERE p.usuario_id = ?
             AND (p.creado, p.id) < (?, ?)
           ORDER BY p.creado DESC, p.id DESC LIMIT ?""",
        ("usuario-a", 100, "paquete-z", 31),
    ).fetchall()
    detalle = " ".join(str(fila["detail"]) for fila in plan)
    assert "idx_paquetes_usuario_cursor" in detalle
    con.close()



def test_cursor_y_limite_tienen_topes_de_seguridad():
    from modulos.pagos.paginacion_paquetes import (
        CursorPaquetesInvalido, limitar_pagina, decodificar_cursor,
    )
    import base64
    import json

    assert limitar_pagina(1000) == 100
    assert limitar_pagina(0) == 1
    assert limitar_pagina(None) == 30

    cursor_extremo = base64.urlsafe_b64encode(
        json.dumps({"creado": 10 ** 100, "id": "paquete"}).encode("utf-8")
    ).decode("ascii").rstrip("=")
    with pytest.raises(CursorPaquetesInvalido):
        decodificar_cursor(cursor_extremo)



def test_rutas_paginadas_validan_limite_y_reenvian_cursor():
    from unittest.mock import Mock

    from fastapi import APIRouter, FastAPI
    from fastapi.testclient import TestClient

    from modulos.identidad.api import obtener_usuario_actual
    from modulos.pagos.rutas.paquetes_operaciones import registrar_rutas_operativas

    usuario = {"google_id": "usuario-a"}
    gestor = Mock()
    gestor.listar_mios_pagina.return_value = {
        "paquetes": [{"id": "paquete-1"}],
        "siguiente_cursor": "cursor-siguiente",
    }
    gestor.listar_recibidos_pagina.return_value = {
        "paquetes": [], "siguiente_cursor": None,
    }
    router = APIRouter()
    registrar_rutas_operativas(router, gestor)
    app = FastAPI()
    app.include_router(router)
    app.dependency_overrides[obtener_usuario_actual] = lambda: usuario
    cliente = TestClient(app)

    respuesta = cliente.get("/paquetes/pagina?limite=2&cursor=abc")
    assert respuesta.status_code == 200
    assert respuesta.json() == {
        "paquetes": [{"id": "paquete-1"}],
        "siguiente_cursor": "cursor-siguiente",
    }
    gestor.listar_mios_pagina.assert_called_once_with(usuario, "abc", 2)

    exceso = cliente.get("/paquetes/pagina?limite=101")
    assert exceso.status_code == 422
    gestor.listar_mios_pagina.assert_called_once()
