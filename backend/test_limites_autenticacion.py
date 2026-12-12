# Archivo: backend/test_limites_autenticacion.py
"""Pruebas de límites distribuidos para las rutas de autenticación."""
from __future__ import annotations

import hashlib
import ipaddress
import sqlite3
from collections import OrderedDict
from contextlib import contextmanager

import pytest
from fastapi import HTTPException
from starlette.requests import Request

from modulos.identidad import limites


def _preparar(monkeypatch, ahora: int = 1_000):
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute(
        """CREATE TABLE limites_autenticacion (
            clave TEXT PRIMARY KEY,
            intentos INTEGER NOT NULL,
            ventana_inicio INTEGER NOT NULL,
            actualizado INTEGER NOT NULL
        )"""
    )
    con.execute(
        """CREATE TABLE mantenimiento_limites_autenticacion (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            ultima_limpieza INTEGER NOT NULL
        )"""
    )

    @contextmanager
    def abrir():
        try:
            yield con
            con.commit()
        except BaseException:
            con.rollback()
            raise

    monkeypatch.setattr(limites, "conexion", abrir)
    monkeypatch.setattr(limites, "bloquear_recurso", lambda *_: None)
    monkeypatch.setattr(limites, "JWT_SECRET", "secreto-de-prueba")
    monkeypatch.setattr(limites.time, "time", lambda: ahora)
    monkeypatch.setattr(limites, "_ULTIMA_LIMPIEZA_MONOTONIC", None)
    return con


def test_limita_intentos_por_email_normalizado_y_operacion(monkeypatch):
    con = _preparar(monkeypatch)
    limites.exigir_limite_autenticacion("login", " PERSONA@EXAMPLE.COM ", 2, 900)
    limites.exigir_limite_autenticacion("login", "persona@example.com", 2, 900)

    with pytest.raises(HTTPException) as error:
        limites.exigir_limite_autenticacion("login", "Persona@Example.com", 2, 900)

    assert error.value.status_code == 429
    assert error.value.headers["Retry-After"] == "900"
    assert con.execute("SELECT sum(intentos) FROM limites_autenticacion").fetchone()[0] == 2


def test_ventana_expirada_reinicia_el_contador(monkeypatch):
    con = _preparar(monkeypatch)
    limites.exigir_limite_autenticacion("login", "persona@example.com", 1, 60)
    monkeypatch.setattr(limites.time, "time", lambda: 1_061)

    limites.exigir_limite_autenticacion("login", "persona@example.com", 1, 60)

    fila = con.execute(
        "SELECT intentos, ventana_inicio FROM limites_autenticacion"
    ).fetchone()
    assert tuple(fila) == (1, 1_061)


def test_limites_son_independientes_por_operacion(monkeypatch):
    con = _preparar(monkeypatch)
    limites.exigir_limite_autenticacion("login", "persona@example.com", 1, 60)
    limites.exigir_limite_autenticacion("recuperacion", "persona@example.com", 1, 60)
    assert con.execute("SELECT count(*) FROM limites_autenticacion").fetchone()[0] == 2


def test_retry_after_refleja_el_tiempo_restante(monkeypatch):
    con = _preparar(monkeypatch)
    limites.exigir_limite_autenticacion("login", "persona@example.com", 1, 60)
    monkeypatch.setattr(limites.time, "time", lambda: 1_023)

    with pytest.raises(HTTPException) as error:
        limites.exigir_limite_autenticacion("login", "persona@example.com", 1, 60)

    assert error.value.headers["Retry-After"] == "37"



def _request(ip_remota: str, forwarded: str = "") -> Request:
    """Construye una petición mínima para probar la confianza de proxies."""
    headers = []
    if forwarded:
        headers.append((b"x-forwarded-for", forwarded.encode("ascii")))
    return Request({
        "type": "http",
        "http_version": "1.1",
        "method": "GET",
        "scheme": "http",
        "server": ("testserver", 80),
        "client": (ip_remota, 1234),
        "root_path": "",
        "path": "/",
        "raw_path": b"/",
        "query_string": b"",
        "headers": headers,
    })


def test_ignora_x_forwarded_for_si_el_proxy_no_es_confiable(monkeypatch):
    monkeypatch.setattr(limites, "_REDES_PROXY_CONFIABLES", ())
    request = _request("203.0.113.10", "198.51.100.8")
    assert limites.obtener_ip_cliente(request) == "203.0.113.10"


