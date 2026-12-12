# Archivo: backend/test_seguridad_soporte.py
"""Pruebas de rate limiting administrativo compartido entre instancias."""
from __future__ import annotations

from starlette.requests import Request

from modulos.soporte import seguridad


def _request() -> Request:
    """Construye una petición con IP remota para el adaptador de límites."""
    return Request({
        "type": "http",
        "http_version": "1.1",
        "method": "POST",
        "scheme": "https",
        "server": ("api.example.com", 443),
        "client": ("203.0.113.7", 12345),
        "root_path": "",
        "path": "/mobile/soporte/admin/login",
        "raw_path": b"/mobile/soporte/admin/login",
        "query_string": b"",
        "headers": [],
    })


def test_login_admin_usa_contador_persistente_por_ip(monkeypatch):
    llamadas = []
    monkeypatch.setattr(seguridad, "obtener_ip_cliente", lambda _request: "203.0.113.7")
    monkeypatch.setattr(seguridad, "exigir_limite_ip", lambda *args: llamadas.append(args))

    seguridad._limitar_login(_request())

    assert llamadas == [("soporte_admin_login", "203.0.113.7", 8, 900)]


def test_consultas_soporte_usan_contador_persistente_por_ip(monkeypatch):
    llamadas = []
    monkeypatch.setattr(seguridad, "obtener_ip_cliente", lambda _request: "203.0.113.8")
    monkeypatch.setattr(seguridad, "exigir_limite_ip", lambda *args: llamadas.append(args))

    seguridad._limitar_envios(_request())

    assert llamadas == [("soporte_consultas", "203.0.113.8", 12, 900)]


def _codigo_totp(secreto_base32: str, instante: int) -> str:
    """Genera un código TOTP de prueba de forma independiente al verificador."""
    import base64
    import hashlib
    import hmac
    import struct

    clave = base64.b32decode(secreto_base32 + "=" * (-len(secreto_base32) % 8))
    contador = instante // 30
    resumen = hmac.new(clave, struct.pack(">Q", contador), hashlib.sha1).digest()
    offset = resumen[-1] & 0x0F
    numero = struct.unpack(">I", resumen[offset:offset + 4])[0] & 0x7FFFFFFF
    return str(numero % 1_000_000).zfill(6)


def test_totp_acepta_codigo_actual_y_rechaza_codigo_incorrecto():
    # Vector RFC 6238 (SHA-1): secreto Base32 de "12345678901234567890".
    secreto = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"  # gitleaks:allow
    assert seguridad._validar_totp(secreto, "287082", instante=59) is True
    assert seguridad._validar_totp(secreto, "000000", instante=59) is False
    assert seguridad._validar_totp(secreto, "12A456", instante=59) is False


def test_cuenta_admin_individual_exige_argon2id_y_totp(monkeypatch):
    from argon2 import PasswordHasher

    secreto = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"  # gitleaks:allow
    hash_contrasena = PasswordHasher().hash("una-clave-administrativa-larga")
    monkeypatch.setattr(seguridad, "_entorno_produccion", lambda: True)
    monkeypatch.setattr(
        seguridad,
        "_cuentas_admin_configuradas",
        lambda: {
            "operador": {
                "password_hash": hash_contrasena,
                "totp_secret": secreto,
            }
        },
    )
    instante = 1_700_000_000
    codigo = _codigo_totp(secreto, instante)
    monkeypatch.setattr(seguridad.time, "time", lambda: instante)
    contadores_consumidos = set()

    def consumir(_usuario, contador, _instante):
        if contador in contadores_consumidos:
            return False
        contadores_consumidos.add(contador)
        return True

    monkeypatch.setattr(seguridad, "registrar_uso_totp", consumir)

    assert seguridad.verificar_credenciales_admin(
        "operador", "una-clave-administrativa-larga", codigo,
    ) is True
    assert seguridad.verificar_credenciales_admin(
        "operador", "clave-incorrecta", codigo,
    ) is False
    assert seguridad.verificar_credenciales_admin(
        "operador", "una-clave-administrativa-larga", codigo,
    ) is False
    assert seguridad.verificar_credenciales_admin(
        "operador", "una-clave-administrativa-larga", "000000",
    ) is False


