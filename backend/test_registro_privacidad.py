# Archivo: backend/test_registro_privacidad.py
"""Pruebas de privacidad del registro de cuentas por correo."""
from __future__ import annotations

from fastapi import BackgroundTasks, HTTPException
from starlette.requests import Request

from modulos.identidad import router_correo


def _request() -> Request:
    """Crea una petición mínima para resolver la IP de origen."""
    return Request({
        "type": "http",
        "http_version": "1.1",
        "method": "POST",
        "scheme": "https",
        "server": ("api.example.com", 443),
        "client": ("203.0.113.10", 12345),
        "root_path": "",
        "path": "/auth/register",
        "raw_path": b"/auth/register",
        "query_string": b"",
        "headers": [],
    })


def _limpiar_limite(monkeypatch):
    monkeypatch.setattr(router_correo, "exigir_limite_autenticacion", lambda *_: None)


def test_registro_responde_igual_para_correo_nuevo_y_existente(monkeypatch):
    _limpiar_limite(monkeypatch)
    respuesta_generica = {
        "ok": True,
        "email": "persona@example.com",
        "mensaje": "Si el correo puede registrarse, recibirás un código de verificación.",
        "expira_en_segundos": 600,
    }
    envios = []
    monkeypatch.setattr(
        router_correo.gestor_autenticacion_correo, "preparar_registro",
        lambda *_: ("persona@example.com", "123456"),
    )
    monkeypatch.setattr(
        router_correo.correo, "enviar_codigo_verificacion",
        lambda *args: envios.append(args) or True,
    )
    tareas_nueva = BackgroundTasks()
    nueva = router_correo.registrar_con_correo(
        router_correo.RegistroBody(
            email="persona@example.com", password="frasedepasoextensasegura",
            fecha_nacimiento="2000-01-01",
        ),
        _request(), tareas_nueva,
    )

    from modulos.identidad.errores import ErrorIdentidad

    def correo_existente(*_):
        raise ErrorIdentidad(409, "Ya existe una cuenta.")

    monkeypatch.setattr(
        router_correo.gestor_autenticacion_correo, "preparar_registro",
        correo_existente,
    )
    tareas_existente = BackgroundTasks()
    existente = router_correo.registrar_con_correo(
        router_correo.RegistroBody(
            email="persona@example.com", password="frasedepasoextensasegura",
            fecha_nacimiento="2000-01-01",
        ),
        _request(), tareas_existente,
    )

    assert nueva == respuesta_generica
    assert existente == respuesta_generica
    assert len(tareas_nueva.tasks) == 1
    assert tareas_existente.tasks == []
    assert envios == []  # El SMTP no se espera dentro de la petición HTTP.


def test_registro_delega_el_envio_de_codigo_a_background_tasks(monkeypatch):
    _limpiar_limite(monkeypatch)
    tareas = BackgroundTasks()
    monkeypatch.setattr(
        router_correo.gestor_autenticacion_correo, "preparar_registro",
        lambda *_: ("persona@example.com", "123456"),
    )
    resultado = router_correo.registrar_con_correo(
        router_correo.RegistroBody(
            email="persona@example.com", password="frasedepasoextensasegura",
            fecha_nacimiento="2000-01-01",
        ),
        _request(), tareas,
    )
    assert resultado["ok"] is True
    assert len(tareas.tasks) == 1
    assert tareas.tasks[0].args == ("persona@example.com", "123456")


def test_fallo_de_correo_no_revela_si_el_registro_quedo_pendiente(monkeypatch):
    _limpiar_limite(monkeypatch)
    cancelados = []
    monkeypatch.setattr(
        router_correo, "preparar_registro",
        lambda *_: ("persona@example.com", "123456"),
    )
    monkeypatch.setattr(router_correo.correo, "enviar_codigo_verificacion", lambda *_: False)
    monkeypatch.setattr(router_correo, "cancelar_registro", cancelados.append)

    resultado = router_correo.registrar_con_correo(
        router_correo.RegistroBody(email="persona@example.com", password="frasedepasoextensasegura"),
        _request(),
    )

    assert resultado["ok"] is True
    assert "Si el correo puede registrarse" in resultado["mensaje"]
    assert cancelados == ["persona@example.com"]
