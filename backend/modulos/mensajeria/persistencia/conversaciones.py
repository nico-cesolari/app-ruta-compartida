# Archivo: backend/modulos/mensajeria/persistencia/conversaciones.py
"""Consultas y escrituras de conversaciones, participantes y lectura de chat."""
from __future__ import annotations

import base64
import binascii
import json
import sqlite3
from typing import Any

from .tablas_chat import TABLAS_CHAT
from ..participantes import obtener_ids_participantes



def buscar_participantes(
    con: sqlite3.Connection, tipo: str, conversacion_id: str
) -> tuple[dict[str, Any], tuple[str, str]] | None:
    tabla = TABLAS_CHAT[tipo][0]
    fila = con.execute(
        f"SELECT * FROM {tabla} WHERE id = ?", (conversacion_id,)
    ).fetchone()
    return (dict(fila), obtener_ids_participantes(fila, tipo)) if fila else None


def obtener_conversacion(con, tipo: str, conversacion_id: str):
    tabla = TABLAS_CHAT[tipo][0]
    return con.execute(
        f"SELECT * FROM {tabla} WHERE id = ?", (conversacion_id,)
    ).fetchone()


def obtener_conversacion_viaje(con, viaje_id: str, pasajero_id: str):
    """Busca el chat de viaje que pertenece a un pasajero y un viaje."""
    return con.execute(
        "SELECT id FROM conversaciones WHERE viaje_id = ? AND pasajero_id = ?",
        (viaje_id, pasajero_id),
    ).fetchone()


def insertar_conversacion_viaje(
    con, conversacion_id: str, viaje, pasajero_id: str, creada: str,
) -> None:
    """Crea la conversación de viaje dentro de la transacción del caso de uso."""
    con.execute(
        """INSERT INTO conversaciones
           (id, viaje_id, pasajero_id, conductor_id, creada)
           VALUES (?, ?, ?, ?, ?)""",
        (conversacion_id, viaje["id"], pasajero_id, viaje["conductor_id"], creada),
    )


def listar_conversaciones(con, tipo: str, usuario_id: str) -> list[Any]:
    if tipo == "amigo":
        return _listar_conversaciones_amigos(con, usuario_id)
    return _listar_conversaciones_viaje(con, usuario_id)


SQL_CONVERSACIONES_VIAJE = """SELECT c.id, c.viaje_id, c.pasajero_id, c.conductor_id, c.creada,
    v.fecha_salida, v.origen, v.destino,
    CASE WHEN c.pasajero_id = ? THEN uc.nombre ELSE up.nombre END AS otro_nombre,
    CASE WHEN c.pasajero_id = ? THEN uc.foto ELSE up.foto END AS otro_foto,
    (SELECT m.contenido FROM mensajes m WHERE m.conversacion_id = c.id
     AND NOT EXISTS (SELECT 1 FROM mensajes_ocultos h WHERE h.usuario_id = ? AND h.chat_tipo = 'viaje' AND h.conversacion_id = m.conversacion_id AND h.mensaje_id = m.id)
     ORDER BY m.creado DESC LIMIT 1) AS ultimo_mensaje,
    (SELECT m.creado FROM mensajes m WHERE m.conversacion_id = c.id
     AND NOT EXISTS (SELECT 1 FROM mensajes_ocultos h WHERE h.usuario_id = ? AND h.chat_tipo = 'viaje' AND h.conversacion_id = m.conversacion_id AND h.mensaje_id = m.id)
     ORDER BY m.creado DESC LIMIT 1) AS ultimo_mensaje_fecha,
    (SELECT m.autor_id FROM mensajes m WHERE m.conversacion_id = c.id
     AND NOT EXISTS (SELECT 1 FROM mensajes_ocultos h WHERE h.usuario_id = ? AND h.chat_tipo = 'viaje' AND h.conversacion_id = m.conversacion_id AND h.mensaje_id = m.id)
     ORDER BY m.creado DESC LIMIT 1) AS ultimo_mensaje_autor_id,
    (SELECT COUNT(*) FROM mensajes m WHERE m.conversacion_id = c.id
     AND m.autor_id != ? AND m.leido = 0
     AND NOT EXISTS (SELECT 1 FROM mensajes_ocultos h WHERE h.usuario_id = ? AND h.chat_tipo = 'viaje' AND h.conversacion_id = m.conversacion_id AND h.mensaje_id = m.id)) AS no_leidos
    FROM conversaciones c JOIN viajes v ON v.id = c.viaje_id
    JOIN usuarios up ON up.google_id = c.pasajero_id
    JOIN usuarios uc ON uc.google_id = c.conductor_id
    WHERE (c.pasajero_id = ? OR c.conductor_id = ?)
      AND NOT EXISTS (
          SELECT 1 FROM conversaciones_ocultas h
          WHERE h.usuario_id = ? AND h.chat_tipo = 'viaje' AND h.conversacion_id = c.id
      )
    ORDER BY coalesce((SELECT max(m.creado) FROM mensajes m WHERE m.conversacion_id = c.id
       AND NOT EXISTS (SELECT 1 FROM mensajes_ocultos h WHERE h.usuario_id = ? AND h.chat_tipo = 'viaje' AND h.conversacion_id = m.conversacion_id AND h.mensaje_id = m.id)), c.creada) DESC"""


