# Archivo: backend/semillas/seguimiento.py
"""Datos GPS ficticios iniciales para mostrar el mapa en desarrollo."""
from __future__ import annotations

import sqlite3
from datetime import timedelta

from .configuracion import AHORA
from .datos import DatosDemo
from .fechas import iso

def sembrar_seguimiento_demo(con: sqlite3.Connection, datos: DatosDemo) -> None:
    """Guarda un punto de seguimiento ilustrativo, reemplazable por GPS real."""
    viaje_ida = datos.viaje_ida
    # Punto ficticio inicial para que el mapa muestre un estado visual al probar.
    # Al abrir el mapa desde la app del conductor, el GPS real reemplazará estos datos.
    con.execute(
        """INSERT INTO seguimiento_viajes
           (viaje_id, latitud, longitud, rumbo, velocidad, precision_m, actualizado,
            iniciado, finalizado, eta_segundos, distancia_restante_m, polyline, ruta_actualizada)
           VALUES (?, ?, ?, 80, 11, 35, ?, ?, NULL, 7200, 118000, NULL, NULL)
           ON CONFLICT(viaje_id) DO NOTHING""",
        (
            viaje_ida, -32.39, -63.21,
            iso(AHORA - timedelta(minutes=1)), iso(AHORA - timedelta(minutes=20)),
        ),
    )
