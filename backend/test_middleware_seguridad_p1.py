# Archivo: backend/test_middleware_seguridad_p1.py
"""Pruebas de límites transversales de body y rate limiting."""

import asyncio
import json

from fastapi import HTTPException

from modulos.observabilidad import middleware_seguridad_p1 as middleware


def _run_asgi(app, scope, body=b""):
    messages = [{"type": "http.request", "body": body, "more_body": False}]
    output = []

    async def receive():
        return messages.pop(0) if messages else {"type": "http.disconnect"}

    async def send(message):
        output.append(message)

    asyncio.run(app(scope, receive, send))
    return output


def _scope(path="/mobile/chat/mensajes", method="POST", headers=None):
    cabeceras = {"content-type": "application/json"}
    cabeceras.update({
        str(clave).lower(): str(valor)
        for clave, valor in (headers or {}).items()
    })
    pares = [
        (clave.encode("ascii"), valor.encode("latin-1"))
        for clave, valor in cabeceras.items()
    ]
    return {
        "type": "http", "asgi": {"version": "3.0"},
        "http_version": "1.1", "method": method, "scheme": "http",
        "path": path, "raw_path": path.encode(), "query_string": b"",
        "headers": pares, "client": ("203.0.113.8", 12345),
        "server": ("testserver", 80),
    }


def test_json_sin_content_length_se_rechaza_por_tamano_real(monkeypatch):
    # El límite mínimo configurado es 1024 bytes.
    monkeypatch.setenv("MAX_JSON_BODY_BYTES", "1024")
    llamado = []
    async def app(scope, receive, send):
        llamado.append(True)
        while True:
            mensaje = await receive()
            if mensaje["type"] == "http.disconnect" or not mensaje.get("more_body", False):
                break
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b"aceptado"})
    monkeypatch.setattr(middleware, "obtener_ip_cliente", lambda request: "203.0.113.8")
    monkeypatch.setattr(middleware, "exigir_limite_ip", lambda *args: None)

    result = _run_asgi(
        middleware.MiddlewareSeguridadP1(app),
        _scope(headers={"Content-Type": "application/json"}),
        b"{" + b"x" * 1024 + b"}",
    )

    assert llamado == [True]
    inicios = [mensaje for mensaje in result if mensaje["type"] == "http.response.start"]
    assert [mensaje["status"] for mensaje in inicios] == [413]
    cuerpo = next(mensaje["body"] for mensaje in result if mensaje["type"] == "http.response.body")
    assert json.loads(cuerpo)["detail"]


def test_multipart_tiene_limite_independiente(monkeypatch):
    monkeypatch.setenv("MAX_JSON_BODY_BYTES", "8")
    monkeypatch.setenv("MAX_MULTIPART_BODY_BYTES", "64")
    recibido = []
    async def app(scope, receive, send):
        mensaje = await receive()
        recibido.append(mensaje["body"])
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b"ok"})
    monkeypatch.setattr(middleware, "obtener_ip_cliente", lambda request: "203.0.113.8")
    monkeypatch.setattr(middleware, "exigir_limite_ip", lambda *args: None)

    result = _run_asgi(
        middleware.MiddlewareSeguridadP1(app),
        _scope(headers={"Content-Type": "multipart/form-data; boundary=x"}),
        b"x" * 40,
    )
    assert result[0]["status"] == 200
    assert recibido == [b"x" * 40]


def test_rate_limit_se_aplica_a_escrituras_y_lecturas_de_chat(monkeypatch):
    invocaciones = []
    monkeypatch.setattr(middleware, "obtener_ip_cliente", lambda request: "203.0.113.8")
    monkeypatch.setattr(middleware, "exigir_limite_ip", lambda *args: invocaciones.append(args))
    async def app(scope, receive, send):
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b"ok"})
    mw = middleware.MiddlewareSeguridadP1(app)

    _run_asgi(mw, _scope("/mobile/chat/mensajes", "POST"), b"{}")
    _run_asgi(mw, _scope("/mobile/chat/mensajes", "GET"), b"")

    assert len(invocaciones) == 2
    assert invocaciones[0] == ("api_chat", "203.0.113.8", 60, 60)
    assert invocaciones[1] == ("api_chat_lectura", "203.0.113.8", 180, 60)


