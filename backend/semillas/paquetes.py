# Archivo: backend/semillas/paquetes.py
"""Creación de envíos y datos de pago ficticios para el escenario demo."""
from __future__ import annotations

import sqlite3

from .configuracion import AHORA
from .datos import DatosDemo

def sembrar_paquete_demo(con: sqlite3.Connection, datos: DatosDemo) -> None:
    """Crea el paquete pendiente utilizado para probar el flujo de pago."""
    pasajero = datos.pasajero
    viaje_ida = datos.viaje_ida
    # Envío de paquete demo para ejercitar estados de pago y seguimiento.
    con.execute(
        """INSERT INTO paquetes
           (id, usuario_id, viaje_id, viaje_resumen, descripcion, tamano, peso_kg,
            destinatario, telefono_dest, estado, creado, sena_seguridad,
            estado_pago_sena, metodo_pago_sena)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendiente_pago', ?, 1000, 'pendiente', 'mercadopago')
           ON CONFLICT(id) DO UPDATE SET
             viaje_id = excluded.viaje_id, viaje_resumen = excluded.viaje_resumen,
             descripcion = excluded.descripcion, tamano = excluded.tamano,
             peso_kg = excluded.peso_kg, destinatario = excluded.destinatario,
             telefono_dest = excluded.telefono_dest, estado = 'pendiente_pago',
             sena_seguridad = excluded.sena_seguridad,
             estado_pago_sena = 'pendiente', metodo_pago_sena = 'mercadopago'""",
        (
            "demo-paquete-pendiente", pasajero["google_id"], viaje_ida,
            "Villa María → Córdoba", "Sobre de documentos de demostración",
            "chico", 0.4, "Mateo Ríos", "3515550101", int(AHORA.timestamp()),
        ),
    )
