# Archivo: backend/modulos/viajes/persistencia/solicitudes.py
"""Consultas y escrituras SQL del ciclo de vida de las solicitudes de reserva.

Responsabilidad única: persistir datos; no valida reglas ni conoce HTTP.
"""
from __future__ import annotations

import sqlite3
from typing import Any


def obtener_propietario_viaje(con: sqlite3.Connection, viaje_id: str) -> Any:
    return con.execute(
        "SELECT conductor_id FROM viajes WHERE id = ?", (viaje_id,)
    ).fetchone()


def listar_por_viaje(con: sqlite3.Connection, viaje_id: str) -> list[Any]:
    return con.execute(
        """SELECT s.*, u.nombre AS pasajero_nombre, u.foto AS pasajero_foto
           FROM solicitudes_reserva s JOIN usuarios u ON u.google_id = s.pasajero_id
           WHERE s.viaje_id = ? ORDER BY s.creado DESC, s.id DESC""",
        (viaje_id,),
    ).fetchall()


def listar_por_conductor(con: sqlite3.Connection, conductor_id: str) -> list[Any]:
    """Lista en una sola consulta las solicitudes de todos los viajes del conductor."""
    return con.execute(
        """SELECT s.*, u.nombre AS pasajero_nombre, u.foto AS pasajero_foto
           FROM solicitudes_reserva s
           JOIN viajes v ON v.id = s.viaje_id
           JOIN usuarios u ON u.google_id = s.pasajero_id
           WHERE v.conductor_id = ?
           ORDER BY s.creado DESC, s.id DESC""",
        (conductor_id,),
    ).fetchall()


def obtener_contexto_solicitud(con: sqlite3.Connection, solicitud_id: str) -> Any:
    """Obtiene solo las relaciones necesarias para autorizar el contexto de una solicitud."""
    return con.execute(
        """SELECT s.viaje_id, s.pasajero_id, v.conductor_id
           FROM solicitudes_reserva s
           JOIN viajes v ON v.id = s.viaje_id
           WHERE s.id = ?""",
        (solicitud_id,),
    ).fetchone()


def listar_por_pasajero(con: sqlite3.Connection, pasajero_id: str) -> list[Any]:
    """Lista las reservas del pasajero junto con los datos mínimos del viaje."""
    return con.execute(
        """SELECT s.*, v.es_demo, v.fecha_salida, v.origen, v.origen_tipo,
                  v.origen_evento_id, v.destino, v.destino_tipo, v.destino_evento_id,
                  v.estado AS estado_viaje, v.precio_por_asiento,
                  v.conductor_id, u.nombre AS conductor_nombre, u.foto AS conductor_foto,
                  CASE WHEN s.estado = 'aceptada' THEN u.telefono ELSE NULL END AS conductor_telefono
           FROM solicitudes_reserva s JOIN viajes v ON v.id = s.viaje_id
           JOIN usuarios u ON u.google_id = v.conductor_id
           WHERE s.pasajero_id = ? ORDER BY s.creado DESC, s.id DESC LIMIT 200""",
        (pasajero_id,),
    ).fetchall()


def buscar_para_decision(con: sqlite3.Connection, solicitud_id: str) -> Any:
    return con.execute(
        """SELECT s.*, v.conductor_id, v.estado AS estado_viaje,
                  v.asientos_disponibles, v.fecha_salida, v.origen, v.destino
           FROM solicitudes_reserva s JOIN viajes v ON v.id = s.viaje_id
           WHERE s.id = ?""",
        (solicitud_id,),
    ).fetchone()


def listar_viajes_por_solicitudes(
    con: sqlite3.Connection, solicitud_ids: list[str],
) -> list[Any]:
    """Obtiene los viajes de un lote de solicitudes con una sola consulta."""
    ids = tuple(dict.fromkeys(
        str(solicitud_id).strip()
        for solicitud_id in solicitud_ids
        if str(solicitud_id).strip()
    ))
    if not ids:
        return []

    # DecisionMasivaBody limita el lote a 100 IDs; los placeholders se
    # generan localmente y todos los valores siguen viajando parametrizados.
    placeholders = ", ".join("?" for _ in ids)
    return con.execute(
        f"""SELECT DISTINCT viaje_id
            FROM solicitudes_reserva
            WHERE id IN ({placeholders})
            ORDER BY viaje_id""",
        ids,
    ).fetchall()


