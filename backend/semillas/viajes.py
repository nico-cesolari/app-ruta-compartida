# Archivo: backend/semillas/viajes.py
"""Persistencia de eventos y viajes del escenario demo."""
from __future__ import annotations

import sqlite3
from datetime import datetime, timedelta
from compartido.dinero import a_centavos
from compartido.moneda import obtener_adaptador
from .configuracion import AHORA
from .fechas import fecha_local, iso
from .datos import DatosDemo

def imagen_evento_demo(nombre: str) -> str:
    """Devuelve una portada visual coherente para cada evento ficticio."""
    texto = nombre.lower()
    if any(palabra in texto for palabra in ("fútbol", "deporte", "partido")):
        return "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=1000&q=85"
    if any(palabra in texto for palabra in ("trigo", "feria", "festival", "fiesta")):
        return "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1000&q=85"
    return "https://images.unsplash.com/photo-1517457373958-b7bdd4587205?w=1000&q=85"

def guardar_evento_demo(
    con: sqlite3.Connection,
    evento_id: str,
    creador_id: str,
    nombre: str,
    ubicacion: str,
    fecha: datetime,
    descripcion: str,
) -> None:
    imagen_url = imagen_evento_demo(nombre)
    con.execute(
        """INSERT INTO eventos (id, creador_id, nombre, ubicacion, fecha_inicio, descripcion, imagen_url, creado, es_demo)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
           ON CONFLICT(id) DO UPDATE SET
             creador_id = excluded.creador_id, nombre = excluded.nombre,
             ubicacion = excluded.ubicacion, fecha_inicio = excluded.fecha_inicio,
             descripcion = excluded.descripcion, imagen_url = excluded.imagen_url, es_demo = 1""",
        (evento_id, creador_id, nombre, ubicacion, iso(fecha), descripcion, imagen_url, iso(AHORA)),
    )

def guardar_viaje_demo(
    con: sqlite3.Connection,
    *,
    viaje_id: str,
    conductor_id: str,
    salida: datetime,
    origen: str,
    origen_evento_id: str | None,
    destino: str,
    destino_evento_id: str | None,
    origen_coords: tuple[float, float],
    destino_coords: tuple[float, float],
    asientos: int,
    disponibles: int,
    precio: int,
    descripcion: str,
) -> None:
    """Guarda o actualiza un viaje demo con su importe monetario canónico."""
    origen_tipo = "evento" if origen_evento_id else "lugar"
    destino_tipo = "evento" if destino_evento_id else "lugar"

    moneda_codigo = obtener_adaptador().codigo
    precio_centavos = a_centavos(precio, codigo=moneda_codigo)

    con.execute(
        """INSERT INTO viajes (
             id, conductor_id, fecha_salida, fecha_salida_local,
             origen_tipo, origen, origen_evento_id,
             destino_tipo, destino, destino_evento_id,
             asientos_totales, asientos_disponibles,
             precio_por_asiento, precio_por_asiento_centavos,
             moneda_precio_codigo, descripcion,
             acepta_paquetes, estado, creado,
             origen_latitud, origen_longitud,
             destino_latitud, destino_longitud, es_demo
           )
           VALUES (
             ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
             ?, ?, ?, ?, ?, ?, 1, 'publicado', ?,
             ?, ?, ?, ?, 1
           )
           ON CONFLICT(id) DO UPDATE SET
             conductor_id = excluded.conductor_id,
             fecha_salida = excluded.fecha_salida,
             fecha_salida_local = excluded.fecha_salida_local,
             origen_tipo = excluded.origen_tipo,
             origen = excluded.origen,
             origen_evento_id = excluded.origen_evento_id,
             destino_tipo = excluded.destino_tipo,
             destino = excluded.destino,
             destino_evento_id = excluded.destino_evento_id,
             asientos_totales = excluded.asientos_totales,
             asientos_disponibles = excluded.asientos_disponibles,
             precio_por_asiento = excluded.precio_por_asiento,
             precio_por_asiento_centavos = excluded.precio_por_asiento_centavos,
             moneda_precio_codigo = excluded.moneda_precio_codigo,
             descripcion = excluded.descripcion,
             acepta_paquetes = 1,
             estado = 'publicado',
             es_demo = 1,
             origen_latitud = excluded.origen_latitud,
             origen_longitud = excluded.origen_longitud,
             destino_latitud = excluded.destino_latitud,
             destino_longitud = excluded.destino_longitud
        """,
        (
            viaje_id,
            conductor_id,
            iso(salida),
            fecha_local(salida),
            origen_tipo,
            origen,
            origen_evento_id,
            destino_tipo,
            destino,
            destino_evento_id,
            asientos,
            disponibles,
            precio,
            precio_centavos,
            moneda_codigo,
            descripcion,
            iso(AHORA),
            origen_coords[0],
            origen_coords[1],
            destino_coords[0],
            destino_coords[1],
        ),
    )
 

