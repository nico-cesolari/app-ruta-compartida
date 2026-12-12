# Archivo: backend/test_usuarios_soporte_modular.py
"""Pruebas del caso de uso y repositorio de usuarios de Soporte."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager

from modulos.identidad.cifrado_correo import preparar_correo

from modulos.soporte import router_usuarios, servicio_usuarios_panel as servicio


ESQUEMA_USUARIOS_PANEL = """
CREATE TABLE usuarios (
    google_id TEXT, email TEXT, nombre TEXT, telefono TEXT,
    ciudad TEXT, nombre_confirmado INTEGER, email_hash TEXT
);
CREATE TABLE roles_usuario (usuario_id TEXT, rol TEXT);
CREATE TABLE viajes (id TEXT, conductor_id TEXT);
CREATE TABLE solicitudes_reserva (id TEXT, pasajero_id TEXT);
CREATE TABLE tickets_soporte (id TEXT, email TEXT, usuario_id TEXT);
INSERT INTO usuarios (google_id, email, nombre, telefono, ciudad, nombre_confirmado) VALUES ('u1', 'ana@example.com', 'Ana Pérez', '3511112222', 'Bell Ville', 1);
INSERT INTO usuarios (google_id, email, nombre, telefono, ciudad, nombre_confirmado) VALUES ('u2', 'luis@example.com', 'Luis Gómez', '3513334444', 'Villa María', 0);
INSERT INTO roles_usuario VALUES ('u1', 'conductor');
INSERT INTO roles_usuario VALUES ('u1', 'pasajero');
INSERT INTO roles_usuario VALUES ('u2', 'pasajero');
INSERT INTO viajes VALUES ('v1', 'u1');
INSERT INTO solicitudes_reserva VALUES ('r1', 'u1');
INSERT INTO solicitudes_reserva VALUES ('r2', 'u1');
INSERT INTO tickets_soporte (id, email, usuario_id) VALUES ('t1', 'ana@example.com', 'u1');
"""


def _conexion(monkeypatch):
    monkeypatch.setenv("JWT_SECRET", "test-only-jwt-secret-not-for-production-0123456789-abcdef")
    monkeypatch.setenv("EMAIL_ENCRYPTION_KEY_K1", "clave-cifrado-paneles-unit-k1")
    monkeypatch.setenv("EMAIL_LOOKUP_KEY_K1", "clave-busqueda-paneles-unit-k1")
    con = sqlite3.connect(":memory:")
    _crear_esquema(con)
    _inyectar_servicio(monkeypatch, con)
    return con


def _crear_esquema(con: sqlite3.Connection) -> None:
    con.row_factory = sqlite3.Row
    con.executescript(ESQUEMA_USUARIOS_PANEL)
    for usuario_id, email in (
        ("u1", "ana@example.com"),
        ("u2", "luis@example.com"),
    ):
        cifrado, indice = preparar_correo(email)
        con.execute(
            "UPDATE usuarios SET email = ?, email_hash = ? WHERE google_id = ?",
            (cifrado, indice, usuario_id),
        )


def _inyectar_servicio(monkeypatch, con: sqlite3.Connection) -> None:
    @contextmanager
    def abrir():
        yield con
    monkeypatch.setattr(servicio, "conexion", abrir)
    monkeypatch.setattr(servicio, "_autorizar_admin", lambda token: {"sub": "admin"})


def test_listar_usuarios_presenta_roles_y_contadores(monkeypatch) -> None:
    con = _conexion(monkeypatch)

    resultado = servicio.listar_usuarios("", 50, 0, "token-admin")

    ana = next(item for item in resultado["items"] if item["id"] == "u1")
    assert resultado["total"] == 2
    assert ana["roles"] == ["conductor", "pasajero"]
    assert ana["viajes_publicados"] == 1
    assert ana["reservas_solicitadas"] == 2
    assert ana["reclamos"] == 1
    assert ana["nombre_confirmado"] is True
    con.close()


def test_busqueda_usuarios_filtra_por_ciudad_y_correo(monkeypatch) -> None:
    con = _conexion(monkeypatch)

    ciudad = servicio.listar_usuarios("bell ville", 50, 0, "token-admin")
    correo = servicio.listar_usuarios("luis@example.com", 50, 0, "token-admin")

    assert [fila["id"] for fila in ciudad["items"]] == ["u1"]
    assert [fila["id"] for fila in correo["items"]] == ["u2"]
    con.close()


def test_paginacion_conserva_total_y_limpia_campos_booleanos(monkeypatch) -> None:
    con = _conexion(monkeypatch)

    resultado = servicio.listar_usuarios("", 1, 1, "token-admin")

    assert resultado["total"] == 2
    assert resultado["limit"] == 1 and resultado["offset"] == 1
    assert resultado["items"][0]["nombre_confirmado"] is False
    con.close()


def test_router_usuarios_conserva_path_y_nombre_de_operacion() -> None:
    rutas = {
        (ruta.path, metodo, ruta.name)
        for ruta in router_usuarios.router.routes
        for metodo in getattr(ruta, "methods", set())
    }
    assert (
        "/mobile/soporte/admin/usuarios", "GET", "admin_usuarios"
    ) in rutas


def test_listar_usuarios_consulta_roles_solo_para_la_pagina_actual(monkeypatch) -> None:
    con = _conexion(monkeypatch)

    resultado = servicio.listar_usuarios("", 1, 1, "token-admin")

    assert resultado["total"] == 2
    assert len(resultado["items"]) == 1
    usuario_pagina = resultado["items"][0]
    assert usuario_pagina["id"] == "u2"
    assert usuario_pagina["roles"] == ["pasajero"]
    con.close()


def test_listar_roles_por_ids_devuelve_vacio_sin_consultar_toda_la_tabla() -> None:
    from modulos.soporte.persistencia.usuarios_panel import listar_roles

    class Conexion:
        def __init__(self):
            self.consultas = []

        def execute(self, sql, parametros=()):
            self.consultas.append((sql, parametros))
            return type("Cursor", (), {"fetchall": lambda self: []})()

    con = Conexion()

    assert listar_roles(con, []) == []
    assert con.consultas == []
    listar_roles(con, ["u1", "u2", "u1"])

    assert len(con.consultas) == 1
    assert "WHERE usuario_id IN (?, ?)" in con.consultas[0][0]
    assert con.consultas[0][1] == ("u1", "u2")
