# Archivo: backend/test_roles_modulares.py
"""Pruebas de persistencia y dependencias de la gestión de roles."""
from __future__ import annotations

import sqlite3

from modulos.identidad.persistencia.roles import (
    listar_roles,
    quitar_conductor,
    reemplazar_roles,
    revocar_conductores_sin_licencia,
)
import modulos.viajes.persistencia.roles_viaje as repositorio_roles_viaje


def _conexion_roles() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.execute(
        "CREATE TABLE roles_usuario (usuario_id TEXT NOT NULL, rol TEXT NOT NULL, habilitado_en TEXT)"
    )
    con.execute(
        """CREATE TABLE licencias_conducir (
            usuario_id TEXT PRIMARY KEY, estado TEXT, vencimiento TEXT
        )"""
    )
    con.execute(
        "CREATE TABLE viajes (id TEXT, conductor_id TEXT)"
    )
    con.execute(
        "CREATE TABLE solicitudes_reserva (id TEXT, pasajero_id TEXT, estado TEXT)"
    )
    return con


def test_identidad_reemplaza_roles_sobre_la_transaccion_activa() -> None:
    con = _conexion_roles()
    con.execute(
        "INSERT INTO roles_usuario (usuario_id, rol) VALUES ('usuario-1', 'pasajero')"
    )

    reemplazar_roles(con, "usuario-1", ["conductor", "pasajero"])

    roles = con.execute(
        "SELECT rol FROM roles_usuario WHERE usuario_id = ? ORDER BY rol",
        ("usuario-1",),
    ).fetchall()
    assert [fila[0] for fila in roles] == ["conductor", "pasajero"]
    con.close()


def test_viajes_informa_dependencias_activas_sin_escribir_roles() -> None:
    con = _conexion_roles()
    con.execute("INSERT INTO viajes VALUES ('viaje-1', 'conductor-1')")
    con.execute(
        "INSERT INTO solicitudes_reserva VALUES ('solicitud-1', 'pasajero-1', 'pendiente')"
    )

    assert repositorio_roles_viaje.tiene_viajes_registrados(
        con, "conductor-1"
    )
    assert repositorio_roles_viaje.tiene_reservas_activas(con, "pasajero-1")
    assert not repositorio_roles_viaje.tiene_viajes_registrados(
        con, "otro-conductor"
    )
    assert not repositorio_roles_viaje.tiene_reservas_activas(con, "otro-pasajero")
    con.close()


def test_listar_roles_devuelve_solo_roles_de_la_cuenta() -> None:
    con = _conexion_roles()
    con.executemany(
        "INSERT INTO roles_usuario (usuario_id, rol) VALUES (?, ?)",
        [("usuario-1", "pasajero"), ("usuario-1", "conductor"), ("usuario-2", "pasajero")],
    )

    assert listar_roles(con, "usuario-1") == ["conductor", "pasajero"]
    assert listar_roles(con, "usuario-inexistente") == []
    con.close()


def test_reemplazar_roles_conserva_fecha_de_habilitacion_del_conductor() -> None:
    con = _conexion_roles()
    fecha = "2026-05-12T14:30:00+00:00"
    con.execute(
        "INSERT INTO roles_usuario (usuario_id, rol, habilitado_en) VALUES (?, 'conductor', ?)",
        ("usuario-1", fecha),
    )
    reemplazar_roles(con, "usuario-1", ["conductor", "pasajero"])
    assert con.execute(
        "SELECT habilitado_en FROM roles_usuario WHERE usuario_id = ? AND rol = 'conductor'",
        ("usuario-1",),
    ).fetchone()[0] == fecha
    assert con.execute(
        "SELECT habilitado_en FROM roles_usuario WHERE usuario_id = ? AND rol = 'pasajero'",
        ("usuario-1",),
    ).fetchone()[0] is None
    con.close()


def test_rol_conductor_historico_sin_fecha_conserva_el_respaldo_de_actividad() -> None:
    con = _conexion_roles()
    con.execute("INSERT INTO roles_usuario (usuario_id, rol, habilitado_en) VALUES (?, 'conductor', NULL)", ("usuario-legado",))
    reemplazar_roles(con, "usuario-legado", ["conductor", "pasajero"])
    assert con.execute(
        "SELECT habilitado_en FROM roles_usuario WHERE usuario_id = ? AND rol = 'conductor'",
        ("usuario-legado",),
    ).fetchone()[0] is None
    con.close()


