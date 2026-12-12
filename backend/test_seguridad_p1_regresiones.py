# Archivo: backend/test_seguridad_p1_regresiones.py
"""Regresiones P1 para fechas, JWT, búsquedas y autorización REST."""

from datetime import datetime, timezone

import jwt
import pytest

from compartido.fechas import (
    datetime_a_iso_utc, fecha_hora_usuario_a_utc, fecha_local_calendario,
)
from compartido.sql import buscar_patron_like
from modulos.identidad.casos_uso.sesiones import crear_token_propio
from modulos.mensajeria.casos_uso.conversaciones import _validar_acceso_lectura
from modulos.mensajeria.errores import ErrorMensaje
from modulos.viajes.persistencia.busqueda_viajes import _agregar_evento, _agregar_lugares
from modulos.viajes.persistencia import eventos as repositorio_eventos
from modulos.viajes.utilidades import validar_fecha


def test_fechas_naive_tienen_la_misma_semantica_cordoba_en_endpoints():
    solicitud = fecha_hora_usuario_a_utc("2026-11-23T10:00:00")
    publicada = fecha_hora_usuario_a_utc(validar_fecha("2026-11-23T10:00:00"))
    assert solicitud == publicada == datetime(2026, 11, 23, 13, 0, tzinfo=timezone.utc)


def test_fecha_z_cruza_medianoche_segun_cordoba_y_utc_es_canonico():
    instante = fecha_hora_usuario_a_utc("2026-11-23T02:30:00Z")
    assert fecha_local_calendario(instante) == "2026-11-22"
    assert datetime_a_iso_utc(instante) == "2026-11-23T02:30:00.000000Z"


@pytest.mark.parametrize(
    ("valor", "esperado"),
    [
        ("100%_real", "%100\\%\\_real%"),
        (r"ruta\\%_", r"%ruta\\\\\\%\\_%"),
    ],
)
def test_patron_like_escapa_comodines_del_usuario(valor, esperado):
    assert buscar_patron_like(valor) == esperado


def test_filtros_de_viajes_escapan_porcentaje_y_guion_bajo():
    sql, parametros = _agregar_lugares("SELECT 1", [], {"origen": "100%_real"})
    assert "LIKE ? ESCAPE" in sql
    assert parametros == ["%100\\%\\_real%"]
    sql, parametros = _agregar_evento("SELECT 1", [], "festival_100%")
    assert "LIKE ? ESCAPE" in sql
    assert parametros == ["%festival\\_100\\%%", "%festival\\_100\\%%"]


def test_catalogo_eventos_usa_like_literal():
    class Resultado:
        def fetchall(self):
            return []
    class Conexion:
        consulta = None
        parametros = None
        def execute(self, consulta, parametros):
            self.consulta, self.parametros = consulta, parametros
            return Resultado()
    con = Conexion()
    repositorio_eventos.listar_eventos(con, "rock_100%", None, None)
    assert "LIKE ? ESCAPE" in con.consulta
    assert con.parametros == ("%rock\\_100\\%%", "%rock\\_100\\%%")


def test_jwt_no_incluye_email_en_claims(monkeypatch):
    secreto = "test-only-jwt-secret-not-for-production-0123456789-abcdef"
    monkeypatch.setenv("ACCESS_TOKEN_SIGNING_KEY_K1", "")
    monkeypatch.setenv("JWT_SECRET", secreto)
    token = crear_token_propio({
        "google_id": "usuario-1", "email": "privado@example.com",
        "token_version": 0,
    })
    claims = jwt.decode(token, secreto, algorithms=["HS256"])
    assert claims["sub"] == "usuario-1"
    assert "email" not in claims


def test_rest_rechaza_lectura_si_amistad_ya_no_esta_activa():
    class Repositorio:
        def obtener_conversacion(self, con, tipo, conv):
            return {"usuario_1_id": "a", "usuario_2_id": "b"}

    with pytest.raises(ErrorMensaje) as error:
        _validar_acceso_lectura(
            object(), "amigo", "conv-1", "a", Repositorio(),
            bloqueo_activo_fn=lambda *_: False,
            son_amigos_fn=lambda *_: False,
        )
    assert error.value.codigo == 403
    assert "amistad activa" in error.value.mensaje
