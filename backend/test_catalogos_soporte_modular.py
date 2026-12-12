# Archivo: backend/test_catalogos_soporte_modular.py
"""Pruebas de catálogos administrativos de eventos, pagos, paquetes y licencias."""
from __future__ import annotations

import sqlite3

import pytest
from contextlib import contextmanager

from modulos.soporte import (
    router_eventos, router_pagos, router_paquetes, router_licencias,
    servicio_catalogos_panel as servicio,
)


ESQUEMA_CATALOGOS = """
CREATE TABLE usuarios (google_id TEXT, nombre TEXT, email TEXT);
CREATE TABLE eventos (
    id TEXT, nombre TEXT, ubicacion TEXT, fecha_inicio TEXT, descripcion TEXT,
    imagen_url TEXT, icono TEXT, creado TEXT, es_demo INTEGER, creador_id TEXT,
    estado_moderacion TEXT NOT NULL DEFAULT 'aprobado', moderado_por TEXT, moderado_en TEXT
);
CREATE TABLE metodos_pago (
    id TEXT, usuario_id TEXT, tipo TEXT, finalidad TEXT, titular TEXT,
    marca TEXT, ultimos4 TEXT, principal INTEGER, creado TEXT
);
CREATE TABLE paquetes (
    id TEXT, usuario_id TEXT, viaje_id TEXT, viaje_resumen TEXT, descripcion TEXT,
    tamano TEXT, peso_kg REAL, estado TEXT, sena_seguridad REAL,
    estado_pago_sena TEXT, metodo_pago_sena TEXT, creado TEXT, pago_sena_id TEXT
);
CREATE TABLE licencias_conducir (
    usuario_id TEXT, nombre_completo TEXT, estado TEXT, vencimiento TEXT,
    motivo TEXT, validada_en TEXT
);
CREATE TABLE pagos_sena_excedentes (
    id TEXT, pago_id TEXT, paquete_id TEXT, importe_centavos INTEGER,
    moneda_codigo TEXT, estado_conciliacion TEXT, registrado_en TEXT
);
CREATE TABLE pagos_sena_reintegros (
    id TEXT, pago_id TEXT, paquete_id TEXT, importe_centavos INTEGER,
    moneda_codigo TEXT, motivo TEXT, estado TEXT, registrado_en TEXT,
    resuelto_en TEXT, referencia_reintegro TEXT,
    solicitado_por TEXT, solicitado_en TEXT, estado_proveedor TEXT,
    ultimo_error TEXT, detalle_estado TEXT, lease_hasta INTEGER NOT NULL DEFAULT 0
);
INSERT INTO usuarios VALUES ('u1', 'Ana Pérez', 'ana@example.com');
INSERT INTO eventos (
    id, nombre, ubicacion, fecha_inicio, descripcion, imagen_url,
    icono, creado, es_demo, creador_id
) VALUES (
    'e1', 'Festival del Río', 'Bell Ville', '2026-12-10', 'Música',
    NULL, 'music', '2026-11-01', 0, 'u1'
);
INSERT INTO metodos_pago VALUES (
    'm1', 'u1', 'tarjeta', 'pago', 'Ana Pérez', 'Visa', '4242', 1, '2026-11-02'
);
INSERT INTO paquetes VALUES (
    'p1', 'u1', 'v1', 'Bell Ville → Villa María', 'Libros',
    'chico', 2, 'pendiente', 1000, 'pagada', 'mercadopago', '2026-11-03', NULL
);
INSERT INTO licencias_conducir VALUES (
    'u1', 'Ana Pérez', 'validada', '2027-05-01', '', '2026-11-04'
);
INSERT INTO licencias_conducir VALUES (
    'u2', 'Luis Gómez', 'pendiente', '2027-02-01', 'Revisión', NULL
);
INSERT INTO pagos_sena_excedentes VALUES (
    'x1', 'pago-extra-1', 'p1', 100000, 'ARS', 'reintegro_pendiente',
    '2026-11-23T10:00:00+00:00'
);
INSERT INTO pagos_sena_reintegros VALUES (
    'r1', 'pago-extra-1', 'p1', 100000, 'ARS', 'pago_excedente', 'pendiente',
    '2026-11-23T10:00:00+00:00', NULL, NULL,
    NULL, NULL, NULL, NULL, NULL, 0
);
INSERT INTO pagos_sena_reintegros VALUES (
    'r2', 'pago-extra-2', 'p1', 100000, 'ARS', 'paquete_cancelado', 'reintegrado',
    '2026-11-22T10:00:00+00:00', '2026-11-22T11:00:00+00:00', 'refund-2',
    'admin-2', '2026-11-22T11:00:00+00:00', 'approved', NULL, NULL, 0
);
INSERT INTO pagos_sena_reintegros VALUES (
    'r3', 'pago-extra-3', 'p1', 100000, 'ARS', 'paquete_cancelado', 'reintegrado',
    '2026-11-22T10:00:00+00:00', '2026-11-22T11:00:00+00:00', 'refund-3',
    'admin-3', '2026-11-22T11:00:00+00:00', 'approved', NULL, NULL, 0
);
"""


