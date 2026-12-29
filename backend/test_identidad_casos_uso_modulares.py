# Archivo: backend/test_identidad_casos_uso_modulares.py
"""Contratos de los casos de uso extraídos del transporte HTTP de Identidad."""
from __future__ import annotations

import pytest
from modulos.identidad.errores import ErrorIdentidad
from modulos.identidad.modelos import PerfilConductorBody

from compartido.persistencia import IntegrityError
from modulos.identidad.politicas import oauth as politicas
from modulos.identidad import (
    servicio_autenticacion_correo as autenticacion,
    servicio_oauth as oauth,
    servicio_perfil as perfil,
)


def test_actualizacion_de_perfil_normaliza_campos(monkeypatch) -> None:
    cambios_guardados = {}
    monkeypatch.setattr(
        perfil, "actualizar_perfil_repo",
        lambda _usuario, cambios: cambios_guardados.update(cambios) or cambios,
    )
    resultado = perfil.actualizar_perfil_usuario(
        "usuario-1", {"telefono": "  3511234567 ", "bio": "  ", "foto": ""}
    )
    assert resultado == {"telefono": "3511234567", "bio": None, "foto": None}
    assert cambios_guardados == resultado


def test_actualizacion_de_perfil_conserva_acentos_en_nombres(monkeypatch) -> None:
    cambios_guardados = {}
    monkeypatch.setattr(perfil, "obtener_roles", lambda _usuario: [])
    monkeypatch.setattr(
        perfil, "actualizar_perfil_repo",
        lambda _usuario, cambios: cambios_guardados.update(cambios) or cambios,
    )

    resultado = perfil.actualizar_perfil_usuario(
        "usuario-1", {"nombre": "  Lucía García  "}
    )

    assert resultado["nombre"] == "Lucía García"
    assert cambios_guardados["nombre"] == "Lucía García"


def test_actualizacion_de_perfil_conserva_acentos_unicode_fuera_del_alfabeto_espanol(monkeypatch) -> None:
    monkeypatch.setattr(perfil, "obtener_roles", lambda _usuario: [])
    cambios_guardados = {}
    monkeypatch.setattr(
        perfil,
        "actualizar_perfil_repo",
        lambda _usuario, cambios: cambios_guardados.update(cambios) or {"nombre": cambios["nombre"]},
    )

    resultado = perfil.actualizar_perfil_usuario("usuario-1", {"nombre": "Zoë García"})

    assert resultado["nombre"] == "Zoë García"
    assert cambios_guardados["nombre"] == "Zoë García"


def test_comparacion_de_nombres_no_exige_que_coincidan_las_tildes() -> None:
    from modulos.identidad.normalizacion import clave_nombre_legal

    assert clave_nombre_legal("Lucía García") == clave_nombre_legal("Lucia Garcia")


def test_perfil_no_acepta_nombre_vacio() -> None:
    with pytest.raises(ErrorIdentidad) as error:
        perfil.actualizar_perfil_usuario("usuario-1", {"nombre": "   "})
    assert error.value.codigo_http == 400
    assert error.value.mensaje == "El nombre no puede estar vacío."


def test_perfil_de_conductor_debe_coincidir_con_la_licencia(monkeypatch) -> None:
    monkeypatch.setattr(perfil, "obtener_roles", lambda _usuario: ["conductor"])
    monkeypatch.setattr(
        perfil, "obtener_licencia_conducir",
        lambda _usuario: {"estado": "validada", "nombre_completo": "Nicolás Cesolari"},
    )
    with pytest.raises(ErrorIdentidad) as error:
        perfil.actualizar_perfil_usuario("usuario-1", {"nombre": "Otra Persona"})
    assert error.value.codigo_http == 409


def test_google_conserva_el_nombre_y_la_foto_elegidos_en_el_perfil(monkeypatch) -> None:
    existente = {"nombre": "Nombre elegido", "foto": "foto-elegida"}
    guardados = []
    consultas = iter([existente, existente])
    monkeypatch.setattr(oauth, "obtener_usuario", lambda _usuario: next(consultas))
    monkeypatch.setattr(oauth, "guardar_usuario", guardados.append)
    monkeypatch.setattr(oauth, "correo_usado_por_otra_cuenta", lambda *_args: False)
    usuario, es_nuevo = oauth.sincronizar_usuario_google(
        "google-1", "nuevo@example.com", "Nombre de Google", "foto-google"
    )
    assert not es_nuevo
    assert usuario == existente
    assert guardados[0]["nombre"] == "Nombre elegido"
    assert guardados[0]["foto"] == "foto-elegida"