def descontar_asientos(
    con: sqlite3.Connection, viaje_id: str, cantidad: int, estado: str
) -> bool:
    # RN-022: El descuento condicional evita sobreventa ante reservas concurrentes.
    cursor = con.execute(
        """UPDATE viajes SET asientos_disponibles = asientos_disponibles - ?, estado = ?
           WHERE id = ? AND asientos_disponibles >= ?""",
        (cantidad, estado, viaje_id, cantidad),
    )
    return cursor.rowcount == 1


def actualizar_estado(
    con: sqlite3.Connection, solicitud_id: str, estado: str, actualizado: str
) -> bool:
    """Aplica la transición solo si la solicitud continúa pendiente."""
    # RN-021: La transición solo se aplica si la solicitud continúa pendiente.
    cursor = con.execute(
        """UPDATE solicitudes_reserva SET estado = ?, actualizado = ?
           WHERE id = ? AND estado = 'pendiente'""",
        (estado, actualizado, solicitud_id),
    )
    actualizado_correctamente = cursor.rowcount == 1
    if actualizado_correctamente and estado == "rechazada":
        liberar_identidades_activas(con, solicitud_id)
    return actualizado_correctamente


def registrar_identidades_activas(
    con: sqlite3.Connection, solicitud_id: str, identidades_hash: list[str],
) -> None:
    """Vincula huellas HMAC a una solicitud activa en una sola operación por lote."""
    identidades = sorted(set(identidades_hash))
    if not identidades:
        return
    con.executemany(
        """INSERT INTO solicitudes_identidades_activas
           (solicitud_id, identidad_hash) VALUES (?, ?)""",
        [(solicitud_id, identidad_hash) for identidad_hash in identidades],
    )


def listar_identidades_activas(
    con: sqlite3.Connection, solicitud_id: str,
) -> list[str]:
    """Lista las huellas HMAC actuales para coordinar su reemplazo bajo locks."""
    filas = con.execute(
        """SELECT identidad_hash FROM solicitudes_identidades_activas
           WHERE solicitud_id = ? ORDER BY identidad_hash""",
        (solicitud_id,),
    ).fetchall()
    return [str(fila["identidad_hash"]) for fila in filas]


def liberar_identidades_activas(con: sqlite3.Connection, solicitud_id: str) -> int:
    """Elimina las huellas al cerrar una solicitud."""
    cursor = con.execute(
        "DELETE FROM solicitudes_identidades_activas WHERE solicitud_id = ?",
        (solicitud_id,),
    )
    return max(0, cursor.rowcount)


def limpiar_identidades_activas_viaje(
    con: sqlite3.Connection, viaje_id: str,
) -> int:
    """Retira todas las huellas de reservas de un viaje que dejó de admitir pasajeros."""
    cursor = con.execute(
        """DELETE FROM solicitudes_identidades_activas
           WHERE solicitud_id IN (
               SELECT id FROM solicitudes_reserva WHERE viaje_id = ?
           )""",
        (viaje_id,),
    )
    return max(0, cursor.rowcount)


def limpiar_identidades_activas_de_cuenta(
    con: sqlite3.Connection, usuario_id: str,
) -> int:
    """Retira huellas de reservas vinculadas a la cuenta que se elimina."""
    cursor = con.execute(
        """DELETE FROM solicitudes_identidades_activas
           WHERE solicitud_id IN (
               SELECT s.id
               FROM solicitudes_reserva s
               LEFT JOIN viajes v ON v.id = s.viaje_id
               WHERE s.pasajero_id = ? OR v.conductor_id = ?
           )""",
        (usuario_id, usuario_id),
    )
    return max(0, cursor.rowcount)


def obtener_para_edicion(con: sqlite3.Connection, solicitud_id: str) -> Any:
    return con.execute(
        """SELECT s.*, v.conductor_id, v.estado AS estado_viaje, v.fecha_salida,
                  v.asientos_disponibles, v.layout_asientos, v.metodos_pago,
                  v.acepta_mascotas, v.acepta_bebes,
                  v.origen_latitud, v.origen_longitud,
                  v.destino_latitud, v.destino_longitud
           FROM solicitudes_reserva s JOIN viajes v ON v.id = s.viaje_id
           WHERE s.id = ?""",
        (solicitud_id,),
    ).fetchone()


