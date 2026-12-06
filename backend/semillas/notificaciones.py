# Archivo: backend/semillas/notificaciones.py
"""Notificaciones de ejemplo para comprobar la bandeja en la aplicación."""
from __future__ import annotations

import sqlite3
from datetime import timedelta

from .configuracion import AHORA
from .datos import DatosDemo
from .fechas import iso

def sembrar_notificaciones_demo(con: sqlite3.Connection, datos: DatosDemo) -> None:
    """Genera notificaciones reproducibles relacionadas con el escenario demo."""
    pasajero = datos.pasajero
    conductora = datos.conductora
    viaje_ida = datos.viaje_ida
    # Notificaciones variadas y reproducibles para demostrar la bandeja.
    notificaciones_demo = [
        (
            "demo-notificacion-gps", pasajero["google_id"], "viaje_en_curso",
            "Seguimiento de demostración",
            "Se cargó un punto GPS ficticio para probar la pantalla de mapa.",
            "viaje_seguimiento", viaje_ida, AHORA - timedelta(minutes=3), 0,
        ),
        (
            "demo-notificacion-reserva-pasajero", pasajero["google_id"], "reserva_aceptada",
            "Reserva confirmada",
            "Mateo aceptó tu solicitud de un asiento para viajar a Córdoba.",
            "solicitud", "demo-reserva-aceptada", AHORA - timedelta(minutes=11), 0,
        ),
        (
            "demo-notificacion-mensaje", pasajero["google_id"], "mensaje_nuevo",
            "Nuevo mensaje",
            "Mateo: ¡Hola! Este es un chat de demostración para coordinar el punto de encuentro.",
            "mensaje", "demo-msg-demo-reserva-aceptada", AHORA - timedelta(minutes=5), 0,
        ),
        (
            "demo-notificacion-reserva-conductor", conductora["google_id"], "nueva_solicitud",
            "Nueva solicitud de reserva",
            "Sofía solicitó 2 asientos para viajar a Bell Ville.",
            "solicitud", "demo-reserva-pendiente", AHORA - timedelta(minutes=18), 0,
        ),
        (
            "demo-notificacion-sistema-leida", pasajero["google_id"], "informacion",
            "¡Bienvenido a Ruta Compartida!",
            "Explorá los viajes y mantené tus reservas y conversaciones organizadas desde la aplicación.",
            "informacion", "demo-bienvenida", AHORA - timedelta(days=1), 1,
        ),
    ]
    for notificacion in notificaciones_demo:
        con.execute(
            """INSERT OR IGNORE INTO notificaciones
               (id, usuario_id, tipo, titulo, cuerpo, referencia_tipo, referencia_id, creado, leida)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                notificacion[0], notificacion[1], notificacion[2], notificacion[3],
                notificacion[4], notificacion[5], notificacion[6], iso(notificacion[7]),
                notificacion[8],
            ),
        )
