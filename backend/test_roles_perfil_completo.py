"""Verifica el requisito de perfil completo para activar el rol Conductor."""
from contextlib import contextmanager
from types import SimpleNamespace

import pytest

from modulos.identidad.modelos import RolesBody
from modulos.viajes.casos_uso.roles import ErrorCambioRoles, GestorRolesViaje


PERFIL_COMPLETO = {
    "nombre": "Ana Pérez",
    "foto": "foto.jpg",
    "telefono": "3511234567",
    "ciudad": "Leones",
    "bio": "Viajo seguido.",
}


def crear_gestor(perfil, roles_guardados):
    @contextmanager
    def abrir():
        yield object()

    return GestorRolesViaje(
        abrir_conexion=abrir,
        bloquear_cuenta_activa=lambda *_args: None,
        repositorio_roles=SimpleNamespace(
            tiene_viajes_registrados=lambda *_args: False,
            tiene_reservas_activas=lambda *_args: False,
        ),
        conductor_habilitado=lambda _uid: True,
        obtener_licencia=lambda _uid: {"nombre_completo": "Ana Pérez"},
        nombres_coinciden=lambda nombre, legal: nombre == legal,
        obtener_usuario_por_id=lambda _uid: perfil,
        reemplazar_roles=lambda *_args: roles_guardados.append(True),
    )


def test_habilitar_conductor_permite_perfil_completo_persistido():
    roles_guardados = []
    gestor = crear_gestor(PERFIL_COMPLETO.copy(), roles_guardados)

    resultado = gestor.actualizar(
        RolesBody(roles=["pasajero", "conductor"]),
        {"google_id": "usuario-completo", "nombre": "Ana Pérez"},
    )

    assert resultado == {"roles": ["conductor", "pasajero"]}
    assert roles_guardados == [True]


@pytest.mark.parametrize(
    ("campo", "valor"),
    [
        ("nombre", "   "),
        ("foto", None),
        ("telefono", "  "),
        ("ciudad", "\t"),
        ("bio", "\n"),
    ],
)
def test_habilitar_conductor_requiere_los_cinco_campos_del_perfil(campo, valor):
    roles_guardados = []
    perfil = PERFIL_COMPLETO.copy()
    perfil[campo] = valor
    gestor = crear_gestor(perfil, roles_guardados)

    with pytest.raises(ErrorCambioRoles, match="100%"):
        gestor.actualizar(
            RolesBody(roles=["pasajero", "conductor"]),
            {"google_id": "usuario-incompleto", "nombre": "Ana Pérez"},
        )

    assert roles_guardados == []