def test_apple_rechaza_un_correo_declarado_como_no_verificado(monkeypatch) -> None:
    monkeypatch.setattr(oauth, "obtener_usuario", lambda _usuario: None)
    with pytest.raises(ErrorIdentidad) as error:
        oauth.sincronizar_usuario_apple("apple-1", "persona@example.com", False)
    assert error.value.codigo_http == 422


def test_google_rechaza_correo_vinculado_a_otra_cuenta_antes_de_guardar():
    from modulos.identidad.casos_uso.oauth import GestorOAuth

    guardados = []
    verificaciones = []
    gestor = GestorOAuth(
        consultar_usuario=lambda _uid: None,
        guardar_usuario_local=guardados.append,
        correo_ya_vinculado=lambda email, uid: (
            verificaciones.append((email, uid)) or True
        ),
    )

    with pytest.raises(ErrorIdentidad) as error:
        gestor.sincronizar_google(
            "google-nuevo", " PERSONA@EXAMPLE.COM ", "Persona", None,
        )

    assert error.value.codigo_http == 409
    assert verificaciones == [("persona@example.com", "google-nuevo")]
    assert guardados == []


def test_apple_rechaza_correo_vinculado_a_otra_cuenta_antes_de_guardar():
    from modulos.identidad.casos_uso.oauth import GestorOAuth

    guardados = []
    verificaciones = []
    gestor = GestorOAuth(
        consultar_usuario=lambda _uid: None,
        guardar_usuario_local=guardados.append,
        correo_ya_vinculado=lambda email, uid: (
            verificaciones.append((email, uid)) or True
        ),
    )

    with pytest.raises(ErrorIdentidad) as error:
        gestor.sincronizar_apple(
            "apple-nuevo", "persona@example.com", True,
        )

    assert error.value.codigo_http == 409
    assert verificaciones == [("persona@example.com", "apple-nuevo")]
    assert guardados == []


def test_apple_reutiliza_un_correo_real_si_no_llega_el_claim(monkeypatch) -> None:
    existente = {
        "email": "persona@example.com",
        "nombre": "Nombre guardado",
        "foto": None,
    }
    guardados = []
    consultas = iter([existente, existente])
    monkeypatch.setattr(oauth, "obtener_usuario", lambda _usuario: next(consultas))
    monkeypatch.setattr(oauth, "guardar_usuario", guardados.append)
    monkeypatch.setattr(oauth, "correo_usado_por_otra_cuenta", lambda *_args: False)
    usuario, es_nuevo = oauth.sincronizar_usuario_apple("apple-1", None, None)
    assert not es_nuevo
    assert usuario == existente
    assert guardados[0]["email"] == "persona@example.com"


def test_reenvio_de_codigo_no_cambia_la_regla_de_registro_pendiente(monkeypatch) -> None:
    pendiente = {"reenvios": 0, "expira": 1}
    cambios = []
    monkeypatch.setattr(autenticacion, "normalizar_email", lambda email: email.strip().lower())
    monkeypatch.setattr(autenticacion, "obtener_registro_pendiente", lambda _email: pendiente)
    monkeypatch.setattr(autenticacion, "actualizar_codigo_registro", lambda *args: cambios.append(args))
    monkeypatch.setattr(autenticacion, "_nuevo_codigo", lambda: "123456")
    monkeypatch.setattr(autenticacion, "hash_codigo_registro", lambda _email, codigo: f"hash:{codigo}")
    email, codigo = autenticacion.preparar_reenvio(" PERSONA@EXAMPLE.COM ")
    assert (email, codigo) == ("persona@example.com", "123456")
    assert cambios[0][1] == "hash:123456"


def test_conflicto_de_patente_se_traduce_a_conflicto_http(monkeypatch) -> None:
    monkeypatch.setattr(
        perfil, "guardar_imagen_identidad",
        lambda *_args: "vehiculos/u1/principal/prueba.jpg",
    )
    monkeypatch.setattr(perfil, "eliminar_imagen_identidad", lambda *_args: None)
    monkeypatch.setattr(perfil, "guardar_perfil_repo", lambda _perfil: (_ for _ in ()).throw(IntegrityError("duplicada")))
    with pytest.raises(ErrorIdentidad) as error:
        perfil.guardar_perfil_conductor(
            "usuario-1",
            {
                "marca_modelo": "Toyota Corolla",
                "anio": 2022,
                "patente": "AA123BB",
                "color": "Blanco",
                "foto_vehiculo": None,
            },
        )
    assert error.value.codigo_http == 409



def test_politicas_oauth_son_puras_y_conservan_perfil_google() -> None:
    existente = {"nombre": "Nombre elegido", "foto": "foto-local"}
    usuario = politicas.usuario_google(
        "google-1", "persona@example.com", "Nombre Google", "foto-google", existente
    )
    assert usuario == {
        "google_id": "google-1",
        "email": "persona@example.com",
        "nombre": "Nombre elegido",
        "foto": "foto-local",
    }