def _listar_conversaciones_viaje(con, uid: str) -> list[Any]:
    return con.execute(SQL_CONVERSACIONES_VIAJE, (uid, uid, uid, uid, uid, uid, uid, uid, uid, uid, uid)).fetchall()

def _listar_conversaciones_amigos(con, uid: str) -> list[Any]:
    return con.execute(
        """SELECT amigos.*
           FROM (
             SELECT c.id, c.usuario_1_id, c.usuario_2_id, c.creada,
                  u.google_id AS otro_usuario_id, u.nombre AS otro_nombre,
                  '' AS otro_email, u.foto AS otro_foto,
                  EXISTS (SELECT 1 FROM roles_usuario r WHERE r.usuario_id = u.google_id AND r.rol = 'pasajero') AS otro_es_pasajero,
                  EXISTS (SELECT 1 FROM roles_usuario r WHERE r.usuario_id = u.google_id AND r.rol = 'conductor') AS otro_es_conductor,
                  (SELECT m.contenido FROM mensajes_amigos m
                   WHERE m.conversacion_id = c.id
                     AND NOT EXISTS (SELECT 1 FROM mensajes_ocultos h WHERE h.usuario_id = ? AND h.chat_tipo = 'amigo' AND h.conversacion_id = m.conversacion_id AND h.mensaje_id = m.id) ORDER BY m.creado DESC LIMIT 1) AS ultimo_mensaje,
                  (SELECT MAX(m.creado) FROM mensajes_amigos m
                   WHERE m.conversacion_id = c.id
                     AND NOT EXISTS (SELECT 1 FROM mensajes_ocultos h WHERE h.usuario_id = ? AND h.chat_tipo = 'amigo' AND h.conversacion_id = m.conversacion_id AND h.mensaje_id = m.id)) AS ultimo_mensaje_fecha,
                  (SELECT m.autor_id FROM mensajes_amigos m
                   WHERE m.conversacion_id = c.id
                     AND NOT EXISTS (SELECT 1 FROM mensajes_ocultos h WHERE h.usuario_id = ? AND h.chat_tipo = 'amigo' AND h.conversacion_id = m.conversacion_id AND h.mensaje_id = m.id) ORDER BY m.creado DESC LIMIT 1) AS ultimo_mensaje_autor_id,
                  (SELECT COUNT(*) FROM mensajes_amigos m
                   WHERE m.conversacion_id = c.id AND m.autor_id != ? AND m.leido = 0
                     AND NOT EXISTS (SELECT 1 FROM mensajes_ocultos h WHERE h.usuario_id = ? AND h.chat_tipo = 'amigo' AND h.conversacion_id = m.conversacion_id AND h.mensaje_id = m.id)) AS no_leidos
           FROM conversaciones_amigos c
           JOIN usuarios u ON u.google_id = CASE
             WHEN c.usuario_1_id = ? THEN c.usuario_2_id ELSE c.usuario_1_id END
           WHERE (c.usuario_1_id = ? OR c.usuario_2_id = ?)
             AND NOT EXISTS (
               SELECT 1 FROM conversaciones_ocultas h
               WHERE h.usuario_id = ? AND h.chat_tipo = 'amigo' AND h.conversacion_id = c.id
             )
           ) AS amigos
           ORDER BY COALESCE(amigos.ultimo_mensaje_fecha, amigos.creada) DESC""",
        (uid, uid, uid, uid, uid, uid, uid, uid, uid),
    ).fetchall()


