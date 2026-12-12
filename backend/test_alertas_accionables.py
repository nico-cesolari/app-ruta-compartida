# Archivo: backend/test_alertas_accionables.py
"""Pruebas de agrupación y operaciones administrativas de alertas."""
from __future__ import annotations

import asyncio
import os
import sqlite3
from contextlib import contextmanager

os.environ.setdefault("JWT_SECRET", "alertas-test-secret-000000000000000000000000")
os.environ.setdefault("SECURITY_EVENT_HASH_KEY_K1", "alertas-test-hmac-key-00000000000000000000")

from modulos.observabilidad import eventos_seguridad as eventos
from modulos.observabilidad import middleware_request_id


def _instalar_base(monkeypatch):
    monkeypatch.setattr(
        eventos, "SECURITY_EVENT_HASH_KEY_K1",
        "alertas-test-hmac-key-00000000000000000000",
    )
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    monkeypatch.setattr(eventos, "conexion", lambda: _conexion(con))
    eventos.inicializar_tabla_eventos_seguridad()
    return con


@contextmanager
def _conexion(con):
    yield con


def _insertar_alerta(con, identificador, origen, creado, cantidad=1):
    con.execute(
        """INSERT INTO eventos_seguridad
           (id, tipo, severidad, titulo, descripcion, origen_hmac,
            ruta, metodo, estado_http, request_id, cantidad, estado, creado)
           VALUES (?, 'fallos_autenticacion', 'alta',
                   'Múltiples accesos rechazados', 'Accesos 401/403',
                   ?, '/mobile/auth/login', 'POST', 401, ?, ?, 'abierta', ?)""",
        (identificador, origen, "req-" + identificador, cantidad, creado),
    )


def test_grupa_alertas_por_tipo_origen_y_dia_con_primera_y_ultima(monkeypatch):
    con = _instalar_base(monkeypatch)
    _insertar_alerta(con, "a1", "a" * 16, "2026-12-02T10:00:00+00:00", 8)
    _insertar_alerta(con, "a2", "a" * 16, "2026-12-02T10:20:00+00:00", 4)
    _insertar_alerta(con, "a3", "b" * 16, "2026-12-02T10:25:00+00:00", 8)
    _insertar_alerta(con, "a4", "a" * 16, "2026-12-01T10:00:00+00:00", 8)

    grupos, total = eventos.listar_alertas_agrupadas()

    assert total == 3
    principal = next(item for item in grupos if item["origen_hmac"] == "a" * 16 and item["ventana_utc"] == "2026-12-02")
    assert principal["cantidad"] == 12
    assert principal["ocurrencias"] == 2
    assert principal["origenes"] == 1
    assert principal["primera_aparicion"] == "2026-12-02T10:00:00+00:00"
    assert principal["ultima_aparicion"] == "2026-12-02T10:20:00+00:00"
    assert len(eventos.listar_ocurrencias_grupo(
        "fallos_autenticacion", "a" * 16, "2026-12-02",
    )) == 2
    con.close()


def test_actualizar_grupo_asigna_responsable_estado_y_genera_auditoria(monkeypatch):
    con = _instalar_base(monkeypatch)
    _insertar_alerta(con, "a1", "a" * 16, "2026-12-02T10:00:00+00:00")
    _insertar_alerta(con, "a2", "a" * 16, "2026-12-02T10:20:00+00:00")

    cantidad = eventos.actualizar_grupo_alertas(
        "fallos_autenticacion", "a" * 16, "2026-12-02", "operador",
        estado="en_revision", responsable="moderador", nota="Se está revisando el origen.",
    )
    grupos, _ = eventos.listar_alertas_agrupadas()
    auditoria, total_auditoria = eventos.listar_auditoria_alertas()

    assert cantidad == 2
    assert grupos[0]["estado"] == "en_revision"
    assert grupos[0]["responsable"] == "moderador"
    assert total_auditoria == 1
    assert auditoria[0]["actor"] == "operador"
    assert auditoria[0]["accion"] == "actualizar_alerta"
    assert auditoria[0]["recurso_tipo"] == "grupo_alertas"
    con.close()


def test_bloqueo_por_huella_no_guarda_ip_y_se_puede_revocar(monkeypatch):
    con = _instalar_base(monkeypatch)
    ip = "203.0.113.10"
    origen = eventos._huella_origen(ip)[-16:]
    eventos.bloquear_origen_seguridad(origen, "operador", 24, "Actividad sospechosa")

    assert eventos.origen_hmac_bloqueado(ip) is True
    assert con.execute(
        "SELECT COUNT(*) FROM origenes_bloqueados_seguridad WHERE origen_hmac = ?",
        (origen,),
    ).fetchone()[0] == 1
    assert eventos.desbloquear_origen_seguridad(origen, "operador", "Revisión completada") is True
    assert eventos.origen_hmac_bloqueado(ip) is False
    acciones, total = eventos.listar_auditoria_alertas()
    assert total == 2
    assert {fila["accion"] for fila in acciones} == {"bloquear_origen", "desbloquear_origen"}
    con.close()


