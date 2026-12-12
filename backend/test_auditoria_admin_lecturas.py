# Archivo: backend/test_auditoria_admin_lecturas.py
"""Auditoría de lecturas administrativas y diferenciación de actores."""

import sqlite3
from contextlib import contextmanager

from starlette.requests import Request

from modulos.soporte import auditoria


def _request(path: str, method: str = "GET", headers=None) -> Request:
    return Request({
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": method,
        "scheme": "http",
        "path": path,
        "raw_path": path.encode(),
        "query_string": b"",
        "root_path": "",
        "headers": headers or [],
        "server": ("localhost", 80),
        "client": ("127.0.0.1", 1234),
    })


def test_lecturas_administrativas_quedan_dentro_del_perimetro_de_auditoria():
    assert auditoria._debe_auditar(
        _request("/mobile/soporte/admin/usuarios", "GET")
    )
    assert auditoria._debe_auditar(
        _request("/mobile/soporte/tickets/admin", "GET")
    )
    assert auditoria._debe_auditar(
        _request("/mobile/soporte/admin/licencias", "GET")
    )


def test_no_se_audita_login_ni_lectura_comun_de_perfil_usuario():
    assert not auditoria._debe_auditar(
        _request("/mobile/soporte/admin/login", "POST")
    )
    assert not auditoria._debe_auditar(
        _request("/mobile/me", "GET")
    )
    assert not auditoria._debe_auditar(
        _request("/mobile/soporte/mis-tickets", "GET")
    )


def test_actor_admin_se_guarda_separado_de_un_usuario_de_la_app(monkeypatch):
    monkeypatch.setattr(
        auditoria,
        "_autorizar_admin",
        lambda token: {"sub": "admin-operaciones", "role": "dashboard_admin"},
    )
    request = _request(
        "/mobile/soporte/admin/usuarios",
        headers=[(b"x-support-admin-token", b"token-admin-valido")],
    )

    actor = auditoria._actor_auditado(request)

    assert actor == {
        "usuario_id": None,
        "actor_tipo": "admin",
        "actor_identificador": "admin-operaciones",
    }


def test_persistencia_registra_actor_admin_sin_asociarlo_a_un_usuario(monkeypatch):
    con = sqlite3.connect(":memory:")
    con.execute(
        """CREATE TABLE actividad_sistema (
            id TEXT PRIMARY KEY, usuario_id TEXT, metodo TEXT NOT NULL,
            ruta TEXT NOT NULL, accion TEXT NOT NULL, estado_http INTEGER NOT NULL,
            creado TEXT NOT NULL, actor_tipo TEXT NOT NULL DEFAULT 'usuario',
            actor_identificador TEXT
        )"""
    )

    @contextmanager
    def abrir_conexion():
        yield con

    monkeypatch.setattr(auditoria, "conexion", abrir_conexion)
    actor = {
        "usuario_id": None,
        "actor_tipo": "admin",
        "actor_identificador": "admin-operaciones",
    }

    auditoria._insertar_actividad(
        actor,
        "GET",
        "/mobile/soporte/admin/usuarios",
        "GET /mobile/soporte/admin/usuarios",
        200,
    )

    fila = con.execute(
        """SELECT usuario_id, metodo, ruta, actor_tipo, actor_identificador
           FROM actividad_sistema"""
    ).fetchone()
    assert fila == (
        None,
        "GET",
        "/mobile/soporte/admin/usuarios",
        "admin",
        "admin-operaciones",
    )
    con.close()


def test_validar_sesion_y_guardar_auditoria_no_bloquean_el_event_loop(monkeypatch):
    import asyncio
    import threading
    from types import SimpleNamespace

    hilo_principal = threading.get_ident()
    hilos = {}

    def validar_actor(_request):
        hilos["autorizacion"] = threading.get_ident()
        return {
            "usuario_id": None,
            "actor_tipo": "admin",
            "actor_identificador": "admin-operaciones",
        }

    def guardar(_request, _actor, _status):
        hilos["persistencia"] = threading.get_ident()

    async def siguiente(_request):
        return SimpleNamespace(status_code=200)

    monkeypatch.setattr(auditoria, "_debe_auditar", lambda _request: True)
    monkeypatch.setattr(auditoria, "_actor_auditado", validar_actor)
    monkeypatch.setattr(auditoria, "_guardar_actividad", guardar)

    asyncio.run(
        auditoria.registrar_mutaciones_de_la_app(
            _request("/mobile/soporte/admin/usuarios"),
            siguiente,
        )
    )

    assert hilos["autorizacion"] != hilo_principal
    assert hilos["persistencia"] != hilo_principal
