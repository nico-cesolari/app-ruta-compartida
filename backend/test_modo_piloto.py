# Archivo: backend/test_modo_piloto.py
"""Protecciones de persistencia durante el período piloto."""

from fastapi import FastAPI
from fastapi.testclient import TestClient

from compartido.modo_piloto import modo_piloto_activo
from modulos.observabilidad.middleware_modo_piloto import MiddlewareModoPiloto


def _cliente_piloto(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("RUTA_COMPARTIDA_MODO_PILOTO", "true")
    app = FastAPI()
    app.add_middleware(MiddlewareModoPiloto)

    @app.post("/mobile/viajes")
    def publicar_viaje():
        return {"guardado": True}

    @app.post("/mobile/viajes/viaje-demo/solicitudes")
    def reservar():
        return {"guardado": True}

    @app.get("/mobile/viajes")
    def listar_viajes():
        return {"viajes": [{"id": "viaje-demo"}]}

    @app.get("/mobile/viajes/viaje-demo")
    def detalle_viaje():
        return {"id": "viaje-demo"}

    @app.get("/mobile/eventos")
    def listar_eventos():
        return {"eventos": [{"id": "evento-demo"}]}

    @app.post("/mobile/roles")
    def asignar_rol():
        return {"guardado": True}

    @app.put("/mobile/roles")
    def actualizar_roles():
        return {"guardado": True}

    @app.post("/mobile/me/vehiculos")
    def crear_vehiculo():
        return {"guardado": True}

    @app.put("/mobile/me")
    def actualizar_perfil():
        return {"guardado": True}

    @app.get("/mobile/piloto/conductores")
    def conductores_demo():
        return {"conductores": [{"nombre": "Conductor de muestra", "es_demo": True}]}

    @app.get("/mobile/me/actividades")
    def actividades():
        return {"actividades": []}

    @app.delete("/mobile/me/actividades")
    def eliminar_actividades():
        return {"ok": True}

    @app.post("/webhooks/mercadopago")
    def webhook():
        return {"guardado": True}

    @app.post("/tickets")
    def crear_ticket():
        return {"guardado": True}

    @app.post("/mobile/soporte/admin/seguridad/revisar")
    def accion_admin():
        return {"guardado": True}

    return TestClient(app)


def test_produccion_activa_piloto_por_defecto(monkeypatch):
    monkeypatch.delenv("RUTA_COMPARTIDA_MODO_PILOTO", raising=False)
    monkeypatch.setenv("APP_ENV", "production")
    assert modo_piloto_activo() is True


def test_desarrollo_y_tests_no_activan_piloto_por_defecto(monkeypatch):
    monkeypatch.delenv("RUTA_COMPARTIDA_MODO_PILOTO", raising=False)
    monkeypatch.setenv("APP_ENV", "test")
    assert modo_piloto_activo() is False


def test_configuracion_vacia_usa_el_entorno(monkeypatch):
    monkeypatch.setenv("RUTA_COMPARTIDA_MODO_PILOTO", "")
    monkeypatch.setenv("APP_ENV", "test")
    assert modo_piloto_activo() is False
    monkeypatch.setenv("APP_ENV", "production")
    assert modo_piloto_activo() is True


def test_piloto_bloquea_viajes_reservas_cobros_y_tickets(monkeypatch):
    cliente = _cliente_piloto(monkeypatch)
    for metodo, ruta in (
        ("post", "/mobile/viajes"),
        ("post", "/mobile/viajes/viaje-demo/solicitudes"),
        ("get", "/mobile/viajes"),
        ("get", "/mobile/viajes/viaje-demo"),
        ("get", "/mobile/eventos"),
        ("post", "/webhooks/mercadopago"),
        ("post", "/tickets"),
    ):
        respuesta = getattr(cliente, metodo)(ruta)
        assert respuesta.status_code == 423
        assert respuesta.headers["x-ruta-compartida-modo"] == "piloto"
        assert "período de prueba" in respuesta.json()["detail"]


def test_piloto_permite_persistir_cuenta_perfil_roles_y_vehiculos(monkeypatch):
    cliente = _cliente_piloto(monkeypatch)
    assert cliente.put("/mobile/me").status_code == 200
    assert cliente.put("/mobile/roles").status_code == 200
    assert cliente.post("/mobile/me/vehiculos").status_code == 200


def test_piloto_no_interfiere_con_operaciones_administrativas(monkeypatch):
    cliente = _cliente_piloto(monkeypatch)
    assert cliente.post("/mobile/soporte/admin/seguridad/revisar").status_code == 200


def test_busqueda_del_piloto_no_devuelve_recorridos(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("RUTA_COMPARTIDA_MODO_PILOTO", "true")
    from modulos.viajes.persistencia.busqueda_viajes import _aplicar_filtros

    consulta, parametros = _aplicar_filtros(
        "SELECT * FROM viajes v WHERE v.estado = 'publicado'",
        [], {}, True, None, 20,
    )
    assert "AND 1 = 0" in consulta
    assert "COALESCE(v.es_demo, 0) = 1" not in consulta
    assert parametros[-1] == 21
    assert parametros[:2] == [None, None]


def test_piloto_permite_leer_solo_conductores_de_muestra(monkeypatch):
    cliente = _cliente_piloto(monkeypatch)
    respuesta = cliente.get("/mobile/piloto/conductores")
    assert respuesta.status_code == 200
    assert respuesta.json()["conductores"][0]["es_demo"] is True


def test_piloto_permite_leer_actividad_pero_no_modificarla(monkeypatch):
    cliente = _cliente_piloto(monkeypatch)

    lectura = cliente.get("/mobile/me/actividades")
    assert lectura.status_code == 200
    assert lectura.json() == {"actividades": []}

    borrado = cliente.delete("/mobile/me/actividades")
    assert borrado.status_code == 423


def test_auditoria_http_de_usuario_no_se_guarda_en_piloto(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("RUTA_COMPARTIDA_MODO_PILOTO", "true")
    from starlette.requests import Request
    from modulos.soporte.auditoria import _debe_auditar

    for metodo, ruta in (
        ("PUT", "/mobile/me"),
        ("PUT", "/mobile/roles"),
        ("POST", "/mobile/me/vehiculos"),
        ("DELETE", "/mobile/me/vehiculos/vehiculo-demo"),
    ):
        scope = {
            "type": "http",
            "method": metodo,
            "path": ruta,
            "headers": [],
            "query_string": b"",
            "server": ("test", 80),
            "scheme": "http",
            "client": ("127.0.0.1", 12345),
            "root_path": "",
        }
        assert _debe_auditar(Request(scope)) is False


def test_actividad_usuario_no_se_persiste_en_piloto(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("RUTA_COMPARTIDA_MODO_PILOTO", "true")
    from modulos.notificaciones.api import registrar_actividad_usuario

    # Una conexión centinela demuestra que no se intenta ejecutar SQL.
    class Conexion:
        def execute(self, *_args, **_kwargs):
            raise AssertionError("No se debe persistir actividad durante el piloto.")

    registrar_actividad_usuario(Conexion(), {"id": "actividad-piloto"})



def test_conductores_demo_no_se_presentan_como_verificados_ni_calificados(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    from modulos.viajes.casos_uso.busqueda_viajes import (
        _normalizar_indicadores_conductor_demo,
    )

    demo = {
        "es_demo": 1,
        "conductor_verificado": 1,
        "conductor_viajes": 12,
        "valoracion": 4.9,
        "conductor_calificaciones": 30,
    }
    _normalizar_indicadores_conductor_demo(demo)
    assert demo["conductor_verificado"] is False
    assert demo["conductor_viajes"] == 0
    assert demo["valoracion"] is None
    assert demo["conductor_calificaciones"] == 0

    real = {
        "es_demo": 0,
        "conductor_verificado": 1,
        "conductor_viajes": 12,
        "valoracion": 4.9,
        "conductor_calificaciones": 30,
    }
    _normalizar_indicadores_conductor_demo(real)
    assert real["conductor_verificado"] == 1
    assert real["valoracion"] == 4.9