def test_produccion_falla_sin_cuentas_admin_individuales(monkeypatch):
    monkeypatch.setattr(seguridad, "_entorno_produccion", lambda: True)
    monkeypatch.setattr(seguridad, "_cuentas_admin_configuradas", lambda: {})

    import pytest

    with pytest.raises(RuntimeError, match="SUPPORT_ADMIN_ACCOUNTS_JSON"):
        seguridad.validar_configuracion_admin()


def test_sesion_admin_se_puede_consultar_revocar_y_no_reactivar():
    import sqlite3

    from modulos.soporte.persistencia import sesiones_admin

    con = sqlite3.connect(":memory:")
    con.execute(
        """CREATE TABLE sesiones_admin (
            jti TEXT PRIMARY KEY, usuario TEXT NOT NULL, creado INTEGER NOT NULL,
            expira INTEGER NOT NULL, revocado INTEGER
        )"""
    )
    sesiones_admin.crear_sesion(con, "sesion-1", "operador", 100, 500)
    assert sesiones_admin.esta_activa(con, "sesion-1", "operador", 101) is True
    assert sesiones_admin.esta_activa(con, "sesion-1", "otra-persona", 101) is False
    assert sesiones_admin.esta_activa(con, "sesion-1", "operador", 500) is False
    assert sesiones_admin.revocar_sesion(con, "sesion-1", "operador", 200) is True
    assert sesiones_admin.revocar_sesion(con, "sesion-1", "operador", 201) is False
    assert sesiones_admin.esta_activa(con, "sesion-1", "operador", 202) is False
    con.close()


def test_cuenta_admin_configura_rol_y_por_omision_es_operador(monkeypatch):
    import json
    from argon2 import PasswordHasher

    secreto = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"  # gitleaks:allow
    cuentas = [
        {
            "usuario": "lectura",
            "password_hash": PasswordHasher().hash("clave-segura-lectura"),
            "totp_secret": secreto,
            "rol": "lector",
        },
        {
            "usuario": "finanzas",
            "password_hash": PasswordHasher().hash("clave-segura-finanzas"),
            "totp_secret": secreto,
            "rol": "finanzas",
        },
        {
            "usuario": "operador",
            "password_hash": PasswordHasher().hash("clave-segura-operador"),
            "totp_secret": secreto,
        },
    ]
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("SUPPORT_ADMIN_ACCOUNTS_JSON", json.dumps(cuentas))

    configuradas = seguridad._cuentas_admin_configuradas()

    assert configuradas["lectura"]["rol"] == "lector"
    assert configuradas["finanzas"]["rol"] == "finanzas"
    assert configuradas["operador"]["rol"] == "operador"


def test_cuenta_admin_rechaza_rol_no_reconocido(monkeypatch):
    import json
    import pytest
    from argon2 import PasswordHasher

    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv(
        "SUPPORT_ADMIN_ACCOUNTS_JSON",
        json.dumps([{
            "usuario": "admin",
            "password_hash": PasswordHasher().hash("clave-segura-admin"),
            "totp_secret": "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ",  # gitleaks:allow
            "rol": "superusuario",
        }]),
    )

    with pytest.raises(RuntimeError, match="rol"):
        seguridad._cuentas_admin_configuradas()


def test_autorizacion_admin_expone_rol_configurado_a_los_casos_de_uso(monkeypatch):
    monkeypatch.setattr(seguridad, "_exigir_secreto_jwt", lambda: "secreto")
    monkeypatch.setattr(
        seguridad, "_decodificar_token_admin",
        lambda *_: {"sub": "admin-finanzas", "role": "dashboard_admin"},
    )
    monkeypatch.setattr(
        seguridad, "_cuentas_admin_configuradas",
        lambda: {"admin-finanzas": {"rol": "finanzas"}},
    )
    monkeypatch.setattr(seguridad, "_exigir_sesion_admin", lambda _datos: None)

    datos = seguridad._autorizar_admin("token-valido")

    assert datos["sub"] == "admin-finanzas"
    assert datos["support_role"] == "finanzas"