def test_al_habilitar_conductor_por_primera_vez_se_guarda_una_fecha_utc() -> None:
    from datetime import datetime
    con = _conexion_roles()
    con.execute("INSERT INTO roles_usuario (usuario_id, rol) VALUES (?, 'pasajero')", ("usuario-2",))
    reemplazar_roles(con, "usuario-2", ["conductor", "pasajero"])
    valor = con.execute(
        "SELECT habilitado_en FROM roles_usuario WHERE usuario_id = ? AND rol = 'conductor'",
        ("usuario-2",),
    ).fetchone()[0]
    assert datetime.fromisoformat(valor).utcoffset() is not None
    con.close()


def test_quitar_conductor_preserva_el_rol_pasajero() -> None:
    con = _conexion_roles()
    con.executemany(
        "INSERT INTO roles_usuario (usuario_id, rol) VALUES (?, ?)",
        [("usuario-1", "pasajero"), ("usuario-1", "conductor")],
    )

    quitar_conductor(con, "usuario-1")

    assert listar_roles(con, "usuario-1") == ["pasajero"]
    con.close()


def test_revocar_conductores_sin_licencia_vigente() -> None:
    con = _conexion_roles()
    con.executemany(
        "INSERT INTO roles_usuario (usuario_id, rol) VALUES (?, ?)",
        [
            ("vigente", "conductor"),
            ("vencida", "conductor"),
            ("sin-licencia", "conductor"),
            ("vigente", "pasajero"),
        ],
    )
    con.executemany(
        "INSERT INTO licencias_conducir (usuario_id, estado, vencimiento) VALUES (?, ?, ?)",
        [
            ("vigente", "validada", "2027-01-01"),
            ("vencida", "vencida", "2025-01-01"),
        ],
    )

    cantidad = revocar_conductores_sin_licencia(con, "2026-11-07")

    assert cantidad == 2
    assert listar_roles(con, "vigente") == ["conductor", "pasajero"]
    assert listar_roles(con, "vencida") == []
    assert listar_roles(con, "sin-licencia") == []
    con.close()

def test_habilitacion_conductor_requiere_vehiculo_verificado_y_persiste_roles_en_transaccion():
    from contextlib import contextmanager
    from types import SimpleNamespace

    from modulos.identidad.modelos import RolesBody
    from modulos.viajes.casos_uso.roles import GestorRolesViaje

    eventos = []
    conexion_falsa = object()

    @contextmanager
    def abrir():
        eventos.append("abrir")
        yield conexion_falsa
        eventos.append("cerrar")

    repositorio = SimpleNamespace(
        tiene_viajes_registrados=lambda con, uid: False,
        tiene_reservas_activas=lambda con, uid: False,
    )
    # Esta prueba no crea perfiles_conductor ni vehiculos_conductor:
    # activar el rol solo depende de la licencia y la identidad.
    gestor = GestorRolesViaje(
        abrir_conexion=abrir,
        bloquear_cuenta_activa=lambda _con, uid: eventos.append(("bloquear_cuenta", uid)),
        repositorio_roles=repositorio,
        conductor_habilitado=lambda uid: True,
        obtener_licencia=lambda uid: {"nombre_completo": "Ana Pérez"},
        nombres_coinciden=lambda nombre, legal: nombre == legal,
        obtener_usuario_por_id=lambda _uid: {
            "nombre": "Ana Pérez", "foto": "foto.jpg", "telefono": "3511234567",
            "ciudad": "Leones", "bio": "Viajo seguido.",
        },
        vehiculo_habilitado_en_transaccion=lambda con, uid: True,
        reemplazar_roles=lambda con, uid, roles: eventos.append(
            ("guardar", con, uid, roles)
        ),
    )

    resultado = gestor.actualizar(
        RolesBody(roles=["pasajero", "conductor"]),
        {
            "google_id": "usuario-1", "nombre": "Ana Pérez", "foto": "foto.jpg",
            "telefono": "3511234567", "ciudad": "Leones", "bio": "Viajo seguido.",
        },
    )

    assert resultado == {"roles": ["conductor", "pasajero"]}
    assert eventos == [
        "abrir",
        ("bloquear_cuenta", "usuario-1"),
        ("guardar", conexion_falsa, "usuario-1", ["conductor", "pasajero"]),
        "cerrar",
    ]