def test_resuelve_cadena_forwarded_solo_detras_de_proxy_confiable(monkeypatch):
    monkeypatch.setattr(
        limites,
        "_REDES_PROXY_CONFIABLES",
        (ipaddress.ip_network("10.0.0.0/8"),),
    )
    request = _request("10.0.0.10", "198.51.100.25, 10.0.0.2")
    assert limites.obtener_ip_cliente(request) == "198.51.100.25"


def test_limita_ip_compartida_entre_identidades(monkeypatch):
    con = _preparar(monkeypatch)
    limites.exigir_limite_autenticacion(
        "login", "primera@example.com", 5, 900,
        ip_cliente="203.0.113.5", max_intentos_ip=1,
    )
    with pytest.raises(HTTPException) as error:
        limites.exigir_limite_autenticacion(
            "login", "segunda@example.com", 5, 900,
            ip_cliente="203.0.113.5", max_intentos_ip=1,
        )
    assert error.value.status_code == 429
    filas = con.execute(
        "SELECT count(*) AS cantidad, sum(intentos) AS intentos FROM limites_autenticacion"
    ).fetchone()
    assert tuple(filas) == (2, 2)


def test_rate_limit_oauth_se_aplica_antes_de_conocer_la_identidad(monkeypatch):
    _preparar(monkeypatch)
    limites.exigir_limite_ip("oauth_google", "203.0.113.6", 1, 900)
    with pytest.raises(HTTPException) as error:
        limites.exigir_limite_ip("oauth_google", "203.0.113.6", 1, 900)
    assert error.value.status_code == 429


def test_proxy_confiable_sin_forwarded_usa_la_ip_del_proxy(monkeypatch):
    monkeypatch.setattr(
        limites,
        "_REDES_PROXY_CONFIABLES",
        (ipaddress.ip_network("10.0.0.0/8"),),
    )
    request = _request("10.0.0.10")
    assert limites.obtener_ip_cliente(request) == "10.0.0.10"


def test_forwarded_malformado_no_desactiva_el_rate_limit(monkeypatch):
    monkeypatch.setattr(
        limites,
        "_REDES_PROXY_CONFIABLES",
        (ipaddress.ip_network("10.0.0.0/8"),),
    )
    request = _request("10.0.0.10", "ip-no-valida")
    assert limites.obtener_ip_cliente(request) == "10.0.0.10"


def test_limpieza_de_contadores_se_espacia_y_no_se_ejecuta_por_request(monkeypatch):
    _preparar(monkeypatch)
    reloj = {"monotonic": 100.0, "epoch": 1_000}
    limpiezas = []
    monkeypatch.setattr(limites.time, "monotonic", lambda: reloj["monotonic"])
    monkeypatch.setattr(limites.time, "time", lambda: reloj["epoch"])
    monkeypatch.setattr(
        limites, "_eliminar_contadores_vencidos",
        lambda *_: limpiezas.append(reloj["monotonic"]),
    )

    limites.exigir_limite_ip("api", "203.0.113.1", 10, 60)
    limites.exigir_limite_ip("api", "203.0.113.2", 10, 60)
    assert limpiezas == [100.0]

    reloj["monotonic"] += limites._INTERVALO_LIMPIEZA_SEGUNDOS - 1
    reloj["epoch"] += limites._INTERVALO_LIMPIEZA_SEGUNDOS - 1
    limites.exigir_limite_ip("api", "203.0.113.3", 10, 60)
    assert limpiezas == [100.0]

    reloj["monotonic"] += 1
    reloj["epoch"] += 1
    limites.exigir_limite_ip("api", "203.0.113.4", 10, 60)
    assert limpiezas == [100.0, 3700.0]


def test_limpieza_coordina_workers_con_marca_persistente(monkeypatch):
    con = _preparar(monkeypatch)
    limpiezas = []
    monkeypatch.setattr(
        limites, "_eliminar_contadores_vencidos",
        lambda *_: limpiezas.append(True),
    )

    limites.exigir_limite_ip("api", "203.0.113.20", 10, 60)
    # Simula el primer request de otro proceso, cuyo reloj local no tiene marca.
    monkeypatch.setattr(limites, "_ULTIMA_LIMPIEZA_MONOTONIC", None)
    limites.exigir_limite_ip("api", "203.0.113.21", 10, 60)

    marca = con.execute(
        "SELECT ultima_limpieza FROM mantenimiento_limites_autenticacion WHERE id = 1"
    ).fetchone()
    assert limpiezas == [True]
    assert marca["ultima_limpieza"] == 1_000


