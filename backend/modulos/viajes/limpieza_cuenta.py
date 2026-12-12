# Archivo: backend/modulos/viajes/limpieza_cuenta.py
"""Limpieza de viajes, reservas y referencias a eventos de una cuenta."""
from __future__ import annotations

import sqlite3
import uuid
from datetime import datetime, timezone

from compartido.fechas import datetime_a_iso_utc
from modulos.notificaciones.api import notificar
from modulos.viajes.persistencia import solicitudes as repositorio_solicitudes

SQL_DEVOLVER_ASIENTOS = """UPDATE viajes
    SET asientos_disponibles = CASE
          WHEN asientos_disponibles + (
              SELECT COALESCE(SUM(s.cantidad_asientos), 0) FROM solicitudes_reserva s
              WHERE s.viaje_id = viajes.id AND s.pasajero_id = ?
                AND s.estado IN ('pendiente', 'aceptada')
          ) > asientos_totales THEN asientos_totales
          ELSE asientos_disponibles + (
              SELECT COALESCE(SUM(s.cantidad_asientos), 0) FROM solicitudes_reserva s
              WHERE s.viaje_id = viajes.id AND s.pasajero_id = ?
                AND s.estado IN ('pendiente', 'aceptada')
          )
        END,
        estado = CASE WHEN estado = 'completo' THEN 'publicado' ELSE estado END
    WHERE conductor_id != ? AND id IN (
        SELECT viaje_id FROM solicitudes_reserva
        WHERE pasajero_id = ? AND estado IN ('pendiente', 'aceptada')
    )"""


def eliminar_datos_de_cuenta(con: sqlite3.Connection, usuario_id: str) -> None:
    _eliminar_idempotencia_de_cuenta(con, usuario_id)
    _eliminar_pasajeros_guardados(con, usuario_id)
    _eliminar_calificaciones(con, usuario_id)
    _eliminar_solicitudes_publicadas(con, usuario_id)
    _devolver_asientos_reservados(con, usuario_id)
    _convertir_eventos_en_lugares(con, usuario_id)
    _notificar_reservas_de_viajes_eliminados(con, usuario_id)
    repositorio_solicitudes.limpiar_identidades_activas_de_cuenta(con, usuario_id)
    _eliminar_reservas_y_viajes(con, usuario_id)
    # Las solicitudes con evidencia financiera se conservan anonimizadas;
    # sus asientos ya no deben seguir reservados tras la baja de la cuenta.
    repositorio_solicitudes.limpiar_asientos_activos_de_cuenta(con, usuario_id)


def _eliminar_idempotencia_de_cuenta(
    con: sqlite3.Connection, usuario_id: str,
) -> None:
    """Elimina claves de reintento cuya propiedad es la cuenta que se purga."""
    con.execute(
        "DELETE FROM solicitudes_idempotencia WHERE usuario_id = ?",
        (usuario_id,),
    )


def _eliminar_pasajeros_guardados(con: sqlite3.Connection, usuario_id: str) -> None:
    con.execute(
        "DELETE FROM pasajeros_guardados WHERE propietario_id = ? OR usuario_id = ?",
        (usuario_id, usuario_id),
    )


def _eliminar_calificaciones(con: sqlite3.Connection, usuario_id: str) -> None:
    con.execute(
        """DELETE FROM calificaciones
           WHERE autor_id = ? OR destinatario_id = ?
              OR viaje_id IN (SELECT id FROM viajes WHERE conductor_id = ?)""",
        (usuario_id,) * 3,
    )


def _eliminar_solicitudes_publicadas(con: sqlite3.Connection, usuario_id: str) -> None:
    """Elimina las solicitudes de viaje creadas por la cuenta que se purga."""
    con.execute(
        "DELETE FROM solicitudes_viaje WHERE pasajero_id = ?",
        (usuario_id,),
    )


def _devolver_asientos_reservados(con: sqlite3.Connection, usuario_id: str) -> None:
    con.execute(SQL_DEVOLVER_ASIENTOS, (usuario_id,) * 4)


def _convertir_eventos_en_lugares(con: sqlite3.Connection, usuario_id: str) -> None:
    con.execute(
        """UPDATE viajes SET origen_tipo = 'lugar', origen_evento_id = NULL
           WHERE origen_evento_id IN (SELECT id FROM eventos WHERE creador_id = ?)""",
        (usuario_id,),
    )
    con.execute(
        """UPDATE viajes SET destino_tipo = 'lugar', destino_evento_id = NULL
           WHERE destino_evento_id IN (SELECT id FROM eventos WHERE creador_id = ?)""",
        (usuario_id,),
    )