def listar_no_leidos(con, tipo: str, conversacion_id: str, usuario_id: str) -> list[Any]:
    tabla = TABLAS_CHAT[tipo][1]
    return con.execute(
        f"""SELECT id, autor_id FROM {tabla}
            WHERE conversacion_id = ? AND autor_id != ? AND leido = 0
              AND NOT EXISTS (SELECT 1 FROM mensajes_ocultos h WHERE h.usuario_id = ? AND h.chat_tipo = ? AND h.conversacion_id = ? AND h.mensaje_id = id)""",
        (conversacion_id, usuario_id, usuario_id, tipo, conversacion_id),
    ).fetchall()


def marcar_mensajes_leidos(
    con, tipo: str, conversacion_id: str, usuario_id: str, leido_en: str
) -> None:
    tabla = TABLAS_CHAT[tipo][1]
    con.execute(
        f"""UPDATE {tabla} SET entregado = 1, leido = 1,
            leido_en = COALESCE(leido_en, ?)
            WHERE conversacion_id = ? AND autor_id != ?
              AND NOT EXISTS (SELECT 1 FROM mensajes_ocultos h WHERE h.usuario_id = ? AND h.chat_tipo = ? AND h.conversacion_id = ? AND h.mensaje_id = id)""",
        (leido_en, conversacion_id, usuario_id, usuario_id, tipo, conversacion_id),
    )


def codificar_cursor_mensajes(creado: str, mensaje_id: str) -> str:
    """Codifica la clave compuesta usada para paginar mensajes sin saltos."""
    contenido = json.dumps(
        [creado, mensaje_id], ensure_ascii=False, separators=(",", ":")
    ).encode("utf-8")
    token = base64.urlsafe_b64encode(contenido).decode("ascii").rstrip("=")
    return "v1." + token


def _decodificar_cursor_mensajes(before: str | None) -> tuple[str | None, str | None]:
    """Admite cursores nuevos compuestos y cursores antiguos basados en fecha."""
    if before is None:
        return None, None
    if not before.startswith("v1."):
        return before, None
    token = before[3:]
    try:
        token += "=" * (-len(token) % 4)
        datos = json.loads(base64.urlsafe_b64decode(token).decode("utf-8"))
    except (ValueError, UnicodeDecodeError, binascii.Error) as error:
        raise ValueError("El cursor de mensajes no es válido.") from error
    if (
        not isinstance(datos, list)
        or len(datos) != 2
        or not all(isinstance(valor, str) and valor for valor in datos)
    ):
        raise ValueError("El cursor de mensajes no es válido.")
    return datos[0], datos[1]