def test_gestor_roles_conserva_pasajero_aunque_existan_reservas_activas():
    from contextlib import contextmanager
    from types import SimpleNamespace

    from modulos.identidad.modelos import RolesBody
    from modulos.viajes.casos_uso.roles import GestorRolesViaje

    guardados = []

    @contextmanager
    def abrir():
        yield object()

    gestor = GestorRolesViaje(
        abrir_conexion=abrir,
        bloquear_cuenta_activa=lambda *_: None,
        repositorio_roles=SimpleNamespace(
            tiene_viajes_registrados=lambda con, uid: False,
            tiene_reservas_activas=lambda con, uid: True,
        ),
        conductor_habilitado=lambda uid: True,
        obtener_licencia=lambda uid: {"nombre_completo": "Ana Pérez"},
        nombres_coinciden=lambda nombre, legal: True,
        reemplazar_roles=lambda *args: guardados.append(args),
    )

    resultado = gestor.actualizar(
        RolesBody(roles=["conductor"]),
        {
            "google_id": "usuario-1", "nombre": "Ana Pérez", "foto": "foto.jpg",
            "telefono": "3511234567", "ciudad": "Leones", "bio": "Viajo seguido.",
        },
    )

    assert resultado == {"roles": ["conductor", "pasajero"]}
    assert guardados[0][1:] == (
        "usuario-1",
        ["conductor", "pasajero"],
    )


def test_actualizar_roles_vacios_conserva_pasajero():
    from contextlib import contextmanager
    from types import SimpleNamespace

    from modulos.identidad.modelos import RolesBody
    from modulos.viajes.casos_uso.roles import GestorRolesViaje

    guardados = []

    @contextmanager
    def abrir():
        yield object()

    gestor = GestorRolesViaje(
        abrir_conexion=abrir,
        bloquear_cuenta_activa=lambda *_: None,
        repositorio_roles=SimpleNamespace(
            contar_viajes_registrados=lambda con, uid: 0,
            tiene_reservas_activas=lambda con, uid: False,
        ),
        reemplazar_roles=lambda con, uid, roles: guardados.append(
            (uid, roles)
        ),
    )

    resultado = gestor.actualizar(
        RolesBody.model_construct(roles=[]),
        {"google_id": "usuario-1", "nombre": "Ana Pérez"},
    )

    assert resultado == {"roles": ["pasajero"]}
    assert guardados == [("usuario-1", ["pasajero"])]

def test_gestor_roles_permite_activar_conductor_sin_vehiculo_verificado():
    from contextlib import contextmanager
    from types import SimpleNamespace

    from modulos.identidad.modelos import RolesBody
    from modulos.viajes.casos_uso.roles import GestorRolesViaje

    guardados = []

    @contextmanager
    def abrir():
        yield object()

    gestor = GestorRolesViaje(
        abrir_conexion=abrir,
        bloquear_cuenta_activa=lambda *_: None,
        repositorio_roles=SimpleNamespace(
            tiene_viajes_registrados=lambda con, uid: False,
            tiene_reservas_activas=lambda con, uid: False,
        ),
        conductor_habilitado=lambda uid: True,
        obtener_licencia=lambda uid: {"nombre_completo": "Ana Pérez"},
        nombres_coinciden=lambda nombre, legal: True,
        reemplazar_roles=lambda *args: guardados.append(args),
    )

    resultado = gestor.actualizar(
        RolesBody(roles=["pasajero", "conductor"]),
        {
            "google_id": "usuario-1", "nombre": "Ana Pérez", "foto": "foto.jpg",
            "telefono": "3511234567", "ciudad": "Leones", "bio": "Viajo seguido.",
        },
    )

    assert resultado == {"roles": ["conductor", "pasajero"]}
    assert len(guardados) == 1

