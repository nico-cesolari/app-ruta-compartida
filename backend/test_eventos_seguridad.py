# Archivo: backend/test_eventos_seguridad.py
"""Pruebas unitarias de clasificación de señales de seguridad."""
import os

os.environ.setdefault("GOOGLE_CLIENT_ID", "security-tests-client")
os.environ.setdefault("JWT_SECRET", "security-tests-secret-" + "x" * 48)

from modulos.observabilidad.eventos_seguridad import clasificar_solicitud_sospechosa
from modulos.observabilidad.origen_http import obtener_ip_origen


def test_detecta_ruta_de_archivo_de_secreto():
    assert clasificar_solicitud_sospechosa("/.env", None, 404) == "ruta_sospechosa"


def test_detecta_traversal_codificado():
    assert clasificar_solicitud_sospechosa("/public/%2e%2e/etc/passwd", None, 404) == "ruta_sospechosa"


def test_detecta_intentos_rechazados():
    assert clasificar_solicitud_sospechosa("/mobile/auth/login", "/mobile/auth/login", 401) == "fallos_autenticacion"


def test_detecta_limites_excedidos():
    assert clasificar_solicitud_sospechosa("/mobile/auth/login", "/mobile/auth/login", 429) == "limite_excedido"


def test_detecta_sondeo_de_rutas_no_registradas():
    assert clasificar_solicitud_sospechosa("/ruta-inexistente", None, 404) == "sondeo_endpoints"


def test_no_clasifica_trafico_normal():
    assert clasificar_solicitud_sospechosa("/mobile/viajes", "/mobile/viajes", 200) is None


def test_ignora_forwarded_for_de_proxy_no_confiable(monkeypatch):
    monkeypatch.delenv("TRUSTED_PROXY_IPS", raising=False)
    scope = {
        "client": ("192.0.2.10", 12345),
        "headers": [(b"x-forwarded-for", b"198.51.100.25")],
    }
    assert obtener_ip_origen(scope) == "192.0.2.10"


def test_resuelve_ip_a_traves_de_proxy_configurado(monkeypatch):
    monkeypatch.setenv("TRUSTED_PROXY_IPS", "10.0.0.0/8")
    scope = {
        "client": ("10.0.0.1", 12345),
        "headers": [(b"x-forwarded-for", b"198.51.100.25, 10.0.0.2")],
    }
    assert obtener_ip_origen(scope) == "198.51.100.25"


def test_huella_de_origen_usa_clave_independiente_de_jwt(monkeypatch):
    import hashlib
    import hmac

    from modulos.observabilidad import eventos_seguridad

    monkeypatch.setattr(
        eventos_seguridad,
        "SECURITY_EVENT_HASH_KEY_K1",
        "clave-eventos-seguridad-independiente-000000000000",
    )
    monkeypatch.setenv("JWT_SECRET", "otra-clave-jwt-completamente-diferente")

    esperado = hmac.new(
        b"clave-eventos-seguridad-independiente-000000000000",
        b"ruta-compartida:origen:203.0.113.10",
        hashlib.sha256,
    ).hexdigest()

    assert eventos_seguridad._huella_origen("203.0.113.10") == esperado
    assert eventos_seguridad._huella_origen("203.0.113.10") != hmac.new(
        b"otra-clave-jwt-completamente-diferente",
        b"ruta-compartida:origen:203.0.113.10",
        hashlib.sha256,
    ).hexdigest()


def test_limpieza_retencion_se_espacia_y_es_segura_ante_concurrencia(monkeypatch):
    import concurrent.futures

    from modulos.observabilidad import eventos_seguridad

    reloj = [10_000.0]
    monkeypatch.setattr(eventos_seguridad.time, "monotonic", lambda: reloj[0])
    monkeypatch.setattr(eventos_seguridad, "_ULTIMA_LIMPIEZA_RETENCION", None)

    assert eventos_seguridad._debe_ejecutar_limpieza_retencion() is True
    reloj[0] += 899
    assert eventos_seguridad._debe_ejecutar_limpieza_retencion() is False
    reloj[0] += 1

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as executor:
        resultados = list(
            executor.map(
                lambda _: eventos_seguridad._debe_ejecutar_limpieza_retencion(),
                range(32),
            )
        )

    # Un solo hilo obtiene el turno de mantenimiento al cumplirse el intervalo.
    assert sum(resultados) == 1
    assert eventos_seguridad._debe_ejecutar_limpieza_retencion() is False