def _notificar_reservas_de_viajes_eliminados(
    con: sqlite3.Connection, usuario_id: str,
) -> None:
    """Informa a cada pasajero antes de retirar un viaje de su conductor."""
    reservas = con.execute(
        """SELECT s.id AS solicitud_id, s.pasajero_id, s.cantidad_asientos,
                  v.id AS viaje_id, v.origen, v.destino
           FROM solicitudes_reserva s
           JOIN viajes v ON v.id = s.viaje_id
           WHERE v.conductor_id = ? AND s.pasajero_id != ?
             AND s.estado IN ('pendiente', 'aceptada')
           ORDER BY s.id""",
        (usuario_id, usuario_id),
    ).fetchall()
    for reserva in reservas:
        cantidad = int(reserva["cantidad_asientos"])
        notificar(
            con,
            reserva["pasajero_id"],
            "reserva_cancelada",
            "Tu reserva fue cancelada",
            f"El viaje {reserva['origen']} → {reserva['destino']} fue retirado "
            "porque el conductor eliminó su cuenta. Si registraste un pago, "
            "su comprobante se conserva para conciliación y soporte.",
            "solicitud",
            reserva["solicitud_id"],
            enviar_push=True,
        )


def _eliminar_reservas_y_viajes(con, usuario_id: str) -> None:
    """Purge PII but retain parent rows required by confirmed seat-payment records."""
    ahora = datetime_a_iso_utc(datetime.now(timezone.utc))
    # Las confirmaciones de cobro son evidencia financiera: no se borran.
    # Sus solicitudes permanecen con datos personales minimizados.
    con.execute(
        """UPDATE solicitudes_reserva
           SET estado = 'cancelada',
               punto_encuentro = NULL,
               punto_encuentro_actualizado = NULL,
               pasajeros_json = NULL,
               asientos_ids = NULL,
               actualizado = ?
           WHERE (pasajero_id = ? OR viaje_id IN (
                    SELECT id FROM viajes WHERE conductor_id = ?
                 ))
             AND id IN (SELECT solicitud_id FROM confirmaciones_cobro)""",
        (ahora, usuario_id, usuario_id),
    )
    # Los viajes que tienen cobros confirmados permanecen como comprobantes
    # anónimos para que las FK del ledger y la trazabilidad no se pierdan.
    con.execute(
        """UPDATE viajes SET
               origen = 'Viaje anonimizado',
               destino = 'Viaje anonimizado',
               vehiculo_id = NULL,
               vehiculo_marca_modelo_snapshot = NULL,
               vehiculo_anio_snapshot = NULL,
               vehiculo_patente_snapshot = NULL,
               vehiculo_color_snapshot = NULL,
               vehiculo_foto_snapshot = NULL,
               vehiculo_version_snapshot = NULL,
               origen_tipo = 'lugar',
               destino_tipo = 'lugar',
               origen_evento_id = NULL,
               destino_evento_id = NULL,
               descripcion = '',
               origen_latitud = NULL,
               origen_longitud = NULL,
               destino_latitud = NULL,
               destino_longitud = NULL
           WHERE conductor_id = ?
             AND (
                 id IN (SELECT viaje_id FROM confirmaciones_cobro)
                 OR id IN (
                     SELECT viaje_id FROM paquetes
                     WHERE estado_pago_sena = 'pagada'
                        OR id IN (SELECT paquete_id FROM pagos_sena_confirmados)
                 )
             )""",
        (usuario_id,),
    )
    # Se eliminan datos de geolocalización incluso cuando debe conservarse el viaje.
    con.execute(
        """UPDATE seguimiento_viajes SET
               latitud = NULL, longitud = NULL, rumbo = NULL, velocidad = NULL,
               precision_m = NULL, eta_segundos = NULL, distancia_restante_m = NULL,
               polyline = NULL, ruta_actualizada = NULL,
               finalizado = COALESCE(finalizado, ?)
           WHERE viaje_id IN (SELECT id FROM viajes WHERE conductor_id = ?)""",
        (ahora, usuario_id),
    )
    con.execute(
        """DELETE FROM paradas_viaje
           WHERE viaje_id IN (SELECT id FROM viajes WHERE conductor_id = ?)""",
        (usuario_id,),
    )
    # Las solicitudes sin cobros asociados se purgan; las demás se conservaron arriba.
    con.execute(
        """DELETE FROM solicitudes_reserva
           WHERE (pasajero_id = ? OR viaje_id IN (
                    SELECT id FROM viajes WHERE conductor_id = ?
                 ))
             AND id NOT IN (SELECT solicitud_id FROM confirmaciones_cobro)""",
        (usuario_id, usuario_id),
    )
    con.execute(
        """DELETE FROM seguimiento_viajes
           WHERE viaje_id IN (SELECT id FROM viajes WHERE conductor_id = ?)
             AND viaje_id NOT IN (SELECT viaje_id FROM confirmaciones_cobro)""",
        (usuario_id,),
    )
    con.execute(
        """DELETE FROM viajes WHERE conductor_id = ?
           AND id NOT IN (SELECT viaje_id FROM confirmaciones_cobro)
           AND id NOT IN (
               SELECT viaje_id FROM paquetes
               WHERE estado_pago_sena = 'pagada'
                  OR id IN (SELECT paquete_id FROM pagos_sena_confirmados)
           )""",
        (usuario_id,),
    )
    con.execute("DELETE FROM eventos WHERE creador_id = ?", (usuario_id,))
