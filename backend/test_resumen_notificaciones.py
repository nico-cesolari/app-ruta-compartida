# Archivo: backend/test_resumen_notificaciones.py
"""Pruebas del endpoint liviano de resumen de notificaciones."""
from __future__ import annotations

import sqlite3

from modulos.notificaciones.casos_uso.bandeja import GestorBandejaNotificaciones


def test_resumen_cuenta_grupos_de_chat_y_avisos_individuales() -> None:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript("""
        CREATE TABLE usuarios (
            google_id TEXT PRIMARY KEY,
            nombre TEXT
        );
        CREATE TABLE mensajes (
            id TEXT PRIMARY KEY,
            conversacion_id TEXT,
            autor_id TEXT,
            contenido TEXT
        );
        CREATE TABLE mensajes_amigos (
            id TEXT PRIMARY KEY,
            conversacion_id TEXT,
            autor_id TEXT,
            contenido TEXT
        );
        CREATE TABLE notificaciones (
            id TEXT PRIMARY KEY,
            usuario_id TEXT NOT NULL,
            tipo TEXT,
            titulo TEXT,
            cuerpo TEXT,
            referencia_tipo TEXT,
            referencia_id TEXT,
            creado TEXT,
            leida INTEGER NOT NULL DEFAULT 0
        );

        INSERT INTO usuarios VALUES ('otro', 'Otro usuario');
        INSERT INTO mensajes VALUES
            ('m1', 'chat-1', 'otro', 'Primer mensaje'),
            ('m2', 'chat-1', 'otro', 'Segundo mensaje');
        INSERT INTO notificaciones VALUES
            ('n1', 'usuario-1', 'mensaje', 'Mensaje', 'Texto',
             'mensaje', 'm1', '2026-12-01T10:00:00Z', 0),
            ('n2', 'usuario-1', 'mensaje', 'Mensaje', 'Texto',
             'mensaje', 'm2', '2026-12-01T10:01:00Z', 1),
            ('n3', 'usuario-1', 'reserva_aceptada', 'Reserva', 'Texto',
             'solicitud', 'sol-1', '2026-12-01T10:02:00Z', 0);
    """)

    gestor = GestorBandejaNotificaciones(abrir_conexion=lambda: con)

    assert gestor.obtener_resumen_notificaciones({"google_id": "usuario-1"}) == {
        "no_leidas": 2,
    }
    con.close()


def test_ruta_resumen_notificaciones_queda_montada() -> None:
    from main import app

    assert "get" in app.openapi()["paths"]["/notificaciones/resumen"]
