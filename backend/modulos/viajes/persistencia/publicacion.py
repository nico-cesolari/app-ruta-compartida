# Archivo: backend/modulos/viajes/persistencia/publicacion.py
"""Persistencia de publicación y configuración inicial de viajes."""
from __future__ import annotations

import sqlite3
from typing import Any


def obtener_modelo_vehiculo(con: sqlite3.Connection, conductor_id: str) -> str | None:
    """Devuelve el modelo del vehículo principal activo, con fallback legado."""
    fila = con.execute(
        """SELECT marca_modelo FROM vehiculos_conductor
           WHERE usuario_id = ? AND estado = 'activo'
           ORDER BY es_principal DESC, actualizado DESC, creado ASC
           LIMIT 1""",
        (conductor_id,),
    ).fetchone()
    if fila:
        return fila["marca_modelo"]
    # Compatibilidad con bases de pruebas o instalaciones todavía no migradas.
    fila = con.execute(
        "SELECT marca_modelo FROM perfiles_conductor WHERE usuario_id = ?",
        (conductor_id,),
    ).fetchone()
    return fila["marca_modelo"] if fila else None


def insertar_viaje(con: sqlite3.Connection, datos: dict[str, Any]) -> None:
    # Llamadas de compatibilidad anteriores al snapshot monetario se interpretan
    # como ARS; el caso de uso nuevo siempre informa su moneda explícitamente.
    valores = dict(datos)
    valores.setdefault("moneda_precio_codigo", "ARS")
    valores.setdefault("reserva_automatica", 0)
    valores.setdefault("polyline_ruta", None)
    valores.setdefault("acepta_equipaje", 0)
    for campo in (
        "vehiculo_id", "vehiculo_marca_modelo_snapshot", "vehiculo_anio_snapshot",
        "vehiculo_patente_snapshot", "vehiculo_color_snapshot", "vehiculo_foto_snapshot",
        "vehiculo_version_snapshot",
    ):
        valores.setdefault(campo, None)
    con.execute(
        """INSERT INTO viajes
           (id, conductor_id, fecha_salida, fecha_salida_local, origen_tipo, origen,
            origen_evento_id, destino_tipo, destino, destino_evento_id, asientos_totales,
            asientos_disponibles, precio_por_asiento, precio_por_asiento_centavos,
            moneda_precio_codigo, descripcion, acepta_paquetes, acepta_equipaje, acepta_mascotas,
            condiciones_mascotas, acepta_bebes, condiciones_bebes, tipo_vehiculo,
            metodos_pago, estado, creado, origen_latitud, origen_longitud,
            destino_latitud, destino_longitud, vehiculo_id,
            vehiculo_marca_modelo_snapshot, vehiculo_anio_snapshot,
            vehiculo_patente_snapshot, vehiculo_color_snapshot, vehiculo_foto_snapshot,
            vehiculo_version_snapshot, reserva_automatica, polyline_ruta)
           VALUES (:id, :conductor_id, :fecha_salida, :fecha_salida_local, :origen_tipo,
            :origen, :origen_evento_id, :destino_tipo, :destino, :destino_evento_id,
            :asientos_totales, :asientos_disponibles, :precio_por_asiento,
            :precio_por_asiento_centavos, :moneda_precio_codigo, :descripcion,
            :acepta_paquetes, :acepta_equipaje, :acepta_mascotas, :condiciones_mascotas, :acepta_bebes,
            :condiciones_bebes, :tipo_vehiculo, :metodos_pago, :estado, :creado,
            :origen_latitud, :origen_longitud, :destino_latitud, :destino_longitud,
            :vehiculo_id, :vehiculo_marca_modelo_snapshot, :vehiculo_anio_snapshot,
            :vehiculo_patente_snapshot, :vehiculo_color_snapshot, :vehiculo_foto_snapshot,
            :vehiculo_version_snapshot, :reserva_automatica, :polyline_ruta)""",
        valores,
    )


def guardar_asientos_iniciales(
    con: sqlite3.Connection, viaje_id: str, layout: str,
    no_disponibles: str, disponibles: int, estado: str,
    ocupados_conductor: str = "[]",
) -> None:
    con.execute(
        """UPDATE viajes SET layout_asientos = ?, asientos_no_disponibles = ?,
           asientos_ocupados_conductor = ?, asientos_disponibles = ?, estado = ?
           WHERE id = ?""",
        (layout, no_disponibles, ocupados_conductor, disponibles, estado, viaje_id),
    )


def insertar_paradas(con: sqlite3.Connection, paradas: list[dict[str, Any]]) -> None:
    con.executemany(
        """INSERT INTO paradas_viaje
           (id, viaje_id, conductor_id, orden, nombre, estado, creado, actualizado)
           VALUES (:id, :viaje_id, :conductor_id, :orden, :nombre, 'pendiente', :creado, :actualizado)""",
        paradas,
    )