def test_politica_oauth_usa_datos_del_proveedor_para_cuenta_nueva() -> None:
    usuario = politicas.usuario_google(
        "google-2", "persona@example.com", "Nombre Google", "foto-google", None
    )
    assert usuario["nombre"] == "Nombre Google"
    assert usuario["foto"] == "foto-google"


def test_politica_apple_conserva_nombre_y_foto_existentes() -> None:
    existente = {"nombre": "Nombre local", "foto": "foto-local"}
    usuario = politicas.usuario_apple("apple-1", "persona@example.com", existente)
    assert usuario == {
        "google_id": "apple-1",
        "email": "persona@example.com",
        "nombre": "Nombre local",
        "foto": "foto-local",
    }


@pytest.mark.parametrize(
    ("email", "esperado"),
    [
        ("persona@example.com", True),
        ("persona@apple.local", False),
        ("persona@google.local", False),
        ("sin-arroba", False),
        ("", False),
    ],
)
def test_politica_valida_correos_reales_de_apple(email: str, esperado: bool) -> None:
    assert politicas.correo_apple_valido(email) is esperado



def test_fachada_oauth_anterior_conserva_compatibilidad() -> None:
    import modulos.identidad.politicas.oauth as politicas_oauth

    assert politicas_oauth.usuario_google is politicas.usuario_google
    assert politicas_oauth.usuario_apple is politicas.usuario_apple



def test_modelo_vehiculo_acepta_campos_separados_y_conserva_compatibilidad():
    desde_catalogo = PerfilConductorBody(
        marca="Toyota", modelo="Corolla", version="XEI",
        anio=2023, patente="AA123BB", color="Blanco",
        foto_vehiculo="data:image/png;base64," + "A" * 120,
    )
    legado = PerfilConductorBody(
        marca_modelo="Toyota Corolla", anio=2023, patente="AA123BB",
        color="Blanco",
        foto_vehiculo="data:image/png;base64," + "A" * 120,
    )

    assert desde_catalogo.marca_modelo == "Toyota Corolla"
    assert (desde_catalogo.marca, desde_catalogo.modelo, desde_catalogo.version) == (
        "Toyota", "Corolla", "XEI",
    )
    assert legado.marca_modelo == "Toyota Corolla"
    assert legado.marca is None and legado.modelo is None

    sin_color = PerfilConductorBody(
        marca="Toyota", modelo="Yaris", anio=2022, patente="AB123CD",
        color="", foto_vehiculo="data:image/png;base64," + "A" * 120,
    )
    con_espacios = PerfilConductorBody(
        marca="Toyota", modelo="Yaris", anio=2022, patente="AB123CD",
        color="  Gris  ", foto_vehiculo="data:image/png;base64," + "A" * 120,
    )
    assert sin_color.color == ""
    assert con_espacios.color == "Gris"


def test_consulta_perfil_completo_firma_foto_fuera_de_autenticacion() -> None:
    from modulos.identidad.casos_uso.perfil import GestorPerfilCuenta

    llamadas = []
    def firmar_foto(clave):
        llamadas.append(clave)
        return "https://storage.example/foto-firmada"

    gestor = GestorPerfilCuenta(
        consultar_usuario=lambda _uid: {
            "google_id": "usuario-1",
            "email": "ana@example.com",
            "nombre": "Ana",
            "foto": "perfiles/u1/avatar.jpg",
            "token_version": 7,
        },
        presentar_imagen=firmar_foto,
    )

    perfil = gestor.consultar("usuario-1")

    assert perfil == {
        "google_id": "usuario-1",
        "email": "ana@example.com",
        "nombre": "Ana",
        "foto": "https://storage.example/foto-firmada",
    }
    assert llamadas == ["perfiles/u1/avatar.jpg"]



def test_baja_de_cuenta_usa_correo_del_perfil_si_principal_no_lo_envia(monkeypatch) -> None:
    from modulos.identidad.casos_uso.perfil import GestorPerfilCuenta
    llamadas = []

    gestor = GestorPerfilCuenta(
        consultar_usuario=lambda _uid: {
            "google_id": "usuario-1",
            "email": "ana@example.com",
            "foto": None,
        },
        eliminar_cuenta=lambda uid, email, **kwargs: (
            llamadas.append((uid, email, kwargs.get("objetos_adicionales"))) or True
        ),
    )

    resultado = gestor.eliminar_cuenta("usuario-1", None)

    assert resultado["ok"] is True
    assert len(llamadas) == 1
    assert llamadas[0][:2] == ("usuario-1", "ana@example.com")
    assert callable(llamadas[0][2])