def obtener_por_id(con: sqlite3.Connection, solicitud_id: str) -> Any:
    return con.execute(
        "SELECT * FROM solicitudes_reserva WHERE id = ?", (solicitud_id,)
    ).fetchone()


def guardar_edicion(
    con: sqlite3.Connection, solicitud_id: str, pasajero_id: str,
    cantidad: int, asientos_ids: str, metodo_pago: str, actualizado: str,
    *, pasajeros_json: str | None = None,
    viaja_con_mascota: int | None = None, cantidad_mascotas: int | None = None,
    detalle_mascotas: str | None = None, viaja_con_bebe: int | None = None,
    cantidad_bebes: int | None = None, detalle_bebes: str | None = None,
    confirmo_condiciones_bebe: int | None = None,
) -> bool:
    """Actualiza todo el formulario solo mientras la reserva siga pendiente."""
    cursor = con.execute(
        """UPDATE solicitudes_reserva
           SET cantidad_asientos = ?, asientos_ids = ?, metodo_pago = ?,
               pasajeros_json = COALESCE(?, pasajeros_json),
               viaja_con_mascota = COALESCE(?, viaja_con_mascota),
               cantidad_mascotas = COALESCE(?, cantidad_mascotas),
               detalle_mascotas = COALESCE(?, detalle_mascotas),
               viaja_con_bebe = COALESCE(?, viaja_con_bebe),
               cantidad_bebes = COALESCE(?, cantidad_bebes),
               detalle_bebes = COALESCE(?, detalle_bebes),
               confirmo_condiciones_bebe = COALESCE(?, confirmo_condiciones_bebe),
               actualizado = ?
           WHERE id = ? AND pasajero_id = ? AND estado = 'pendiente'""",
        (
            cantidad, asientos_ids, metodo_pago, pasajeros_json,
            viaja_con_mascota, cantidad_mascotas, detalle_mascotas,
            viaja_con_bebe, cantidad_bebes, detalle_bebes,
            confirmo_condiciones_bebe, actualizado, solicitud_id, pasajero_id,
        ),
    )
    return cursor.rowcount == 1


def registrar_asientos_activos(
    con: sqlite3.Connection, viaje_id: str, solicitud_id: str,
    asientos_ids: list[str],
) -> None:
    """Registra las plazas activas en lote; la PK evita compartir asientos."""
    if not asientos_ids:
        return
    con.executemany(
        """INSERT INTO solicitudes_asientos_activos
           (viaje_id, solicitud_id, asiento_id) VALUES (?, ?, ?)""",
        [
            (viaje_id, solicitud_id, asiento_id)
            for asiento_id in asientos_ids
        ],
    )


def reemplazar_asientos_activos(
    con: sqlite3.Connection, viaje_id: str, solicitud_id: str,
    asientos_ids: list[str],
) -> None:
    """Reemplaza la selección completa dentro de la transacción de edición."""
    liberar_asientos_activos(con, solicitud_id)
    registrar_asientos_activos(con, viaje_id, solicitud_id, asientos_ids)


def limpiar_asientos_activos_de_cuenta(
    con: sqlite3.Connection, usuario_id: str,
) -> int:
    """Libera plazas de todas las solicitudes que se anonimizan o purgan al dar de baja una cuenta."""
    cursor = con.execute(
        """DELETE FROM solicitudes_asientos_activos
           WHERE solicitud_id IN (
               SELECT s.id
               FROM solicitudes_reserva s
               LEFT JOIN viajes v ON v.id = s.viaje_id
               WHERE s.pasajero_id = ? OR v.conductor_id = ?
           )""",
        (usuario_id, usuario_id),
    )
    return max(0, cursor.rowcount)


def limpiar_asientos_activos_viaje(con: sqlite3.Connection, viaje_id: str) -> int:
    """Vacía las asignaciones de un viaje para reconstruirlas de forma atómica."""
    cursor = con.execute(
        "DELETE FROM solicitudes_asientos_activos WHERE viaje_id = ?",
        (viaje_id,),
    )
    return max(0, cursor.rowcount)