def test_rate_limit_responde_429_y_retry_after(monkeypatch):
    monkeypatch.setattr(middleware, "obtener_ip_cliente", lambda request: "203.0.113.8")
    def rechazar(*args):
        raise HTTPException(429, "Esperá", headers={"Retry-After": "30"})
    monkeypatch.setattr(middleware, "exigir_limite_ip", rechazar)
    async def app(scope, receive, send):
        raise AssertionError("No debería ejecutar la aplicación")

    result = _run_asgi(
        middleware.MiddlewareSeguridadP1(app), _scope("/mobile/paquetes", "POST"), b"{}",
    )
    assert result[0]["status"] == 429
    assert (b"retry-after", b"30") in result[0]["headers"]


def test_clasifica_limites_separados_para_reservas_paquetes_y_eventos():
    assert middleware._categoria_rate_limit("/mobile/solicitudes/decision-masiva", "POST") == ("reservas", 30)
    assert middleware._categoria_rate_limit("/mobile/paquetes", "POST") == ("paquetes", 15)
    assert middleware._categoria_rate_limit("/mobile/eventos", "POST") == ("eventos", 12)
    assert middleware._categoria_rate_limit("/mobile/eventos", "GET") == ("eventos_lectura", 60)

def test_rate_limit_cubre_endpoints_moviles_generales_sin_duplicar_auth():
    assert middleware._categoria_rate_limit("/mobile/perfil", "POST") == (
        "api_general_escritura", 120,
    )
    assert middleware._categoria_rate_limit("/mobile/perfil", "GET") == (
        "api_general_lectura", 600,
    )
    assert middleware._categoria_rate_limit("/mobile/auth/login", "POST") is None
    assert middleware._categoria_rate_limit("/mobile/health", "GET") is None
    assert middleware._categoria_rate_limit("/mobile/viajes/v1/ubicacion", "POST") == (
        "seguimiento_gps", 90,
    )



def test_rechaza_cuerpo_fragmentado_que_supera_limite_sin_content_length(monkeypatch):
    monkeypatch.setenv("MAX_JSON_BODY_BYTES", "1024")
    llamadas_app = []
    respuestas = []

    async def app(scope, receive, send):
        llamadas_app.append(True)
        while True:
            mensaje = await receive()
            if mensaje["type"] == "http.disconnect":
                break
            if not mensaje.get("more_body", False):
                break
        # El handler intenta responder después del disconnect; el middleware
        # debe conservar el 413 original y no emitir una segunda respuesta.
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b"aceptado"})

    async def send(mensaje):
        respuestas.append(mensaje)

    mensajes = [
        {"type": "http.request", "body": b"a" * 600, "more_body": True},
        {"type": "http.request", "body": b"b" * 425, "more_body": False},
    ]

    asyncio.run(
        middleware.MiddlewareSeguridadP1(app)(
            _scope(path="/health", method="POST"), _receptor(mensajes), send,
        )
    )

    assert llamadas_app == [True]
    assert [mensaje.get("status") for mensaje in respuestas if mensaje["type"] == "http.response.start"] == [413]


def _receptor(mensajes: list[dict]):
    async def receive():
        if mensajes:
            return mensajes.pop(0)
        return {"type": "http.request", "body": b"", "more_body": False}

    return receive


def test_rechaza_content_length_mayor_al_limite_antes_de_leer_cuerpo(monkeypatch):
    monkeypatch.setenv("MAX_JSON_BODY_BYTES", "1024")
    llamadas_app = []
    respuestas = []
    lecturas = []

    async def app(scope, receive, send):
        llamadas_app.append(True)

    async def receive():
        lecturas.append(True)
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(mensaje):
        respuestas.append(mensaje)

    asyncio.run(
        middleware.MiddlewareSeguridadP1(app)(
            _scope(path="/health", method="POST", headers={"Content-Length": "1025"}), receive, send,
        )
    )

    assert llamadas_app == []
    assert lecturas == []
    assert respuestas[0]["status"] == 413


