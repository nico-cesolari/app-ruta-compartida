# Archivo: backend/test_eliminacion_cuenta_modular.py
"""Pruebas de coordinación transaccional del borrado de cuenta."""
from __future__ import annotations

from contextlib import contextmanager

from modulos.identidad import servicio_eliminacion_cuenta as servicio


class ConexionFalsa:
    def __init__(self, registro: list):
        self.registro = registro

    def __enter__(self):
        self.registro.append("abrir")
        return self

    def __exit__(self, tipo, valor, traza):
        self.registro.append("cerrar")


def _reemplazar_colaboradores(monkeypatch, conexion, registro) -> None:
    for nombre, modulo, funcion in (
        ("soporte", servicio.soporte, "eliminar_reportes_de_cuenta"),
        ("notificaciones", servicio.notificaciones, "eliminar_referencias_de_cuenta"),
        ("mensajeria", servicio.mensajeria, "eliminar_datos_de_cuenta"),
        ("social", servicio.social, "eliminar_datos_de_cuenta"),
        ("pagos", servicio.pagos, "eliminar_datos_de_cuenta"),
        ("viajes", servicio.viajes, "eliminar_datos_de_cuenta"),
    ):
        monkeypatch.setattr(modulo, funcion, lambda con, uid, nombre=nombre: _registrar(registro, nombre, con, conexion))


def _registrar(registro, nombre, con, esperado) -> None:
    assert con is esperado
    registro.append(nombre)


def _preparar(monkeypatch):
    registro = []
    conexion = ConexionFalsa(registro)
    @contextmanager
    def abrir():
        with conexion as con:
            yield con
    monkeypatch.setattr(servicio, "conexion", abrir)
    monkeypatch.setattr(servicio, "bloquear_recurso", lambda *_args: None)
    monkeypatch.setattr(servicio, "_obtener_objetos_chat", lambda con, uid: [])
    monkeypatch.setattr(servicio, "_exigir_sin_viajes_activos", lambda con, uid: None)
    monkeypatch.setattr(
        servicio.repositorio, "obtener_cuenta", lambda con, uid: {"email": "ana@example.com"}
    )
    return registro, conexion


def test_borrado_usa_una_sola_conexion_y_delega_en_orden(monkeypatch) -> None:
    registro, conexion = _preparar(monkeypatch)
    _reemplazar_colaboradores(monkeypatch, conexion, registro)
    monkeypatch.setattr(
        servicio.repositorio, "eliminar_datos_identidad",
        lambda con, uid, correo: _registrar_identidad(registro, con, conexion, correo),
    )

    resultado = servicio.eliminar_cuenta("usuario-1")

    assert resultado is True
    assert registro == [
        "abrir", "soporte", "notificaciones", "mensajeria",
        "social", "pagos", "viajes", "identidad", "cerrar",
    ]


def _registrar_identidad(registro, con, esperado, correo) -> None:
    assert con is esperado
    assert correo == "ana@example.com"
    registro.append("identidad")


def test_cuenta_inexistente_no_ejecuta_limpiezas(monkeypatch) -> None:
    registro, conexion = _preparar(monkeypatch)
    monkeypatch.setattr(servicio.repositorio, "obtener_cuenta", lambda con, uid: None)
    monkeypatch.setattr(
        servicio, "_eliminar_referencias_de_dominios",
        lambda con, uid: (_ for _ in ()).throw(AssertionError("No debe limpiar")),
    )

    resultado = servicio.eliminar_cuenta("inexistente", "alternativo@example.com")

    assert resultado is False
    assert registro == ["abrir", "cerrar"]


def test_baja_bloquea_la_cuenta_antes_de_consultar_si_existe(monkeypatch) -> None:
    registro, conexion = _preparar(monkeypatch)
    llamadas = []

    def bloquear(con, recurso):
        assert con is conexion
        llamadas.append(("bloqueo", recurso))

    monkeypatch.setattr(servicio, "bloquear_recurso", bloquear, raising=False)
    _reemplazar_colaboradores(monkeypatch, conexion, registro)
    monkeypatch.setattr(
        servicio.repositorio,
        "obtener_cuenta",
        lambda con, uid: llamadas.append(("consulta", uid))
        or {"email": "ana@example.com"},
    )
    monkeypatch.setattr(servicio.repositorio, "eliminar_datos_identidad", lambda *_: None)
    monkeypatch.setattr(servicio, "_encolar_objetos_storage", lambda *_: 0)

    resultado = servicio.eliminar_cuenta("usuario-1")

    assert resultado is True
    assert llamadas == [
        ("bloqueo", "cuenta:usuario-1"),
        ("consulta", "usuario-1"),
    ]


def test_objetos_adicionales_se_recopilan_despues_del_bloqueo_de_cuenta(monkeypatch):
    registro, conexion = _preparar(monkeypatch)

    def bloquear(con, recurso):
        assert con is conexion
        registro.append(("bloqueo", recurso))

    monkeypatch.setattr(servicio, "bloquear_recurso", bloquear, raising=False)
    _reemplazar_colaboradores(monkeypatch, conexion, registro)
    monkeypatch.setattr(
        servicio.repositorio,
        "eliminar_datos_identidad",
        lambda *_: registro.append("identidad"),
    )

    def obtener_objetos(con, usuario_id):
        assert con is conexion
        registro.append(("recopilar_storage", usuario_id))
        return ["identidad/usuario-1/perfil/foto.jpg"]

    gestor = servicio.GestorEliminacionCuenta(
        abrir_conexion=servicio.conexion,
        obtener_objetos_chat=lambda con, uid: [],
        eliminar_objetos_storage=lambda _rutas: False,
        encolar_objetos_storage=lambda con, rutas: registro.append(
            ("encolar", list(rutas))
        ) or len(rutas),
    )

    resultado = gestor.ejecutar(
        "usuario-1",
        objetos_adicionales=obtener_objetos,
    )

    assert resultado is True
    assert registro.index(("bloqueo", "cuenta:usuario-1")) < registro.index(
        ("recopilar_storage", "usuario-1")
    )
    assert registro.index(("recopilar_storage", "usuario-1")) < registro.index(
        ("encolar", ["identidad/usuario-1/perfil/foto.jpg"])
    )


def test_eliminacion_conserva_compatibilidad_con_lista_de_objetos_storage(monkeypatch):
    registro, conexion = _preparar(monkeypatch)
    _reemplazar_colaboradores(monkeypatch, conexion, registro)
    monkeypatch.setattr(
        servicio.repositorio,
        "eliminar_datos_identidad",
        lambda *_: registro.append("identidad"),
    )

    gestor = servicio.GestorEliminacionCuenta(
        abrir_conexion=servicio.conexion,
        obtener_objetos_chat=lambda con, uid: [],
        eliminar_objetos_storage=lambda _rutas: False,
        encolar_objetos_storage=lambda con, rutas: registro.append(
            ("encolar", list(rutas))
        ) or len(rutas),
    )

    assert gestor.ejecutar(
        "usuario-1",
        objetos_adicionales=["identidad/usuario-1/perfil/avatar.jpg"],
    )
    assert ("encolar", ["identidad/usuario-1/perfil/avatar.jpg"]) in registro