def liberar_asientos_activos(con: sqlite3.Connection, solicitud_id: str) -> int:
    """Libera las asignaciones de una solicitud rechazada o cancelada."""
    cursor = con.execute(
        "DELETE FROM solicitudes_asientos_activos WHERE solicitud_id = ?",
        (solicitud_id,),
    )
    return max(0, cursor.rowcount)


def obtener_para_punto_encuentro(con: sqlite3.Connection, solicitud_id: str) -> Any:
    return con.execute(
        """SELECT s.*, v.conductor_id FROM solicitudes_reserva s
           JOIN viajes v ON v.id = s.viaje_id WHERE s.id = ?""",
        (solicitud_id,),
    ).fetchone()


def guardar_punto_encuentro(
    con: sqlite3.Connection, solicitud_id: str, punto: str, actualizado: str,
    latitud: float | None = None, longitud: float | None = None,
) -> bool:
    """Actualiza el punto y reinicia los avisos si cambió su ubicación."""
    cursor = con.execute(
        """UPDATE solicitudes_reserva
           SET punto_encuentro = ?,
               punto_encuentro_actualizado = ?,
               punto_encuentro_latitud = ?,
               punto_encuentro_longitud = ?,
               conductor_cerca_notificada_en = CASE
                   WHEN COALESCE(punto_encuentro, '') <> COALESCE(?, '')
                     OR COALESCE(punto_encuentro_latitud, -999) <> COALESCE(?, -999)
                     OR COALESCE(punto_encuentro_longitud, -999) <> COALESCE(?, -999)
                   THEN NULL ELSE conductor_cerca_notificada_en END,
               conductor_afuera_notificada_en = CASE
                   WHEN COALESCE(punto_encuentro, '') <> COALESCE(?, '')
                     OR COALESCE(punto_encuentro_latitud, -999) <> COALESCE(?, -999)
                     OR COALESCE(punto_encuentro_longitud, -999) <> COALESCE(?, -999)
                   THEN NULL ELSE conductor_afuera_notificada_en END
           WHERE id = ? AND estado = 'aceptada'""",
        (
            punto, actualizado, latitud, longitud,
            punto, latitud, longitud, punto, latitud, longitud, solicitud_id,
        ),
    )
    return cursor.rowcount == 1


def obtener_para_cancelacion(con: sqlite3.Connection, solicitud_id: str) -> Any:
    return con.execute(
        """SELECT s.*, v.conductor_id, v.estado AS estado_viaje,
                  v.asientos_disponibles, v.asientos_totales
           FROM solicitudes_reserva s JOIN viajes v ON v.id = s.viaje_id
           WHERE s.id = ?""",
        (solicitud_id,),
    ).fetchone()


def marcar_cancelada(
    con: sqlite3.Connection, solicitud_id: str, actualizado: str
) -> bool:
    """Cancela solo si la solicitud todavía admite cancelación."""
    cursor = con.execute(
        """UPDATE solicitudes_reserva SET estado = 'cancelada', actualizado = ?
           WHERE id = ? AND estado IN ('pendiente', 'aceptada')""",
        (actualizado, solicitud_id),
    )
    cancelada = cursor.rowcount == 1
    if cancelada:
        liberar_identidades_activas(con, solicitud_id)
    return cancelada


def actualizar_disponibilidad(
    con: sqlite3.Connection, viaje_id: str, disponibles: int, estado: str
) -> None:
    con.execute(
        "UPDATE viajes SET asientos_disponibles = ?, estado = ? WHERE id = ?",
        (disponibles, estado, viaje_id),
    )


def eliminar_cerradas_de_pasajero(con: sqlite3.Connection, pasajero_id: str) -> int:
    """Elimina solicitudes cerradas; Viajes conserva la propiedad de su tabla."""
    cursor = con.execute(
        """DELETE FROM solicitudes_reserva
           WHERE pasajero_id = ? AND estado IN ('cancelada', 'rechazada')""",
        (pasajero_id,),
    )
    return max(0, cursor.rowcount)
