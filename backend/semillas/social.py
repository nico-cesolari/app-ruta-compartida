# Archivo: backend/semillas/social.py
"""Datos demo de amistades, invitaciones y conversación directa."""
from __future__ import annotations

import sqlite3
from datetime import timedelta

from .configuracion import AHORA
from .datos import DatosDemo
from .fechas import iso

def sembrar_social_demo(con: sqlite3.Connection, datos: DatosDemo) -> None:
    """Crea la amistad, invitación pendiente y chat directo de ejemplo."""
    pasajero = datos.pasajero
    pasajero_dos = datos.pasajero_dos
    conductor = datos.conductor
    # Amistad, invitación pendiente y chat directo, con IDs estables para reejecutar el seed.
    usuarios_ordenados = sorted((pasajero["google_id"], pasajero_dos["google_id"]))
    con.execute(
        """INSERT INTO amistades
           (id, usuario_1_id, usuario_2_id, solicitante_id, estado, creado)
           VALUES (?, ?, ?, ?, 'aceptada', ?)
           ON CONFLICT(usuario_1_id, usuario_2_id) DO UPDATE SET estado = 'aceptada'""",
        (
            "demo-amistad-pasajeros", usuarios_ordenados[0], usuarios_ordenados[1],
            pasajero["google_id"], iso(AHORA - timedelta(days=2)),
        ),
    )
    con.execute(
        """INSERT INTO conversaciones_amigos (id, usuario_1_id, usuario_2_id, creada)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(usuario_1_id, usuario_2_id) DO NOTHING""",
        (
            "demo-chat-amigos", usuarios_ordenados[0], usuarios_ordenados[1],
            iso(AHORA - timedelta(days=2)),
        ),
    )
    fila_chat_amigos = con.execute(
        "SELECT id FROM conversaciones_amigos WHERE usuario_1_id = ? AND usuario_2_id = ?",
        (usuarios_ordenados[0], usuarios_ordenados[1]),
    ).fetchone()
    if fila_chat_amigos:
        con.execute(
            """INSERT OR IGNORE INTO mensajes_amigos
               (id, conversacion_id, autor_id, contenido, creado, leido)
               VALUES (?, ?, ?, ?, ?, 0)""",
            (
                "demo-mensaje-amigos", fila_chat_amigos["id"], pasajero["google_id"],
                "¡Hola! ¿Coordinamos el próximo viaje?", iso(AHORA - timedelta(minutes=8)),
            ),
        )
    con.execute(
        """INSERT INTO invitaciones_amigos
           (id, codigo, creador_id, usado_por, creado, expira, usado, rechazado_por, rechazado)
           VALUES (?, ?, ?, NULL, ?, ?, NULL, NULL, NULL)
           ON CONFLICT(id) DO UPDATE SET expira = excluded.expira""",
        (
            "demo-invitacion-amigos", "DEMO-RUTA-2026", conductor["google_id"],
            iso(AHORA - timedelta(minutes=2)), iso(AHORA + timedelta(days=7)),
        ),
    )
