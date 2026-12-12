# Archivo: backend/test_vinculacion_cuentas.py
"""Política explícita: no fusionar identidades de proveedores automáticamente."""

import pytest

from compartido.persistencia import IntegrityError
from modulos.identidad.casos_uso.oauth import GestorOAuth
from modulos.identidad.errores import ErrorIdentidad


class Politicas:
    @staticmethod
    def usuario_google(uid, email, nombre, foto, existente):
        return {
            "google_id": uid, "email": email, "nombre": nombre,
            "foto": foto, "creado": "2026-11-23T10:00:00Z",
        }


def test_google_no_fusiona_automaticamente_si_correo_esta_en_otra_cuenta():
    guardados = []
    gestor = GestorOAuth(
        consultar_usuario=lambda uid: None,
        guardar_usuario_local=lambda usuario: (
            guardados.append(usuario),
            (_ for _ in ()).throw(IntegrityError("unique email hash")),
        ),
        politica_oauth=Politicas,
    )
    with pytest.raises(ErrorIdentidad) as error:
        gestor.sincronizar_google(
            "google-id-nuevo", "persona@example.com", "Persona", None,
        )
    assert error.value.codigo_http == 409
    assert "No fusionamos cuentas automáticamente" in str(error.value)
    assert len(guardados) == 1