def test_rechazo_de_rate_limit_libera_reserva_de_limpieza(monkeypatch):
    _preparar(monkeypatch)
    reloj = {"epoch": 1_000}
    limpiezas = []
    monkeypatch.setattr(limites.time, "monotonic", lambda: 200.0)
    monkeypatch.setattr(limites.time, "time", lambda: reloj["epoch"])
    monkeypatch.setattr(
        limites, "_eliminar_contadores_vencidos",
        lambda *_: limpiezas.append(True),
    )
    limites.exigir_limite_ip("api", "203.0.113.10", 1, 60)
    # Simula un worker nuevo mientras la marca persistente ya quedó vencida.
    monkeypatch.setattr(limites, "_ULTIMA_LIMPIEZA_MONOTONIC", None)

    with pytest.raises(HTTPException):
        limites.exigir_limite_ip("api", "203.0.113.10", 1, 60)

    # El hit rechazado no realiza mantenimiento ni consume el turno horario.
    assert limpiezas == [True]
    assert not limites._LIMPIEZA_LOCK.locked()

    reloj["epoch"] += limites._INTERVALO_LIMPIEZA_SEGUNDOS
    limites.exigir_limite_ip("api", "203.0.113.11", 1, 60)
    assert limpiezas == [True, True]


def test_rate_limit_oauth_usa_sub_verificado_sin_buscar_usuario(monkeypatch):
    con = _preparar(monkeypatch)
    monkeypatch.setenv("AUTH_RATE_LIMIT_KEY_K1", "clave-rate-limit-pruebas-k1")
    limites.exigir_limite_autenticacion(
        "oauth_google",
        "google-sub-verificado-123",
        10,
        900,
        ip_cliente="203.0.113.40",
        max_intentos_ip=40,
    )

    filas = con.execute(
        "SELECT clave, intentos FROM limites_autenticacion ORDER BY clave"
    ).fetchall()

    assert len(filas) == 2
    assert all(fila["intentos"] == 1 for fila in filas)
    assert all("google-sub-verificado-123" not in fila["clave"] for fila in filas)
    assert all(fila["clave"].startswith("k1:") for fila in filas)