def sembrar_eventos_y_viajes(con: sqlite3.Connection, datos: DatosDemo) -> None:
    """Guarda los eventos ficticios y los viajes asociados del escenario."""
    conductor = datos.conductor
    conductora = datos.conductora
    coords = datos.coords
    evento_peñas = datos.evento_penas
    evento_trigo = datos.evento_trigo
    evento_futbol = datos.evento_futbol
    viaje_ida = datos.viaje_ida
    viaje_evento_ida = datos.viaje_evento_ida
    viaje_evento_vuelta = datos.viaje_evento_vuelta
    viaje_bell_ville = datos.viaje_bell_ville
    guardar_evento_demo(
        con, evento_peñas, conductora["google_id"], "Festival de Peñas · Demo",
        "Anfiteatro de Villa María, Córdoba, Argentina", AHORA + timedelta(days=2),
        "Evento de demostración. Los horarios son ficticios y sirven para probar la búsqueda.",
    )
    guardar_evento_demo(
        con, evento_trigo, conductor["google_id"], "Fiesta Nacional del Trigo · Demo",
        "Leones, Córdoba, Argentina", AHORA + timedelta(days=4),
        "Evento de demostración para probar viajes de ida y vuelta.",
    )
    guardar_evento_demo(
        con, evento_futbol, conductora["google_id"], "Partido de fútbol · Demo",
        "Córdoba Capital, Córdoba, Argentina", AHORA + timedelta(days=6),
        "Evento de muestra para pruebas locales.",
    )

    guardar_viaje_demo(
        con, viaje_id=viaje_ida, conductor_id=conductor["google_id"],
        salida=AHORA + timedelta(hours=2), origen="Villa María, Córdoba, Argentina",
        origen_evento_id=None, destino="Córdoba, Córdoba, Argentina", destino_evento_id=None,
        origen_coords=coords["villa_maria"], destino_coords=coords["cordoba"],
        asientos=3, disponibles=2, precio=5000,
        descripcion="Salida de demostración desde la terminal. Coordinar por mensaje.",
    )
    guardar_viaje_demo(
        con, viaje_id=viaje_evento_ida, conductor_id=conductor["google_id"],
        salida=AHORA + timedelta(days=4, hours=1), origen="Villa María, Córdoba, Argentina",
        origen_evento_id=None, destino="Fiesta Nacional del Trigo · Demo", destino_evento_id=evento_trigo,
        origen_coords=coords["villa_maria"], destino_coords=coords["leones"],
        asientos=4, disponibles=4, precio=3500,
        descripcion="IDA al evento de demostración.",
    )
    guardar_viaje_demo(
        con, viaje_id=viaje_evento_vuelta, conductor_id=conductora["google_id"],
        salida=AHORA + timedelta(days=4, hours=5), origen="Fiesta Nacional del Trigo · Demo",
        origen_evento_id=evento_trigo, destino="Villa María, Córdoba, Argentina", destino_evento_id=None,
        origen_coords=coords["leones"], destino_coords=coords["villa_maria"],
        asientos=3, disponibles=3, precio=3800,
        descripcion="VUELTA del evento de demostración.",
    )
    guardar_viaje_demo(
        con, viaje_id=viaje_bell_ville, conductor_id=conductora["google_id"],
        salida=AHORA + timedelta(hours=5), origen="Villa María, Córdoba, Argentina",
        origen_evento_id=None, destino="Bell Ville, Córdoba, Argentina", destino_evento_id=None,
        origen_coords=coords["villa_maria"], destino_coords=coords["bell_ville"],
        # La distribución predeterminada admite cuatro plazas de pasajero.
        asientos=4, disponibles=4, precio=3000,
        descripcion="Viaje corto de demostración.",
    )
