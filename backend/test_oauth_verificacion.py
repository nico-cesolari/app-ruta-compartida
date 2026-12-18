# Archivo: backend/test_oauth_verificacion.py
"""Pruebas de verificación del correo reclamado por Google OAuth."""
from __future__ import annotations

import pytest
from fastapi import HTTPException

from modulos.identidad.rutas.oauth import _exigir_correo_google_verificado


def test_acepta_correo_verificado_por_google() -> None:
    assert _exigir_correo_google_verificado({
        "email": "persona@example.com",
        "email_verified": True,
    }) == "persona@example.com"


@pytest.mark.parametrize(
    "datos",
    [
        {"email": "persona@example.com", "email_verified": False},
        {"email": "persona@example.com", "email_verified": "false"},
        {"email": "persona@example.com"},
        {"email_verified": True},
        {"email": "   ", "email_verified": True},
    ],
)
def test_rechaza_correo_ausente_o_no_verificado(datos: dict) -> None:
    with pytest.raises(HTTPException) as error:
        _exigir_correo_google_verificado(datos)
    assert error.value.status_code == 401


def test_oauth_limita_por_sub_tras_verificar_token_y_antes_de_sincronizar(monkeypatch) -> None:
    from fastapi import BackgroundTasks
    from modulos.identidad.modelos import LoginGoogleBody
    from modulos.identidad.rutas import oauth

    eventos = []
    monkeypatch.setattr(oauth, "obtener_ip_cliente", lambda _request: "203.0.113.41")
    monkeypatch.setattr(
        oauth, "exigir_limite_ip",
        lambda *args: eventos.append(("ip", args[0], args[1])),
    )
    monkeypatch.setattr(
        oauth, "_verificar_token_google",
        lambda _token: eventos.append(("verificar",)) or {
            "sub": "google-sub-verificado",
            "email": "persona@example.com",
            "email_verified": True,
            "aud": "audiencia-prueba",
        },
    )
    monkeypatch.setattr(
        oauth, "_exigir_audiencia_google",
        lambda _datos: eventos.append(("audiencia",)),
    )
    monkeypatch.setattr(
        oauth, "_exigir_correo_google_verificado",
        lambda _datos: eventos.append(("correo",)) or "persona@example.com",
    )
    monkeypatch.setattr(
        oauth, "exigir_limite_autenticacion",
        lambda operacion, sub, *_args, **_kwargs: eventos.append(
            ("sub", operacion, sub)
        ),
    )
    monkeypatch.setattr(
        oauth.gestor_oauth, "sincronizar_google",
        lambda *args: eventos.append(("sincronizar",)) or (
            {"google_id": "usuario-1", "email": "persona@example.com"}, False,
        ),
    )
    monkeypatch.setattr(oauth, "respuesta_sesion", lambda _usuario: {"token": "sesion"})

    resultado = oauth.login_con_google(
        LoginGoogleBody(id_token="token-google-de-prueba-con-longitud-valida-1234567890", fecha_nacimiento="2000-01-01"),
        BackgroundTasks(),
        None,
    )

    assert resultado == {"token": "sesion"}
    assert [evento[0] for evento in eventos] == [
        "ip", "verificar", "audiencia", "correo", "sub", "sincronizar",
    ]
    assert eventos[4] == (
        "sub", "oauth_google", "google-sub-verificado",
    )


def test_google_sin_audiencias_configuradas_no_impide_iniciar_api(monkeypatch) -> None:
    from modulos.identidad.rutas import oauth

    monkeypatch.setattr(oauth, "GOOGLE_AUDIENCIAS", [])
    with pytest.raises(HTTPException) as error:
        oauth.login_con_google(
            object(),  # La configuración se valida antes de inspeccionar el cuerpo.
            object(),
            object(),
        )
    assert error.value.status_code == 503
    assert "Google" in str(error.value.detail)