def test_produccion_requiere_cidr_de_proxies_confiables(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("TRUSTED_PROXY_IPS", "")

    with pytest.raises(RuntimeError, match="TRUSTED_PROXY_IPS"):
        limites.validar_configuracion_proxy()


def test_produccion_rechaza_proxy_global_y_acepta_cidr_explicitos(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("TRUSTED_PROXY_IPS", "0.0.0.0/0")

    with pytest.raises(RuntimeError, match="demasiado amplia"):
        limites.validar_configuracion_proxy()

    monkeypatch.setenv("TRUSTED_PROXY_IPS", "10.20.0.0/16,192.0.2.15/32")
    redes = limites.validar_configuracion_proxy()

    assert [str(red) for red in redes] == ["10.20.0.0/16", "192.0.2.15/32"]
    assert limites._REDES_PROXY_CONFIABLES == redes


def test_produccion_rechaza_cidr_malformado_al_validar_arranque(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("TRUSTED_PROXY_IPS", "10.10.0.0/99")

    with pytest.raises(RuntimeError, match="inválida"):
        limites.validar_configuracion_proxy()


def test_limite_local_de_websocket_no_abre_conexion_sql(monkeypatch):
    monkeypatch.setattr(limites, "_CONTADORES_LOCALES", OrderedDict())
    monkeypatch.setattr(limites, "_ULTIMA_LIMPIEZA_LOCAL", 0.0)
    monkeypatch.setattr(limites.time, "monotonic", lambda: 100.0)
    monkeypatch.setattr(
        limites, "conexion",
        lambda: pytest.fail("La limitación de una trama no debe abrir SQL."),
    )

    limites.exigir_limite_local_identificador("chat", "usuario-local-1", 2, 60)
    limites.exigir_limite_local_identificador("chat", "usuario-local-1", 2, 60)

    with pytest.raises(HTTPException) as error:
        limites.exigir_limite_local_identificador("chat", "usuario-local-1", 2, 60)

    assert error.value.status_code == 429
    assert error.value.headers["Retry-After"] == "60"


def test_limites_locales_separan_operacion_e_identidad(monkeypatch):
    monkeypatch.setattr(limites, "_CONTADORES_LOCALES", OrderedDict())
    monkeypatch.setattr(limites, "_ULTIMA_LIMPIEZA_LOCAL", 0.0)
    monkeypatch.setattr(limites.time, "monotonic", lambda: 100.0)
    monkeypatch.setattr(
        limites, "conexion",
        lambda: pytest.fail("No debe consultar la base."),
    )

    limites.exigir_limite_local_identificador("chat", "usuario-a", 1, 60)
    limites.exigir_limite_local_identificador("gps", "usuario-a", 1, 60)
    limites.exigir_limite_local_identificador("chat", "usuario-b", 1, 60)

    with pytest.raises(HTTPException):
        limites.exigir_limite_local_identificador("chat", "usuario-a", 1, 60)


def test_limite_local_limpia_ventanas_vencidas_y_acota_memoria(monkeypatch):
    monkeypatch.setattr(limites, "_CONTADORES_LOCALES", OrderedDict())
    monkeypatch.setattr(limites, "_ULTIMA_LIMPIEZA_LOCAL", 0.0)
    monkeypatch.setattr(limites, "_LIMITE_LOCAL_MAX_ENTRADAS", 2)
    reloj = {"ahora": 100.0}
    monkeypatch.setattr(limites.time, "monotonic", lambda: reloj["ahora"])
    monkeypatch.setattr(
        limites, "conexion",
        lambda: pytest.fail("No debe consultar la base."),
    )

    limites.exigir_limite_local_identificador("chat", "usuario-a", 10, 60)
    limites.exigir_limite_local_identificador("chat", "usuario-b", 10, 60)
    limites.exigir_limite_local_identificador("chat", "usuario-c", 10, 60)
    assert len(limites._CONTADORES_LOCALES) == 2

    reloj["ahora"] = 161.0
    limites.exigir_limite_local_identificador("chat", "usuario-d", 10, 60)
    assert len(limites._CONTADORES_LOCALES) == 1


def test_limite_por_token_usa_solo_huella_hmac_en_persistencia(monkeypatch):
    con = _preparar(monkeypatch)
    token = "refresh-token-de-prueba-con-entropia-alta"
    huella = hashlib.sha256(token.encode()).hexdigest()

    limites.exigir_limite_identificador(
        "auth_refresh:token", huella, 10, 900,
    )

    filas = con.execute("SELECT clave FROM limites_autenticacion").fetchall()
    assert len(filas) == 1
    assert filas[0]["clave"] != token
    assert token not in filas[0]["clave"]
    con.close()



def test_rate_limit_websocket_sincroniza_un_checkpoint_cada_cinco_tramas(monkeypatch):
    con = _preparar(monkeypatch)
    monkeypatch.setattr(limites, "_CONTADORES_LOCALES", OrderedDict())
    monkeypatch.setattr(limites, "_ULTIMA_LIMPIEZA_LOCAL", 0.0)
    monkeypatch.setattr(limites.time, "monotonic", lambda: 100.0)

    for _ in range(4):
        limites.exigir_limite_eventos_websocket("chat", "usuario-checkpoint", 10, 60)

    assert con.execute("SELECT count(*) FROM limites_autenticacion").fetchone()[0] == 0

    limites.exigir_limite_eventos_websocket("chat", "usuario-checkpoint", 10, 60)

    fila = con.execute(
        "SELECT clave, intentos FROM limites_autenticacion"
    ).fetchone()
    assert fila["intentos"] == 1
    assert "usuario-checkpoint" not in fila["clave"]
    con.close()


def test_rate_limit_websocket_checkpoint_aplica_limite_distribuido(monkeypatch):
    con = _preparar(monkeypatch)
    usuario_id = "usuario-compartido"
    clave = limites._crear_clave("chat:lotes:identidad", usuario_id)
    con.execute(
        """INSERT INTO limites_autenticacion
           (clave, intentos, ventana_inicio, actualizado)
           VALUES (?, 1, 1000, 1000)""",
        (clave,),
    )
    con.commit()
    monkeypatch.setattr(limites, "_CONTADORES_LOCALES", OrderedDict())
    monkeypatch.setattr(limites, "_ULTIMA_LIMPIEZA_LOCAL", 0.0)
    monkeypatch.setattr(limites.time, "monotonic", lambda: 100.0)

    for _ in range(4):
        limites.exigir_limite_eventos_websocket("chat", usuario_id, 5, 60)

    with pytest.raises(HTTPException) as error:
        limites.exigir_limite_eventos_websocket("chat", usuario_id, 5, 60)

    assert error.value.status_code == 429
    assert con.execute(
        "SELECT intentos FROM limites_autenticacion WHERE clave = ?", (clave,),
    ).fetchone()[0] == 1
    con.close()

