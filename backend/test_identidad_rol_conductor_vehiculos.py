# Archivo: backend/test_identidad_rol_conductor_vehiculos.py
"""Regresiones: habilitar Conductor antecede a la asociación de vehículos."""

from contextlib import contextmanager
from types import SimpleNamespace

import pytest

from modulos.identidad.errores import ErrorIdentidad
from modulos.identidad.modelos import RolesBody
from modulos.identidad.rutas import perfil
from modulos.viajes.casos_uso.roles import GestorRolesViaje


def test_habilitar_conductor_no_requiere_vehiculo_si_licencia_y_nombre_estan_validados():
    @contextmanager
    def abrir_conexion():
        yield object()

    class RepositorioRoles:
        def tiene_viajes_registrados(self, _con, _usuario_id):
            return False

        def tiene_reservas_activas(self, _con, _usuario_id):
            return False

    roles_guardados = []
    gestor = GestorRolesViaje(
        conductor_habilitado=lambda _usuario_id: True,
        nombres_coinciden=lambda *_args: True,
        obtener_licencia=lambda _usuario_id: {"nombre_completo": "Persona"},
        reemplazar_roles=lambda _con, _usuario_id, roles: roles_guardados.append(roles),
        abrir_conexion=abrir_conexion,
        bloquear_cuenta_activa=lambda *_args: None,
        repositorio_roles=RepositorioRoles(),
    )

    resultado = gestor.actualizar(
        RolesBody(roles=["pasajero", "conductor"]),
        {
            "google_id": "usuario-1", "nombre": "Persona", "foto": "foto.jpg",
            "telefono": "3511234567", "ciudad": "Leones", "bio": "Viajo seguido.",
        },
    )

    assert resultado == {"roles": ["conductor", "pasajero"]}
    assert roles_guardados == [["conductor", "pasajero"]]


@pytest.mark.parametrize("endpoint", ["asociar", "legado", "reactivar"])
def test_no_permite_asociar_o_reactivar_sin_rol_conductor(monkeypatch, endpoint):
    monkeypatch.setattr(perfil, "obtener_roles", lambda _usuario_id: ["pasajero"])
    fake = SimpleNamespace(
        crear=lambda *_args: pytest.fail("No debía crear vehículo"),
        guardar_principal=lambda *_args: pytest.fail("No debía guardar perfil conductor"),
        reactivar=lambda *_args: pytest.fail("No debía reactivar vehículo"),
    )
    monkeypatch.setattr(perfil, "gestor_vehiculos", fake)
    usuario = {"google_id": "usuario-1"}

    with pytest.raises(ErrorIdentidad) as error:
        if endpoint == "asociar":
            perfil.asociar_vehiculo(None, usuario)
        elif endpoint == "legado":
            perfil.guardar_mi_perfil_conductor(None, usuario)
        else:
            perfil.reactivar_vehiculo("vehiculo-1", usuario)

    assert error.value.codigo_http == 403
    assert "habilitá el rol Conductor" in error.value.mensaje


def test_asociar_vehiculo_con_rol_conductor_usa_el_gestor(monkeypatch):
    monkeypatch.setattr(
        perfil, "obtener_roles", lambda _usuario_id: ["pasajero", "conductor"],
    )
    esperado = {"id": "vehiculo-1"}
    llamadas = []
    gestor = SimpleNamespace(
        crear=lambda usuario_id, datos: llamadas.append((usuario_id, datos)) or esperado,
    )
    monkeypatch.setattr(perfil, "gestor_vehiculos", gestor)
    body = SimpleNamespace(model_dump=lambda: {"patente": "AA123BB"})

    resultado = perfil.asociar_vehiculo(body, {"google_id": "usuario-1"})

    assert resultado is esperado
    assert llamadas == [("usuario-1", {"patente": "AA123BB"})]
