# Archivo: backend/test_social_conversaciones_modular.py
"""Pruebas del agregado de conversaciones directas de Social."""
from __future__ import annotations

import sqlite3

from modulos.social.servicio_conversaciones_amigos import (
    obtener_o_crear_chat_amigos,
    son_amigos,
)


def _conexion() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE conversaciones_amigos (
            id TEXT PRIMARY KEY,
            usuario_1_id TEXT NOT NULL,
            usuario_2_id TEXT NOT NULL,
            creada TEXT NOT NULL,
            UNIQUE(usuario_1_id, usuario_2_id)
        );
        CREATE TABLE amistades (
            usuario_1_id TEXT NOT NULL,
            usuario_2_id TEXT NOT NULL,
            estado TEXT NOT NULL
        );
        INSERT INTO amistades VALUES ('ana', 'bruno', 'aceptada');
        INSERT INTO amistades VALUES ('ana', 'carla', 'pendiente');
        """
    )
    return con


def test_obtener_o_crear_chat_normaliza_el_par_y_reutiliza_la_conversacion() -> None:
    con = _conexion()
    primera = obtener_o_crear_chat_amigos(con, "bruno", "ana")
    segunda = obtener_o_crear_chat_amigos(con, "ana", "bruno")
    filas = con.execute("SELECT id FROM conversaciones_amigos").fetchall()
    assert primera == segunda
    assert len(filas) == 1
    con.close()


def test_son_amigos_solo_devuelve_true_para_amistad_aceptada() -> None:
    con = _conexion()
    assert son_amigos(con, "bruno", "ana") is True
    assert son_amigos(con, "ana", "carla") is False
    con.close()

def test_gestor_conversaciones_amigos_inyecta_bloqueo_repositorio_id_y_reloj() -> None:
    from modulos.social.casos_uso.conversaciones_amigos import GestorConversacionesAmigos

    almacen = {}
    bloqueos = []

    class RepositorioFalso:
        def obtener_conversacion_amigos(self, con, primero, segundo):
            return almacen.get((primero, segundo))

        def insertar_conversacion_amigos(self, con, chat_id, primero, segundo, creada):
            almacen[(primero, segundo)] = {"id": chat_id, "creada": creada}

    gestor = GestorConversacionesAmigos(
        bloquear=lambda con, recurso: bloqueos.append(recurso),
        repositorio_chat=RepositorioFalso(),
        crear_id=lambda: "chat-inyectado",
        reloj=lambda: "2026-11-21T12:00:00+00:00",
    )
    assert gestor.obtener_o_crear(object(), "bruno", "ana") == "chat-inyectado"
    assert gestor.obtener_o_crear(object(), "ana", "bruno") == "chat-inyectado"
    assert bloqueos == ["chat-amigos:ana:bruno", "chat-amigos:ana:bruno"]
    assert len(almacen) == 1