def listar_pagina_mensajes(
    con, tipo: str, conversacion_id: str, before: str | None, limit: int,
    usuario_id: str | None = None,
) -> list[Any]:
    tabla = TABLAS_CHAT[tipo][1]
    cursor_creado, cursor_id = _decodificar_cursor_mensajes(before)
    return con.execute(
        f"""SELECT * FROM (
                SELECT m.*, u.nombre AS autor_nombre, u.foto AS autor_foto
                FROM {tabla} m JOIN usuarios u ON u.google_id = m.autor_id
                WHERE m.conversacion_id = ?
                  AND (
                    ? IS NULL
                    OR m.creado < ?
                    OR (? IS NOT NULL AND m.creado = ? AND m.id < ?)
                  )
                  AND (
                    ? IS NULL OR NOT EXISTS (
                      SELECT 1 FROM mensajes_ocultos h
                      WHERE h.usuario_id = ? AND h.chat_tipo = ?
                        AND h.conversacion_id = m.conversacion_id AND h.mensaje_id = m.id
                    )
                  )
                ORDER BY m.creado DESC, m.id DESC LIMIT ?
            ) AS ultimos ORDER BY creado ASC, id ASC""",
        (
            conversacion_id,
            cursor_creado, cursor_creado,
            cursor_id, cursor_creado, cursor_id,
            usuario_id, usuario_id, tipo, limit,
        ),
    ).fetchall()


def listar_referencias_notificaciones(
    con, tipo: str, conversacion_id: str,
) -> list[tuple[str, str]]:
    """Resuelve referencias propias del chat que deben cerrar su notificación."""
    tabla = TABLAS_CHAT[tipo][1]
    referencia = TABLAS_CHAT[tipo][2]
    filas = con.execute(
        f"SELECT id FROM {tabla} WHERE conversacion_id = ?",
        (conversacion_id,),
    ).fetchall()
    sesiones = con.execute(
        "SELECT id FROM sesiones_ubicacion_chat WHERE conversacion_id = ?",
        (conversacion_id,),
    ).fetchall()
    referencias = []
    for fila in filas:
        referencias.extend(((referencia, fila["id"]), ("ubicacion_chat", fila["id"])))
    referencias.extend(("ubicacion_chat", fila["id"]) for fila in sesiones)
    return referencias


def marcar_notificaciones_leidas(
    con, tipo: str, conversacion_id: str, usuario_id: str
) -> int:
    """Fachada histórica: delega la escritura al propietario de Notificaciones."""
    from modulos.notificaciones.api import marcar_referencias_leidas

    referencias = listar_referencias_notificaciones(con, tipo, conversacion_id)
    return marcar_referencias_leidas(con, usuario_id, referencias)



def ocultar_conversacion(
    con, tipo: str, conversacion_id: str, usuario_id: str, oculto_en: str,
) -> None:
    """Oculta una conversación solo en la bandeja del participante que lo solicita."""
    con.execute(
        """INSERT INTO conversaciones_ocultas
           (usuario_id, chat_tipo, conversacion_id, oculto_en)
           VALUES (?, ?, ?, ?)
           ON CONFLICT (usuario_id, chat_tipo, conversacion_id) DO NOTHING""",
        (usuario_id, tipo, conversacion_id, oculto_en),
    )


def ocultar_mensaje(
    con, tipo: str, conversacion_id: str, mensaje_id: str,
    usuario_id: str, oculto_en: str,
) -> None:
    """Oculta un mensaje para un usuario sin alterar el historial del otro."""
    con.execute(
        """INSERT INTO mensajes_ocultos
           (usuario_id, chat_tipo, conversacion_id, mensaje_id, oculto_en)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (usuario_id, chat_tipo, mensaje_id) DO NOTHING""",
        (usuario_id, tipo, conversacion_id, mensaje_id, oculto_en),
    )


def mostrar_conversacion_en_bandejas(con, tipo: str, conversacion_id: str) -> None:
    """Un nuevo mensaje vuelve a mostrar el chat en las bandejas de ambos participantes."""
    con.execute(
        "DELETE FROM conversaciones_ocultas WHERE chat_tipo = ? AND conversacion_id = ?",
        (tipo, conversacion_id),
    )