def test_silencio_de_tipo_se_persiste_y_se_audita(monkeypatch):
    con = _instalar_base(monkeypatch)
    hasta = eventos.silenciar_tipo_alerta(
        "fallos_autenticacion", "operador", 4, "Mantenimiento programado",
    )
    assert hasta > "2026-12-02T00:00:00+00:00"
    ahora = "2026-12-02T12:00:00+00:00"
    assert eventos._tipo_silenciado_en_con(
        con, "fallos_autenticacion", ahora,
    ) is True
    auditoria, total = eventos.listar_auditoria_alertas()
    assert total == 1
    assert auditoria[0]["accion"] == "silenciar_tipo"
    con.close()


def test_middleware_bloquea_origen_sin_invocar_la_app(monkeypatch):
    monkeypatch.setattr(middleware_request_id, "obtener_ip_origen", lambda scope: "203.0.113.12")
    monkeypatch.setattr(middleware_request_id, "origen_hmac_bloqueado", lambda ip: True)
    monkeypatch.setattr(middleware_request_id, "modo_piloto_activo", lambda: True)
    llamadas_app = []
    mensajes = []

    async def app(scope, receive, send):
        llamadas_app.append(True)

    async def receive():
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(mensaje):
        mensajes.append(mensaje)

    scope = {
        "type": "http", "http_version": "1.1", "method": "GET",
        "scheme": "https", "path": "/mobile/perfil",
        "raw_path": b"/mobile/perfil", "query_string": b"",
        "headers": [], "client": ("203.0.113.12", 12345),
        "server": ("api.example.com", 443),
    }
    asyncio.run(middleware_request_id.MiddlewareRequestId(app)(scope, receive, send))

    inicio = next(m for m in mensajes if m["type"] == "http.response.start")
    cuerpo = next(m for m in mensajes if m["type"] == "http.response.body")
    assert llamadas_app == []
    assert inicio["status"] == 403
    assert sum(1 for nombre, _ in inicio["headers"] if nombre.lower() == b"x-request-id") == 1
    assert b"bloqueado temporalmente" in cuerpo["body"]


def test_panel_admin_no_queda_bloqueado_para_evitar_autobloqueo(monkeypatch):
    monkeypatch.setattr(middleware_request_id, "obtener_ip_origen", lambda scope: "203.0.113.12")
    monkeypatch.setattr(
        middleware_request_id, "origen_hmac_bloqueado",
        lambda ip: (_ for _ in ()).throw(AssertionError("No consulta el bloqueo del panel")),
    )
    monkeypatch.setattr(middleware_request_id, "modo_piloto_activo", lambda: True)
    llamadas_app = []

    async def app(scope, receive, send):
        llamadas_app.append(True)
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b"ok"})

    async def receive():
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(_mensaje):
        return None

    scope = {
        "type": "http", "http_version": "1.1", "method": "GET",
        "scheme": "https", "path": "/mobile/soporte/admin/seguridad",
        "raw_path": b"/mobile/soporte/admin/seguridad", "query_string": b"",
        "headers": [], "client": ("203.0.113.12", 12345),
        "server": ("api.example.com", 443),
    }
    asyncio.run(middleware_request_id.MiddlewareRequestId(app)(scope, receive, send))
    assert llamadas_app == [True]


def test_cerrar_o_descartar_grupo_exige_nota(monkeypatch):
    con = _instalar_base(monkeypatch)
    _insertar_alerta(con, "a1", "c" * 16, "2026-12-02T10:00:00+00:00")
    try:
        eventos.actualizar_grupo_alertas(
            "fallos_autenticacion", "c" * 16, "2026-12-02", "operador",
            estado="resuelta", nota="",
        )
    except ValueError as error:
        assert "nota" in str(error).lower()
    else:
        raise AssertionError("No debe cerrarse una alerta sin nota interna.")
    con.close()


def test_audita_exportacion_como_acceso_administrativo(monkeypatch):
    con = _instalar_base(monkeypatch)
    eventos.registrar_accion_auditoria_seguridad(
        "operador", "exportar_csv", "alertas_seguridad", "grupos",
        "severidad=alta;estado=todos",
    )
    acciones, total = eventos.listar_auditoria_alertas()
    assert total == 1
    assert acciones[0]["accion"] == "exportar_csv"
    assert acciones[0]["actor"] == "operador"
    con.close()
