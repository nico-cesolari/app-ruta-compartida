# Archivo: backend/test_amistades_modulares.py
"""Pruebas del repositorio modular de amistades e invitaciones."""
from __future__ import annotations

import sqlite3

from modulos.social.persistencia import amistades as repositorio
from modulos.social.composicion import crear_router


ESQUEMA_AMISTADES = """
CREATE TABLE usuarios (google_id TEXT, nombre TEXT, foto TEXT);
CREATE TABLE amistades (
    id TEXT, usuario_1_id TEXT, usuario_2_id TEXT,
    solicitante_id TEXT, estado TEXT, creado TEXT
);
CREATE TABLE conversaciones_amigos (
    id TEXT, usuario_1_id TEXT, usuario_2_id TEXT, creada TEXT
);
CREATE TABLE mensajes_amigos (
    id TEXT, conversacion_id TEXT, autor_id TEXT, leido INTEGER,
    contenido TEXT, creado TEXT
);
CREATE TABLE invitaciones_amigos (
    id TEXT, codigo TEXT, creador_id TEXT, creado TEXT, expira TEXT,
    usado_por TEXT, usado TEXT, rechazado_por TEXT, rechazado TEXT
);
INSERT INTO usuarios VALUES ('u1', 'Ana', NULL);
INSERT INTO usuarios VALUES ('u2', 'Luis', NULL);
INSERT INTO usuarios VALUES ('u3', 'Mora', NULL);
INSERT INTO amistades VALUES ('a1', 'u1', 'u2', 'u1', 'aceptada', '2026-10-01');
INSERT INTO amistades VALUES ('a2', 'u1', 'u3', 'u3', 'pendiente', '2026-11-01');
INSERT INTO invitaciones_amigos VALUES (
    'i1', 'codigo-1', 'u2', '2026-11-01', '2026-12-01',
    NULL, NULL, NULL, NULL
);
"""


def _conexion() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(ESQUEMA_AMISTADES)
    return con

def test_listar_amigos_y_solicitudes_pendientes() -> None:
    con = _conexion()
    amigos = repositorio.listar_amigos(con, "u1")
    solicitudes = repositorio.listar_solicitudes(con, "u1")
    assert [fila["google_id"] for fila in amigos] == ["u2"]
    assert [(fila["usuario_id"], fila["direccion"]) for fila in solicitudes] == [
        ("u3", "recibida")
    ]
    con.close()


def test_aceptar_y_rechazar_solicitudes() -> None:
    con = _conexion()
    pendiente = repositorio.obtener_solicitud_pendiente(con, "a2", "u1")
    assert pendiente["solicitante_id"] == "u3"
    repositorio.aceptar_solicitud(con, "a2")
    assert con.execute("SELECT estado FROM amistades WHERE id = 'a2'").fetchone()[0] == "aceptada"
    repositorio.eliminar_solicitud(con, "a2")
    assert repositorio.obtener_solicitud_pendiente(con, "a2", "u1") is None
    con.close()


def test_crear_rechazar_y_aceptar_invitacion() -> None:
    con = _conexion()
    invitacion = repositorio.obtener_invitacion(con, "codigo-1")
    assert invitacion["creador_nombre"] == "Luis"
    repositorio.rechazar_invitacion(con, "i1", "u1", "2026-11-02")
    assert repositorio.obtener_invitacion(con, "codigo-1")["rechazado_por"] == "u1"
    con.execute("UPDATE invitaciones_amigos SET rechazado_por = NULL, rechazado = NULL WHERE id = 'i1'")
    repositorio.aceptar_invitacion(con, "amistad-1", invitacion, "u1", "2026-11-03")
    estado = repositorio.obtener_invitacion(con, "codigo-1")
    amistad = con.execute(
        "SELECT estado FROM amistades WHERE id = 'amistad-1'"
    ).fetchone()
    assert estado["usado_por"] == "u1"
    assert amistad["estado"] == "aceptada"
    con.close()



def test_composicion_social_conserva_rutas_y_nombres_de_operacion() -> None:
    rutas = crear_router(lambda: {"google_id": "u1"})
    nombres = {ruta.name for ruta in rutas.routes}
    assert {
        "listar_amigos", "listar_solicitudes_amigos",
        "aceptar_solicitud_amistad", "rechazar_solicitud_amistad",
        "ver_invitacion_amigo", "rechazar_invitacion_amigo",
        "crear_invitacion_amigo", "aceptar_invitacion_amigo",
        "obtener_perfil_publico", "bloquear_usuario",
    }.issubset(nombres)