def _conexion(monkeypatch):
    con = sqlite3.connect(":memory:")
    _crear_esquema(con)
    _inyectar_servicio(monkeypatch, con)
    return con


def _crear_esquema(con: sqlite3.Connection) -> None:
    con.row_factory = sqlite3.Row
    con.executescript(ESQUEMA_CATALOGOS)


def _inyectar_servicio(monkeypatch, con: sqlite3.Connection) -> None:
    @contextmanager
    def abrir():
        yield con
    monkeypatch.setattr(servicio, "conexion", abrir)
    monkeypatch.setattr(servicio, "_autorizar_admin", lambda token: {"sub": "admin"})


def test_catalogo_eventos_filtra_por_nombre_y_ubicacion(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    resultado = servicio.listar_eventos("festival", 20, 0, "token-admin")
    assert resultado["total"] == 1
    assert resultado["items"][0]["id"] == "e1"
    assert resultado["items"][0]["creador"] == "Ana Pérez"
    con.close()


def test_catalogo_metodos_pago_presenta_principal_como_booleano(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    resultado = servicio.listar_metodos_pago("visa", 20, 0, "token-admin")
    assert resultado["total"] == 1
    assert resultado["items"][0]["principal"] is True
    assert resultado["items"][0]["finalidad"] == "pago"
    con.close()


def test_catalogo_paquetes_filtra_por_estado_y_viaje(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    resultado = servicio.listar_paquetes("villa maría", 20, 0, "token-admin")
    assert resultado["total"] == 1
    assert resultado["items"][0]["id"] == "p1"
    assert resultado["items"][0]["estado_pago_sena"] == "pagada"
    con.close()


def test_catalogo_pagos_sena_lista_cola_unificada_de_reintegros(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    resultado = servicio.listar_pagos_sena_reintegros(
        "pago-extra", 20, 0, "token-admin",
    )
    assert resultado["total"] == 1
    fila = resultado["items"][0]
    assert fila["pago_id"] == "pago-extra-1"
    assert fila["paquete_id"] == "p1"
    assert fila["importe_centavos"] == 100000
    assert fila["motivo"] == "pago_excedente"
    assert fila["estado"] == "pendiente"
    assert fila["usuario"] == "Ana Pérez"
    assert resultado["resumen"] == {"pendiente": 1}
    assert fila["moneda_decimales"] == 2
    con.close()


def test_catalogo_reintegros_expone_vencimiento_del_lease_sin_revelar_token(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    con.execute(
        """UPDATE pagos_sena_reintegros
           SET estado = 'solicitando', lease_hasta = 1800000000
           WHERE id = 'r1'"""
    )

    resultado = servicio.listar_pagos_sena_reintegros(
        "", 20, 0, "token-admin", estado="solicitando",
    )

    assert resultado["total"] == 1
    fila = resultado["items"][0]
    assert fila["id"] == "r1"
    assert fila["lease_hasta"] == 1800000000
    assert "lease_token" not in fila
    con.close()


def test_catalogo_reintegros_filtra_estado_y_pagina_con_orden_estable(monkeypatch) -> None:
    con = _conexion(monkeypatch)

    primera_pagina = servicio.listar_pagos_sena_reintegros(
        "", 1, 0, "token-admin", estado="reintegrado",
    )
    segunda_pagina = servicio.listar_pagos_sena_reintegros(
        "", 1, 1, "token-admin", estado="reintegrado",
    )

    assert primera_pagina["total"] == 2
    assert primera_pagina["items"][0]["id"] == "r3"
    assert segunda_pagina["total"] == 2
    assert segunda_pagina["items"][0]["id"] == "r2"
    assert primera_pagina["resumen"] == {
        "pendiente": 1, "reintegrado": 2,
    }
    con.close()


def test_catalogo_reintegros_rechaza_filtro_de_estado_invalido(monkeypatch) -> None:
    from fastapi import HTTPException

    con = _conexion(monkeypatch)
    try:
        servicio.listar_pagos_sena_reintegros(
            "", 20, 0, "token-admin", estado="inventado",
        )
        raise AssertionError("No debía aceptar estados desconocidos")
    except HTTPException as error:
        assert error.status_code == 422
    con.close()


def test_catalogo_pagos_excedentes_muestra_importe_y_estado_de_reintegro(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    resultado = servicio.listar_pagos_sena_excedentes(
        "pago-extra", 20, 0, "token-admin",
    )
    assert resultado["total"] == 1
    assert resultado["items"][0]["pago_id"] == "pago-extra-1"
    assert resultado["items"][0]["paquete_id"] == "p1"
    assert resultado["items"][0]["importe_centavos"] == 100000
    assert resultado["items"][0]["moneda_codigo"] == "ARS"
    assert resultado["items"][0]["estado_conciliacion"] == "reintegro_pendiente"
    assert resultado["items"][0]["usuario"] == "Ana Pérez"
    con.close()


def test_catalogo_licencias_prioriza_pendientes(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    resultado = servicio.listar_licencias("", 20, 0, "token-admin")
    assert resultado["total"] == 2
    assert resultado["items"][0]["estado"] == "pendiente"
    assert resultado["items"][1]["estado"] == "validada"
    con.close()


def test_routers_catalogos_conservan_paths_y_nombres() -> None:
    contratos = []
    for modulo in (router_eventos, router_pagos, router_paquetes, router_licencias):
        contratos.extend(
            (ruta.path, metodo, ruta.name)
            for ruta in modulo.router.routes
            for metodo in getattr(ruta, "methods", set())
        )
    assert ("/mobile/soporte/admin/eventos", "GET", "admin_eventos") in contratos
    assert ("/mobile/soporte/admin/pagos", "GET", "admin_pagos") in contratos
    assert (
        "/mobile/soporte/admin/pagos/senas-excedentes",
        "GET", "admin_pagos_senas_excedentes",
    ) in contratos
    assert (
        "/mobile/soporte/admin/pagos/reintegros-sena",
        "GET", "admin_pagos_sena_reintegros",
    ) in contratos
    assert (
        "/mobile/soporte/admin/pagos/reintegros-sena/{reintegro_id}/solicitar",
        "POST", "admin_solicitar_reintegro_sena",
    ) in contratos
    assert (
        "/mobile/soporte/admin/pagos/reintegros-sena/{reintegro_id}/historial",
        "GET", "admin_historial_reintegro_sena",
    ) in contratos
    assert ("/mobile/soporte/admin/paquetes", "GET", "admin_paquetes") in contratos
    assert ("/mobile/soporte/admin/licencias", "GET", "admin_licencias") in contratos


def test_gestor_soporte_solicita_reintegro_con_el_actor_administrativo(monkeypatch) -> None:
    from modulos.pagos import api as pagos_api
    from modulos.soporte.casos_uso.catalogos_panel import GestorCatalogosPanel

    llamadas = []
    monkeypatch.setattr(
        pagos_api, "solicitar_reintegro_sena",
        lambda reintegro_id, actor_id: llamadas.append((reintegro_id, actor_id)) or {
            "reintegro_id": reintegro_id, "estado": "en_proceso",
        },
    )
    gestor = GestorCatalogosPanel(
        autorizar_admin=lambda token: {"sub": "admin-123", "support_role": "finanzas"},
    )

    resultado = gestor.solicitar_reintegro_sena("reintegro-1", "token-valido")

    assert resultado["estado"] == "en_proceso"
    assert llamadas == [("reintegro-1", "admin-123")]


def test_gestor_soporte_consulta_historial_autorizado(monkeypatch) -> None:
    from modulos.pagos import api as pagos_api
    from modulos.soporte.casos_uso.catalogos_panel import GestorCatalogosPanel

    monkeypatch.setattr(pagos_api, "existe_reintegro_sena", lambda reintegro_id: True)
    monkeypatch.setattr(
        pagos_api, "listar_historial_reintegro_sena",
        lambda reintegro_id: [{"id": "evento-1", "actor_id": "admin-123"}],
    )
    gestor = GestorCatalogosPanel(
        autorizar_admin=lambda token: {"sub": "admin-123"},
    )

    resultado = gestor.listar_historial_reintegro_sena("reintegro-1", "token-valido")

    assert resultado["reintegro_id"] == "reintegro-1"
    assert resultado["items"][0]["actor_id"] == "admin-123"


def test_endpoint_de_solicitud_de_reintegro_aplica_rate_limit(monkeypatch) -> None:
    from modulos.soporte.rutas import pagos as rutas_pagos

    limites = []
    monkeypatch.setattr(rutas_pagos, "_limitar_envios", lambda request: limites.append(request))
    monkeypatch.setattr(
        rutas_pagos.gestor, "solicitar_reintegro_sena",
        lambda reintegro_id, token: {"reintegro_id": reintegro_id, "estado": "reintegrado"},
    )
    request = object()

    resultado = rutas_pagos.admin_solicitar_reintegro_sena(
        "reintegro-1", request, "token-valido",
    )

    assert resultado["estado"] == "reintegrado"
    assert limites == [request]


def test_gestor_soporte_rechaza_reintegro_a_operador(monkeypatch) -> None:
    from fastapi import HTTPException
    from modulos.pagos import api as pagos_api
    from modulos.soporte.casos_uso.catalogos_panel import GestorCatalogosPanel

    llamadas = []
    monkeypatch.setattr(
        pagos_api, "solicitar_reintegro_sena",
        lambda *args: llamadas.append(args),
    )
    gestor = GestorCatalogosPanel(
        autorizar_admin=lambda _token: {
            "sub": "admin-operador", "support_role": "operador",
        },
    )

    with pytest.raises(HTTPException) as error:
        gestor.solicitar_reintegro_sena("reintegro-1", "token-operador")

    assert error.value.status_code == 403
    assert llamadas == []


def test_gestor_soporte_rechaza_reintegro_a_lector(monkeypatch) -> None:
    from fastapi import HTTPException
    from modulos.soporte.casos_uso.catalogos_panel import GestorCatalogosPanel

    gestor = GestorCatalogosPanel(
        autorizar_admin=lambda _token: {
            "sub": "admin-lector", "support_role": "lector",
        },
    )

    with pytest.raises(HTTPException) as error:
        gestor.solicitar_reintegro_sena("reintegro-1", "token-lector")

    assert error.value.status_code == 403


def test_gestor_soporte_registra_actor_finanzas_en_solicitud_de_reintegro(monkeypatch) -> None:
    from modulos.pagos import api as pagos_api
    from modulos.soporte.casos_uso.catalogos_panel import GestorCatalogosPanel

    llamadas = []
    monkeypatch.setattr(
        pagos_api, "solicitar_reintegro_sena",
        lambda reintegro_id, actor_id: llamadas.append((reintegro_id, actor_id)) or {
            "reintegro_id": reintegro_id, "estado": "en_proceso",
        },
    )
    gestor = GestorCatalogosPanel(
        autorizar_admin=lambda _token: {
            "sub": "admin-finanzas", "support_role": "finanzas",
        },
    )

    resultado = gestor.solicitar_reintegro_sena("reintegro-2", "token-finanzas")

    assert resultado["estado"] == "en_proceso"
    assert llamadas == [("reintegro-2", "admin-finanzas")]
