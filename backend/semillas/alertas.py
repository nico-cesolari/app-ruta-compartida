# Archivo: backend/semillas/alertas.py
"""Escenarios reproducibles de alertas de viaje para las cuentas demo."""
from __future__ import annotations

from datetime import timedelta

from .configuracion import AHORA
from .datos import DatosDemo
from .fechas import iso


def sembrar_alertas_demo(con, datos: DatosDemo) -> None:
    """Crea alertas futuras que los conductores demo pueden encontrar en Villa María."""
    alertas = [
        (
            "demo-alerta-vm-cordoba",
            datos.pasajero["google_id"],
            "Villa María, Córdoba, Argentina",
            "Córdoba, Córdoba, Argentina",
            AHORA + timedelta(days=1, hours=8),
            "08:30",
            2,
            None,
            None,
            None,
            "DEMOALERTA01",
            AHORA - timedelta(minutes=12),
        ),
        (
            "demo-alerta-cordoba-vm",
            datos.pasajero_dos["google_id"],
            "Córdoba, Córdoba, Argentina",
            "Villa María, Córdoba, Argentina",
            AHORA + timedelta(days=2, hours=17),
            "17:00",
            1,
            None,
            None,
            None,
            "DEMOALERTA02",
            AHORA - timedelta(minutes=9),
        ),
        (
            "demo-alerta-vm-leones",
            datos.pasajero_dos["google_id"],
            "Villa María, Córdoba, Argentina",
            "Leones, Córdoba, Argentina",
            AHORA + timedelta(days=3, hours=21),
            None,
            3,
            None,
            None,
            None,
            "DEMOALERTA03",
            AHORA - timedelta(minutes=6),
        ),
        (
            "demo-alerta-bell-ville-vm-evento",
            datos.pasajero["google_id"],
            "Bell Ville, Córdoba, Argentina",
            "Villa María, Córdoba, Argentina",
            AHORA + timedelta(days=2, hours=19),
            "19:30",
            4,
            datos.evento_penas,
            "Festival de Peñas · Demo",
            "Anfiteatro de Villa María, Córdoba, Argentina",
            "DEMOALERTA04",
            AHORA - timedelta(minutes=3),
        ),
    ]

    for (
        alerta_id,
        pasajero_id,
        origen,
        destino,
        salida,
        hora,
        cantidad,
        evento_id,
        evento_nombre,
        evento_ubicacion,
        codigo,
        creado,
    ) in alertas:
        con.execute(
            """INSERT INTO solicitudes_viaje
               (id, pasajero_id, origen, destino, fecha_salida, estado, creado,
                hora_salida, cantidad_pasajeros, evento_id, evento_nombre,
                evento_ubicacion, codigo_compartir)
               VALUES (?, ?, ?, ?, ?, 'activa', ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(id) DO UPDATE SET
                 pasajero_id = excluded.pasajero_id,
                 origen = excluded.origen,
                 destino = excluded.destino,
                 fecha_salida = excluded.fecha_salida,
                 estado = 'activa',
                 creado = excluded.creado,
                 hora_salida = excluded.hora_salida,
                 cantidad_pasajeros = excluded.cantidad_pasajeros,
                 evento_id = excluded.evento_id,
                 evento_nombre = excluded.evento_nombre,
                 evento_ubicacion = excluded.evento_ubicacion,
                 codigo_compartir = excluded.codigo_compartir""",
            (
                alerta_id,
                pasajero_id,
                origen,
                destino,
                iso(salida),
                iso(creado),
                hora,
                cantidad,
                evento_id,
                evento_nombre,
                evento_ubicacion,
                codigo,
            ),
        )
