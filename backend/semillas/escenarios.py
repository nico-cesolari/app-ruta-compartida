# Archivo: backend/semillas/escenarios.py
"""Escenarios ampliados para recorrer estados y variantes de Ruta Compartida."""
from __future__ import annotations

import sqlite3, json
from datetime import datetime, timedelta, timezone

from .configuracion import AHORA, LOCAL_AR
from .datos import DatosDemo, FECHA_NACIMIENTO_DEMO
from modulos.viajes.persistencia import solicitudes as repositorio_solicitudes
from .fechas import iso
from .reservas import guardar_reserva_demo
from .usuarios import guardar_conductor_demo, guardar_usuario_demo
from .viajes import guardar_viaje_demo

def _pasajero_reserva_demo(
    usuario_id: str | None,
    nombre_completo: str,
) -> dict:
    nombre, _, apellido = nombre_completo.strip().partition(" ")

    pasajero = {
        "nombre": nombre,
        "apellido": apellido,
        "nombre_completo": nombre_completo.strip(),
        "fecha_nacimiento": FECHA_NACIMIENTO_DEMO,
        "nacionalidad": "Argentina",
        "tiene_cuenta": usuario_id is not None,
        "metodo_pago": "efectivo",
    }

    if usuario_id:
        pasajero["usuario_id"] = usuario_id

    return pasajero


def _hora_encuentro_desde_salida(
    con: sqlite3.Connection,
    viaje_id: str,
    minutos_antes: int,
) -> str:
    """Calcula el encuentro desde la salida persistida del viaje, no desde otro offset."""
    viaje = con.execute(
        "SELECT fecha_salida FROM viajes WHERE id = ?",
        (viaje_id,),
    ).fetchone()
    if not viaje or not viaje["fecha_salida"]:
        raise ValueError(f"No se puede calcular el encuentro: falta la salida de {viaje_id}.")

    salida = datetime.fromisoformat(
        str(viaje["fecha_salida"]).replace("Z", "+00:00")
    )
    if salida.tzinfo is None:
        salida = salida.replace(tzinfo=timezone.utc)

    return (
        salida.astimezone(LOCAL_AR) - timedelta(minutes=minutos_antes)
    ).strftime("%H:%M")


def _encuentro_reserva_demo(
    con: sqlite3.Connection,
    indice: int,
    punto: str,
    viaje_id: str,
    coordenadas: tuple[float, float],
    minutos_antes: int = 15,
) -> dict:
    hora = _hora_encuentro_desde_salida(con, viaje_id, minutos_antes)
    return {
        "pasajero_indice": indice,
        "punto_encuentro": punto,
        "hora_encuentro": hora,
        "latitud": coordenadas[0],
        "longitud": coordenadas[1],
    }


def _guardar_detalles_reserva_demo(
    con: sqlite3.Connection,
    solicitud_id: str,
    pasajeros: list[dict],
    encuentros: list[dict],
) -> None:
    con.execute(
        """UPDATE solicitudes_reserva
           SET pasajeros_json = ?, metodo_pago = 'efectivo'
           WHERE id = ?""",
        (json.dumps(pasajeros, ensure_ascii=False), solicitud_id),
    )

    repositorio_solicitudes.reemplazar_encuentros_pasajeros(
        con,
        solicitud_id,
        encuentros,
        iso(AHORA),
    )


def _reiniciar_reservas_demo_de_busqueda(
    con: sqlite3.Connection,
    viaje_id: str,
) -> None:
    """Restablece un viaje de búsqueda para repetir la prueba de reserva desde cero."""
    filas = con.execute(
        """SELECT id FROM solicitudes_reserva
           WHERE viaje_id = ? AND pasajero_id LIKE 'local-demo-%'
             AND estado IN ('pendiente', 'aceptada')""",
        (viaje_id,),
    ).fetchall()
    for fila in filas:
        repositorio_solicitudes.liberar_asientos_activos(con, fila["id"])

    if filas:
        con.execute(
            """UPDATE solicitudes_reserva SET estado = 'cancelada', actualizado = ?
               WHERE viaje_id = ? AND pasajero_id LIKE 'local-demo-%'
                 AND estado IN ('pendiente', 'aceptada')""",
            (iso(AHORA), viaje_id),
        )