def test_rechaza_content_length_no_numerico():
    respuestas = []

    async def app(scope, receive, send):
        raise AssertionError("La app no debe recibir una longitud inválida.")

    async def receive():
        raise AssertionError("No se debe leer el cuerpo.")

    async def send(mensaje):
        respuestas.append(mensaje)

    asyncio.run(
        middleware.MiddlewareSeguridadP1(app)(
            _scope(path="/health", method="POST", headers={"Content-Length": "muchos"}),
            receive, send,
        )
    )

    assert respuestas[0]["status"] == 400


def test_reproduce_cuerpo_fragmentado_completo_una_sola_vez(monkeypatch):
    monkeypatch.setenv("MAX_JSON_BODY_BYTES", "1024")
    recibido = []
    respuestas = []

    async def app(scope, receive, send):
        partes = []
        while True:
            mensaje = await receive()
            partes.append(mensaje.get("body", b""))
            if not mensaje.get("more_body", False):
                break
        recibido.append(b"".join(partes))

    async def send(mensaje):
        respuestas.append(mensaje)

    cuerpo = b"a" * 512 + b"b" * 512
    mensajes = [
        {"type": "http.request", "body": cuerpo[:512], "more_body": True},
        {"type": "http.request", "body": cuerpo[512:], "more_body": False},
    ]

    asyncio.run(
        middleware.MiddlewareSeguridadP1(app)(
            _scope(path="/health", method="POST"), _receptor(mensajes), send,
        )
    )

    assert recibido == [cuerpo]
    assert respuestas == []


def test_no_intercepta_websocket():
    scope = {"type": "websocket"}
    llamadas = []

    async def app(scope_recibido, receive, send):
        llamadas.append(scope_recibido["type"])

    async def receive():
        return {"type": "websocket.disconnect"}

    async def send(mensaje):
        raise AssertionError("El middleware no debe emitir respuestas HTTP.")

    asyncio.run(middleware.MiddlewareSeguridadP1(app)(scope, receive, send))

    assert llamadas == ["websocket"]



def test_rechaza_content_length_negativo():
    result = _run_asgi(
        middleware.MiddlewareSeguridadP1(lambda *args: None),
        _scope(path="/health", method="POST", headers={"Content-Length": "-1"}),
        b"",
    )
    assert result[0]["status"] == 400


def test_rechaza_content_length_duplicado_aunque_coincida():
    scope = _scope(path="/health", method="POST", headers={"Content-Length": "2"})
    scope["headers"].append((b"content-length", b"2"))
    result = _run_asgi(
        middleware.MiddlewareSeguridadP1(lambda *args: None),
        scope,
        b"{}",
    )
    assert result[0]["status"] == 400



def test_rechaza_content_type_duplicado_para_evitar_limites_ambiguos():
    scope = _scope(path="/health", method="POST")
    scope["headers"].append((b"content-type", b"multipart/form-data; boundary=x"))
    llamada = []

    async def app(scope, receive, send):
        llamada.append(True)

    result = _run_asgi(middleware.MiddlewareSeguridadP1(app), scope, b"{}")

    assert result[0]["status"] == 400
    assert llamada == []


def test_rechaza_content_length_con_miles_de_digitos_sin_producir_error_500():
    valor = "9" * 5000
    llamadas_app = []
    lecturas = []
    respuestas = []

    async def app(scope, receive, send):
        llamadas_app.append(True)

    async def receive():
        lecturas.append(True)
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(mensaje):
        respuestas.append(mensaje)

    asyncio.run(
        middleware.MiddlewareSeguridadP1(app)(
            _scope(
                path="/health",
                method="POST",
                headers={"Content-Length": valor},
            ),
            receive,
            send,
        )
    )

    assert respuestas[0]["status"] == 400
    assert llamadas_app == []
    assert lecturas == []

