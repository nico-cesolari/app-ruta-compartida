# Archivo: backend/semillas/reservas.py
"""Persistencia y creación del escenario de reservas de demostración."""
from __future__ import annotations

import json
import sqlite3
from datetime import timedelta

from .configuracion import AHORA
from .datos import DatosDemo
from .fechas import iso
from modulos.viajes.estado_asientos import estado_asientos, sincronizar_disponibilidad_viaje
from modulos.viajes.persistencia import solicitudes as repositorio_solicitudes


def _sincronizar_asientos_demo(con: sqlite3.Connection, viaje_id: str) -> None:
    """Reconcilia el plano y materializa las asignaciones demo en la tabla normalizada."""
    viaje = con.execute(
        "SELECT layout_asientos, asientos_totales FROM viajes WHERE id = ?",
        (viaje_id,),
    ).fetchone()
    if not viaje:
        return
    estado_asientos(
        con, viaje_id, viaje["layout_asientos"], viaje["asientos_totales"],
        persistir_reparaciones=True,
    )
    repositorio_solicitudes.limpiar_asientos_activos_viaje(con, viaje_id)
    filas = con.execute(
        """SELECT id, asientos_ids FROM solicitudes_reserva
           WHERE viaje_id = ? AND estado IN ('pendiente', 'aceptada')
           ORDER BY CASE WHEN estado = 'aceptada' THEN 0 ELSE 1 END, creado, id""",
        (viaje_id,),
    ).fetchall()
    for fila in filas:
        try:
            ids = json.loads(fila["asientos_ids"] or "[]")
        except (TypeError, ValueError):
            ids = []
        if not isinstance(ids, list):
            ids = []
        repositorio_solicitudes.registrar_asientos_activos(
            con, viaje_id, fila["id"], [
                item for item in ids if isinstance(item, str) and item.strip()
            ],
        )


def guardar_reserva_demo(
    con: sqlite3.Connection,
    solicitud_id: str,
    viaje_id: str,
    pasajero_id: str,
    conductor_id: str,
    cantidad: int,
    estado: str,
) -> str:
    creada = iso(AHORA - timedelta(minutes=18))
    actualizado = iso(AHORA)
    # El seed puede reciclar IDs estables que hayan quedado asociados a otro
    # viaje en una ejecución anterior; libera la FK compuesta antes del upsert.
    repositorio_solicitudes.liberar_asientos_activos(con, solicitud_id)

    # La base permite historiales cancelados/rechazados, pero impone un índice
    # único parcial para una solicitud activa por (viaje_id, pasajero_id).
    # Primero buscamos una activa: escoger una cancelada y reactivarla chocaría
    # contra el índice si ya existe otra pendiente/aceptada para el mismo trayecto.
    existente_activa = con.execute(
        """SELECT id FROM solicitudes_reserva
           WHERE viaje_id = ? AND pasajero_id = ?
             AND estado IN ('pendiente', 'aceptada')
           ORDER BY CASE WHEN id = ? THEN 0 ELSE 1 END
           LIMIT 1""",
        (viaje_id, pasajero_id, solicitud_id),
    ).fetchone()

    if existente_activa:
        reserva_id = existente_activa["id"]
        con.execute(
            """UPDATE solicitudes_reserva
               SET cantidad_asientos = ?, estado = ?, actualizado = ?
               WHERE id = ?""",
            (cantidad, estado, actualizado, reserva_id),
        )
    else:
        reserva_id = solicitud_id
        # Si no hay activa para este trayecto, podemos crearla o reciclar el ID
        # estable de demo si ya existía cancelada/rechazada.
        con.execute(
            """INSERT INTO solicitudes_reserva
               (id, viaje_id, pasajero_id, cantidad_asientos, estado, creado, actualizado)
               VALUES (?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(id) DO UPDATE SET
                 viaje_id = excluded.viaje_id, pasajero_id = excluded.pasajero_id,
                 cantidad_asientos = excluded.cantidad_asientos,
                 estado = excluded.estado, actualizado = excluded.actualizado""",
            (solicitud_id, viaje_id, pasajero_id, cantidad, estado, creada, actualizado),
        )
    if estado not in ("pendiente", "aceptada"):
        repositorio_solicitudes.liberar_asientos_activos(con, reserva_id)
        sincronizar_disponibilidad_viaje(con, viaje_id)
        return reserva_id
    _sincronizar_asientos_demo(con, viaje_id)
    # El listado filtra por el contador persistido en viajes. Recalcularlo
    # después de cada reserva evita que el seed anuncie plazas ya bloqueadas.
    sincronizar_disponibilidad_viaje(con, viaje_id)
    conversacion_id = "demo-chat-" + solicitud_id
    con.execute(
        """INSERT INTO conversaciones (id, viaje_id, pasajero_id, conductor_id, creada)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(viaje_id, pasajero_id) DO NOTHING""",
        (conversacion_id, viaje_id, pasajero_id, conductor_id, creada),
    )
    fila = con.execute(
        "SELECT id FROM conversaciones WHERE viaje_id = ? AND pasajero_id = ?",
        (viaje_id, pasajero_id),
    ).fetchone()
    if fila:
        con.execute(
            """INSERT OR IGNORE INTO mensajes
               (id, conversacion_id, autor_id, contenido, creado, leido)
               VALUES (?, ?, ?, ?, ?, 0)""",
            (
                "demo-msg-" + solicitud_id, fila["id"], conductor_id,
                "¡Hola! Este es un chat de demostración para coordinar el punto de encuentro.",
                iso(AHORA - timedelta(minutes=5)),
            ),
        )
    return reserva_id

def sembrar_reservas(con: sqlite3.Connection, datos: DatosDemo) -> None:
    """Deja una reserva aceptada y otra pendiente sin agotar el viaje reutilizable."""
    pasajero = datos.pasajero
    pasajero_dos = datos.pasajero_dos
    conductor = datos.conductor
    conductora = datos.conductora
    viaje_ida = datos.viaje_ida
    viaje_bell_ville = datos.viaje_bell_ville
    # Este viaje es parte de la demo reutilizable. Al repetir el seed, limpiamos
    # reservas activas creadas desde las cuentas demo (excepto el ejemplo estable)
    # para que las pruebas anteriores no terminen agotando las plazas del recorrido.
    # Las reservas de cuentas no demo se preservan.
    reservas_demo_a_cerrar = con.execute(
        """SELECT id FROM solicitudes_reserva
           WHERE viaje_id = ? AND id != ?
             AND pasajero_id LIKE 'local-demo-%'
             AND estado IN ('pendiente', 'aceptada')""",
        (viaje_bell_ville, "demo-reserva-pendiente"),
    ).fetchall()
    for reserva in reservas_demo_a_cerrar:
        repositorio_solicitudes.liberar_asientos_activos(con, reserva["id"])
    con.execute(
        """UPDATE solicitudes_reserva
           SET estado = 'cancelada', actualizado = ?
           WHERE viaje_id = ? AND id != ?
             AND pasajero_id LIKE 'local-demo-%'
             AND estado IN ('pendiente', 'aceptada')""",
        (iso(AHORA), viaje_bell_ville, "demo-reserva-pendiente"),
    )

    guardar_reserva_demo(
        con, "demo-reserva-aceptada", viaje_ida, pasajero["google_id"],
        conductor["google_id"], 1, "aceptada",
    )
    guardar_reserva_demo(
        con, "demo-reserva-pendiente", viaje_bell_ville, pasajero_dos["google_id"],
        conductora["google_id"], 2, "pendiente",
    )