def sembrar_escenarios(con: sqlite3.Connection, datos: DatosDemo) -> None:
    """Agrega perfiles y casos funcionales sin tocar cuentas ajenas al seed."""
    conductores = [
        {
            "id": "local-demo-conductor-mascotas",
            "email": "mascotas@rutacompartida.demo",
            "nombre": "Valentina Pereyra",
            "foto": "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=320&h=320&fit=crop&crop=faces",
            "vehiculo": ("Chevrolet Onix", 2021, "AD789FG", "Azul"),
        },
        {
            "id": "local-demo-conductor-familia",
            "email": "familia@rutacompartida.demo",
            "nombre": "Tomás Benítez",
            "foto": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=320&h=320&fit=crop&crop=faces",
            "vehiculo": ("Renault Sandero", 2020, "AE123GH", "Gris"),
        },
        {
            "id": "local-demo-conductor-trafic",
            "email": "trafic@rutacompartida.demo",
            "nombre": "Camila Torres",
            "foto": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=320&h=320&fit=crop&crop=faces",
            "vehiculo": ("Mercedes-Benz Sprinter", 2022, "AF456JK", "Blanco"),
        },
    ]
    pasajeros = [
        ("local-demo-pasajero-tres", "pasajero3@rutacompartida.demo", "Agustina López",
         "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=320&h=320&fit=crop&crop=faces"),
        ("local-demo-pasajero-cuatro", "pasajero4@rutacompartida.demo", "Franco Molina",
         "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=320&h=320&fit=crop&crop=faces"),
        ("local-demo-pasajero-cinco", "pasajero5@rutacompartida.demo", "Julieta Acosta",
         "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=320&h=320&fit=crop&crop=faces"),
        ("local-demo-pasajero-seis", "pasajero6@rutacompartida.demo", "Bruno Herrera",
         "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=320&h=320&fit=crop&crop=faces"),
    ]

    for conductor in conductores:
        usuario = {
            "google_id": conductor["id"],
            "email": conductor["email"],
            "nombre": conductor["nombre"],
            "foto": conductor["foto"],
        }
        guardar_usuario_demo(con, usuario, ["conductor"])
        guardar_conductor_demo(con, conductor["id"], *conductor["vehiculo"])

    for usuario_id, email, nombre, foto in pasajeros:
        guardar_usuario_demo(con, {
            "google_id": usuario_id,
            "email": email,
            "nombre": nombre,
            "foto": foto,
        }, ["pasajero"])

    coords = datos.coords
    rutas = [
        # Publicado con mascota permitida y parada intermedia.
        ("demo-viaje-mascotas", conductores[0]["id"], "Villa María", "Bell Ville",
         "villa_maria", "bell_ville", 2600, 4, 4, 1, 0, "auto",
         AHORA + timedelta(hours=7), "Acepto mascotas pequeñas con transportadora."),
        # Viaje familiar: bebés permitidos y condiciones explícitas.
        ("demo-viaje-familia", conductores[1]["id"], "Villa María", "Córdoba",
         "villa_maria", "cordoba", 4200, 4, 4, 0, 1, "auto",
         AHORA + timedelta(days=1, hours=3), "Hay espacio para silla infantil; coordinar antes."),
        # Vehículo tipo trafic y varios asientos.
        ("demo-viaje-trafic", conductores[2]["id"], "Villa María", "Rosario",
         "villa_maria", "rosario", 12500, 4, 4, 1, 1, "trafic",
         AHORA + timedelta(days=2), "Viaje compartido en trafic. Consultar equipaje."),
        # Publicación de precio cero: caso límite para validar presentación y filtros.
        ("demo-viaje-gratuito", datos.conductor["google_id"], "Villa María", "Leones",
         "villa_maria", "leones", 0, 4, 2, 0, 0, "auto",
         AHORA + timedelta(days=3), "Viaje de prueba sin costo."),
        # Sin coordenadas: debe seguir apareciendo en lista aunque no tenga pin de mapa.
        ("demo-viaje-sin-coordenadas", conductores[1]["id"], "Villa María", "Leones",
         "villa_maria", "leones", 3200, 4, 2, 0, 0, "auto",
         AHORA + timedelta(days=3, hours=4), "Caso de prueba sin ubicación GPS publicada."),
        # Publicado con disponibilidad baja.
        ("demo-viaje-ultimo-asiento", datos.conductora["google_id"], "Bell Ville", "Córdoba",
         "bell_ville", "cordoba", 5800, 4, 1, 0, 0, "auto",
         AHORA + timedelta(hours=12), "Queda un solo asiento disponible."),
        # Estado completo y sin disponibilidad.
        ("demo-viaje-completo", conductores[0]["id"], "Villa María", "Córdoba",
         "villa_maria", "cordoba", 4500, 4, 0, 0, 0, "auto",
         AHORA + timedelta(days=1, hours=8), "Caso de prueba: viaje completo."),
        # Cancelado, pero conservado para historial.
        ("demo-viaje-cancelado", conductores[1]["id"], "Villa María", "Rosario",
         "villa_maria", "rosario", 9000, 4, 4, 0, 0, "auto",
         AHORA + timedelta(days=5), "Caso de prueba: viaje cancelado."),
        # Finalizado en el pasado para historial y calificaciones.
        ("demo-viaje-finalizado", conductores[2]["id"], "Córdoba", "Villa María",
         "cordoba", "villa_maria", 4100, 4, 1, 0, 0, "auto",
         AHORA - timedelta(days=2), "Caso de prueba: viaje finalizado."),
        # Ruta explícita desde Leones para validar la búsqueda del corredor local.
        ("demo-viaje-leones-cordoba", datos.conductor["google_id"], "Leones", "Córdoba",
         "leones", "cordoba", 7800, 4, 4, 0, 0, "auto",
         AHORA + timedelta(days=1, hours=9), "Viaje de demostración Leones → Córdoba. Consultar por mensaje."),
        # Regreso con disponibilidad parcial para probar el stepper de pasajeros.
        ("demo-viaje-cordoba-leones", datos.conductora["google_id"], "Córdoba", "Leones",
         "cordoba", "leones", 7300, 4, 3, 0, 0, "auto",
         AHORA + timedelta(days=2, hours=14), "Viaje de demostración Córdoba → Leones. Quedan tres plazas."),
        # Segundo destino frecuente desde Leones con mascota permitida.
        ("demo-viaje-leones-villa-maria", conductores[0]["id"], "Leones", "Villa María",
         "leones", "villa_maria", 4100, 4, 2, 1, 0, "auto",
         AHORA + timedelta(days=1, hours=4), "Viaje de demostración Leones → Villa María. Acepta mascota pequeña."),
        # Corredor local Leones → Bell Ville para búsquedas desde el sudeste cordobés.
        ("demo-viaje-leones-bell-ville", conductores[1]["id"], "Leones", "Bell Ville",
         "leones", "bell_ville", 3300, 4, 3, 0, 0, "auto",
         AHORA + timedelta(hours=8), "Viaje de demostración Leones → Bell Ville. Quedan tres plazas."),
        # Regreso Bell Ville → Leones en otra franja horaria.
        ("demo-viaje-bell-ville-leones", datos.conductora["google_id"], "Bell Ville", "Leones",
         "bell_ville", "leones", 2700, 4, 2, 0, 0, "auto",
         AHORA + timedelta(days=1, hours=7), "Viaje de demostración Bell Ville → Leones. Quedan dos plazas."),
        # Ruta larga Leones → Rosario para probar distancias y precios variados.
        ("demo-viaje-leones-rosario", conductores[2]["id"], "Leones", "Rosario",
         "leones", "rosario", 10800, 4, 4, 0, 0, "trafic",
         AHORA + timedelta(days=2, hours=2), "Viaje de demostración Leones → Rosario en trafic."),
        # Regreso regional Villa María → Leones.
        ("demo-viaje-villa-maria-leones", datos.conductor["google_id"], "Villa María", "Leones",
         "villa_maria", "leones", 4400, 4, 3, 0, 0, "auto",
         AHORA + timedelta(days=3, hours=5), "Viaje de demostración Villa María → Leones. Quedan tres lugares."),
        # Recorridos siempre disponibles para probar búsquedas y reservas nuevas.
        ("demo-viaje-busqueda-vm-cordoba", datos.conductor["google_id"], "Villa María", "Córdoba",
         "villa_maria", "cordoba", 5200, 4, 4, 0, 0, "auto",
         AHORA + timedelta(days=7, hours=3), "Viaje libre de demostración para probar una reserva nueva."),
        ("demo-viaje-busqueda-vm-leones", conductores[0]["id"], "Villa María", "Leones",
         "villa_maria", "leones", 4300, 4, 4, 0, 0, "auto",
         AHORA + timedelta(days=1, hours=4), "Viaje libre de demostración Villa María → Leones."),
        ("demo-viaje-busqueda-leones-cordoba", conductores[1]["id"], "Leones", "Córdoba",
         "leones", "cordoba", 7600, 4, 4, 0, 0, "auto",
         AHORA + timedelta(days=1, hours=9), "Viaje libre de demostración Leones → Córdoba."),
        ("demo-viaje-busqueda-cordoba-vm", datos.conductora["google_id"], "Córdoba", "Villa María",
         "cordoba", "villa_maria", 5100, 4, 4, 0, 0, "auto",
         AHORA + timedelta(days=2, hours=6), "Viaje libre de demostración Córdoba → Villa María."),
    ]

    for (viaje_id, conductor_id, origen, destino, origen_coord, destino_coord,
         precio, asientos, disponibles, mascotas, bebes, vehiculo, salida, descripcion) in rutas:
        if viaje_id.startswith("demo-viaje-busqueda-"):
            _reiniciar_reservas_demo_de_busqueda(con, viaje_id)
        guardar_viaje_demo(
            con,
            viaje_id=viaje_id,
            conductor_id=conductor_id,
            salida=salida,
            origen=f"{origen}, Córdoba, Argentina" if origen != "Rosario" else "Rosario, Santa Fe, Argentina",
            origen_evento_id=None,
            destino=f"{destino}, Córdoba, Argentina" if destino != "Rosario" else "Rosario, Santa Fe, Argentina",
            destino_evento_id=None,
            origen_coords=coords[origen_coord],
            destino_coords=coords[destino_coord],
            asientos=asientos,
            disponibles=disponibles,
            precio=precio,
            descripcion=descripcion,
        )
        con.execute(
            """UPDATE viajes SET acepta_mascotas = ?, condiciones_mascotas = ?,
               acepta_bebes = ?, condiciones_bebes = ?, tipo_vehiculo = ?,
               estado = ?, metodos_pago = ?
               WHERE id = ?""",
            (
                mascotas, "Mascotas pequeñas con transportadora." if mascotas else "",
                bebes, "Silla infantil obligatoria; coordinar con el conductor." if bebes else "",
                vehiculo,
                "completo" if viaje_id == "demo-viaje-completo" else
                "cancelado" if viaje_id == "demo-viaje-cancelado" else
                "finalizado" if viaje_id == "demo-viaje-finalizado" else "publicado",
                '["efectivo","transferencia","mercadopago"]' if viaje_id in {
                    "demo-viaje-mascotas", "demo-viaje-trafic"
                } else '["efectivo","transferencia"]',
                viaje_id,
            ),
        )

    # Conserva el viaje sin coordenadas para comprobar el fallback de lista.
    con.execute(
        """UPDATE viajes SET origen_latitud = NULL, origen_longitud = NULL,
           destino_latitud = NULL, destino_longitud = NULL
           WHERE id = 'demo-viaje-sin-coordenadas'"""
    )

    # Solicitudes en todos los estados, vinculadas a viajes distintos para
    # respetar el índice único de una solicitud activa por pasajero y viaje.
    solicitudes = [
        ("demo-reserva-mascota", "demo-viaje-mascotas", pasajeros[0][0], conductores[0]["id"], 1, "aceptada"),
        ("demo-reserva-bebe", "demo-viaje-familia", pasajeros[1][0], conductores[1]["id"], 2, "pendiente"),
        ("demo-reserva-rechazada", "demo-viaje-trafic", pasajeros[2][0], conductores[2]["id"], 1, "rechazada"),
        ("demo-reserva-cancelada", "demo-viaje-gratuito", pasajeros[3][0], datos.conductor["google_id"], 1, "cancelada"),
        ("demo-reserva-completa", "demo-viaje-completo", datos.pasajero["google_id"], conductores[0]["id"], 4, "aceptada"),
        ("demo-reserva-finalizada", "demo-viaje-finalizado", datos.pasajero_dos["google_id"], conductores[2]["id"], 1, "aceptada"),
    ]
    for solicitud_id, viaje_id, pasajero_id, conductor_id, cantidad, estado in solicitudes:
        guardar_reserva_demo(con, solicitud_id, viaje_id, pasajero_id, conductor_id, cantidad, estado)
    # ============================================================
    # ESCENARIO DE GESTIÓN DE SOLICITUDES - CONDUCTOR PRINCIPAL
    # ============================================================

    conductor_id = datos.conductor["google_id"]

    # Reserva aceptada que ya crea semillas/reservas.py.
    _guardar_detalles_reserva_demo(
        con,
        "demo-reserva-aceptada",
        [
            _pasajero_reserva_demo(
                datos.pasajero["google_id"],
                datos.pasajero["nombre"],
            ),
        ],
        [
            _encuentro_reserva_demo(
                con,
                0,
                "Terminal de Ómnibus de Villa María",
                datos.viaje_ida,
                datos.coords["villa_maria"],
            ),
        ],
    )

    # 1. Pendiente con acompañante.
    solicitud_id = guardar_reserva_demo(
        con,
        "demo-reserva-mateo-pendiente-trigo-franco",
        datos.viaje_evento_ida,
        pasajeros[1][0],
        conductor_id,
        2,
        "pendiente",
    )

    _guardar_detalles_reserva_demo(
        con,
        solicitud_id,
        [
            _pasajero_reserva_demo(
                pasajeros[1][0],
                pasajeros[1][2],
            ),
            _pasajero_reserva_demo(
                None,
                "Milagros Acosta",
            ),
        ],
        [
            _encuentro_reserva_demo(
                con,
                0,
                "Terminal de Ómnibus de Villa María",
                datos.viaje_evento_ida,
                datos.coords["villa_maria"],
                20,
            ),
            _encuentro_reserva_demo(
                con,
                1,
                "Plaza Centenario, Villa María",
                datos.viaje_evento_ida,
                datos.coords["villa_maria"],
                10,
            ),
        ],
    )

    # 2. Segunda solicitud pendiente para el mismo viaje.
    # Sirve para comprobar que se agrupen varias solicitudes.
    solicitud_id = guardar_reserva_demo(
        con,
        "demo-reserva-mateo-pendiente-trigo-sofia",
        datos.viaje_evento_ida,
        datos.pasajero_dos["google_id"],
        conductor_id,
        1,
        "pendiente",
    )

    _guardar_detalles_reserva_demo(
        con,
        solicitud_id,
        [
            _pasajero_reserva_demo(
                datos.pasajero_dos["google_id"],
                datos.pasajero_dos["nombre"],
            ),
        ],
        [
            _encuentro_reserva_demo(
                con,
                0,
                "Terminal de Ómnibus de Villa María",
                datos.viaje_evento_ida,
                datos.coords["villa_maria"],
            ),
        ],
    )

    # 3. Otra solicitud pendiente en un viaje diferente.
    solicitud_id = guardar_reserva_demo(
        con,
        "demo-reserva-mateo-pendiente-leones",
        "demo-viaje-leones-cordoba",
        pasajeros[0][0],
        conductor_id,
        1,
        "pendiente",
    )

    _guardar_detalles_reserva_demo(
        con,
        solicitud_id,
        [
            _pasajero_reserva_demo(
                pasajeros[0][0],
                pasajeros[0][2],
            ),
        ],
        [
            _encuentro_reserva_demo(
                con,
                0,
                "Terminal de Ómnibus de Leones",
                "demo-viaje-leones-cordoba",
                datos.coords["leones"],
            ),
        ],
    )

    # 4. Reserva aceptada con acompañante.
    solicitud_id = guardar_reserva_demo(
        con,
        "demo-reserva-mateo-aceptada-bruno",
        "demo-viaje-villa-maria-leones",
        pasajeros[3][0],
        conductor_id,
        2,
        "aceptada",
    )

    _guardar_detalles_reserva_demo(
        con,
        solicitud_id,
        [
            _pasajero_reserva_demo(
                pasajeros[3][0],
                pasajeros[3][2],
            ),
            _pasajero_reserva_demo(
                None,
                "Micaela Torres",
            ),
        ],
        [
            _encuentro_reserva_demo(
                con,
                0,
                "Terminal de Ómnibus de Villa María",
                "demo-viaje-villa-maria-leones",
                datos.coords["villa_maria"],
                20,
            ),
            _encuentro_reserva_demo(
                con,
                1,
                "YPF Ruta 9, Villa María",
                "demo-viaje-villa-maria-leones",
                datos.coords["villa_maria"],
                10,
            ),
        ],
    )
    # Datos específicos de accesibilidad familiar y preferencias de mascotas.
    con.execute(
        """UPDATE solicitudes_reserva SET viaja_con_mascota = 1,
           cantidad_mascotas = 1, detalle_mascotas = 'Perro pequeño en transportadora'
           WHERE id = 'demo-reserva-mascota'"""
    )
    con.execute(
        """UPDATE solicitudes_reserva SET viaja_con_bebe = 1,
           cantidad_bebes = 1, detalle_bebes = 'Bebé de 10 meses',
           confirmo_condiciones_bebe = 1
           WHERE id = 'demo-reserva-bebe'"""
    )

    # Parada intermedia para probar itinerarios con más de un tramo.
    con.execute(
        """INSERT INTO paradas_viaje
           (id, viaje_id, conductor_id, orden, nombre, latitud, longitud, estado, creado, actualizado)
           VALUES (?, ?, ?, 1, ?, ?, ?, 'pendiente', ?, ?)
           ON CONFLICT(id) DO UPDATE SET nombre = excluded.nombre,
             latitud = excluded.latitud, longitud = excluded.longitud,
             estado = 'pendiente', actualizado = excluded.actualizado""",
        (
            "demo-parada-mascotas", "demo-viaje-mascotas", conductores[0]["id"],
            "Bell Ville, Córdoba", coords["bell_ville"][0], coords["bell_ville"][1],
            iso(AHORA), iso(AHORA),
        ),
    )

    # Calificación histórica: únicamente sobre un viaje finalizado.
    con.execute(
        """INSERT INTO calificaciones
           (id, viaje_id, autor_id, destinatario_id, rol_destinatario, puntaje, comentario, creado)
           VALUES (?, ?, ?, ?, 'conductor', 5, ?, ?)
           ON CONFLICT(viaje_id, autor_id, destinatario_id) DO UPDATE SET
             puntaje = 5, comentario = excluded.comentario""",
        (
            "demo-calificacion-finalizada", "demo-viaje-finalizado",
            datos.pasajero_dos["google_id"], conductores[2]["id"],
            "Puntual y muy buena comunicación. ¡Volvería a viajar!",
            iso(AHORA - timedelta(days=1)),
        ),
    )

    # La misma bandeja permite ver pendientes, leídas y avisos históricos.
    avisos = [
        ("demo-aviso-viaje-completo", datos.conductor["google_id"], "informacion",
         "Viaje completo", "Tu viaje de demostración ya no tiene asientos disponibles.",
         "viaje", "demo-viaje-completo", 0),
        ("demo-aviso-reserva-rechazada", pasajeros[2][0], "reserva_rechazada",
         "Solicitud no aceptada", "La solicitud de demostración fue rechazada.",
         "solicitud", "demo-reserva-rechazada", 1),
        ("demo-aviso-reserva-cancelada", pasajeros[3][0], "informacion",
         "Reserva cancelada", "Este registro sirve para probar el historial de reservas.",
         "solicitud", "demo-reserva-cancelada", 1),
    ]
    for aviso_id, usuario_id, tipo, titulo, cuerpo, referencia_tipo, referencia_id, leida in avisos:
        con.execute(
            """INSERT INTO notificaciones
               (id, usuario_id, tipo, titulo, cuerpo, referencia_tipo, referencia_id, creado, leida)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(id) DO UPDATE SET titulo = excluded.titulo,
                 cuerpo = excluded.cuerpo, leida = excluded.leida""",
            (
                aviso_id, usuario_id, tipo, titulo, cuerpo, referencia_tipo,
                referencia_id, iso(AHORA - timedelta(minutes=30)), leida,
            ),
        )
