# Archivo: backend/modulos/mensajeria/limpieza_cuenta.py
"""Limpieza de conversaciones, mensajes, reportes y ubicación compartida."""
from __future__ import annotations

import json
import sqlite3

from .formato_adjuntos import PREFIJO_CONTENIDO

SQL_OBJETOS_ADJUNTOS_CUENTA = """SELECT contenido FROM mensajes
    WHERE autor_id = ? OR conversacion_id IN (
        SELECT id FROM conversaciones
        WHERE pasajero_id = ? OR conductor_id = ?
          OR viaje_id IN (SELECT id FROM viajes WHERE conductor_id = ?)
    )
    UNION ALL
    SELECT contenido FROM mensajes_amigos
    WHERE autor_id = ? OR conversacion_id IN (
        SELECT id FROM conversaciones_amigos WHERE usuario_1_id = ? OR usuario_2_id = ?
    )"""
SQL_MENSAJES_VIAJE = """DELETE FROM mensajes
    WHERE autor_id = ? OR conversacion_id IN (
        SELECT id FROM conversaciones
        WHERE pasajero_id = ? OR conductor_id = ?
          OR viaje_id IN (SELECT id FROM viajes WHERE conductor_id = ?)
    )"""
SQL_CONVERSACIONES_VIAJE = """DELETE FROM conversaciones
    WHERE pasajero_id = ? OR conductor_id = ?
       OR viaje_id IN (SELECT id FROM viajes WHERE conductor_id = ?)"""
SQL_MENSAJES_AMIGOS = """DELETE FROM mensajes_amigos
    WHERE autor_id = ? OR conversacion_id IN (
        SELECT id FROM conversaciones_amigos WHERE usuario_1_id = ? OR usuario_2_id = ?
    )"""


def obtener_objetos_de_cuenta(con: sqlite3.Connection, usuario_id: str) -> list[str]:
    """Obtiene las claves de Storage de los adjuntos de chats que se van a purgar."""
    filas = con.execute(SQL_OBJETOS_ADJUNTOS_CUENTA, (usuario_id,) * 7).fetchall()
    objetos: set[str] = set()
    for fila in filas:
        objetos.update(_extraer_objetos_adjunto(fila["contenido"]))
    return sorted(objetos)


def _extraer_objetos_adjunto(contenido: str | None) -> set[str]:
    """Lee claves de objetos sin aceptar rutas externas ni recorridos de directorio."""
    if not isinstance(contenido, str) or not contenido.startswith(PREFIJO_CONTENIDO):
        return set()
    try:
        datos = json.loads(contenido[len(PREFIJO_CONTENIDO):])
    except (TypeError, ValueError):
        return set()
    archivos = datos.get("archivos") if isinstance(datos, dict) else None
    if not isinstance(archivos, list):
        return set()
    objetos = set()
    for archivo in archivos:
        if not isinstance(archivo, dict):
            continue
        for campo in ("objeto", "miniatura"):
            ruta = archivo.get(campo)
            if _es_ruta_adjunto_chat_valida(ruta):
                objetos.add(ruta)
    return objetos


def _es_ruta_adjunto_chat_valida(ruta: object) -> bool:
    if not isinstance(ruta, str) or "\\" in ruta or ruta.startswith("/"):
        return False
    partes = ruta.split("/")
    return (
        len(partes) >= 3
        and partes[0] in {"viajes", "amigos"}
        and all(parte not in {"", ".", ".."} for parte in partes)
    )


def eliminar_datos_de_cuenta(con: sqlite3.Connection, usuario_id: str) -> None:
    _eliminar_ubicaciones(con, usuario_id)
    _eliminar_chat_viajes(con, usuario_id)
    _eliminar_chat_amigos(con, usuario_id)
    con.execute("DELETE FROM mensajes_ocultos WHERE usuario_id = ?", (usuario_id,))
    con.execute("DELETE FROM conversaciones_ocultas WHERE usuario_id = ?", (usuario_id,))


def _eliminar_ubicaciones(con: sqlite3.Connection, usuario_id: str) -> None:
    con.execute(
        "DELETE FROM sesiones_ubicacion_chat WHERE sender_id = ? OR destinatario_id = ?",
        (usuario_id, usuario_id),
    )
    con.execute(
        """DELETE FROM ubicaciones_chat_mensajes
           WHERE autor_id = ? OR conversacion_id IN (
             SELECT id FROM conversaciones WHERE pasajero_id = ? OR conductor_id = ?
                OR viaje_id IN (SELECT id FROM viajes WHERE conductor_id = ?)
           ) OR conversacion_id IN (
             SELECT id FROM conversaciones_amigos WHERE usuario_1_id = ? OR usuario_2_id = ?
           )""",
        (usuario_id,) * 6,
    )


def _eliminar_chat_viajes(con, usuario_id: str) -> None:
    con.execute(SQL_MENSAJES_VIAJE, (usuario_id,) * 4)
    con.execute(SQL_CONVERSACIONES_VIAJE, (usuario_id,) * 3)


def _eliminar_chat_amigos(con, usuario_id: str) -> None:
    con.execute(SQL_MENSAJES_AMIGOS, (usuario_id,) * 3)
    con.execute(
        "DELETE FROM conversaciones_amigos WHERE usuario_1_id = ? OR usuario_2_id = ?",
        (usuario_id, usuario_id),
    )



SQL_REPORTES_CUENTA = """DELETE FROM reportes_mensajes
    WHERE reportador_id = ?
       OR (chat_tipo = 'viaje' AND conversacion_id IN (
           SELECT id FROM conversaciones WHERE pasajero_id = ? OR conductor_id = ?
             OR viaje_id IN (SELECT id FROM viajes WHERE conductor_id = ?)))
       OR (chat_tipo = 'amigo' AND conversacion_id IN (
           SELECT id FROM conversaciones_amigos WHERE usuario_1_id = ? OR usuario_2_id = ?))"""


def eliminar_reportes_de_cuenta(con: sqlite3.Connection, usuario_id: str) -> None:
    """Elimina reportes asociados a mensajes o conversaciones de la cuenta."""
    con.execute(SQL_REPORTES_CUENTA, (usuario_id,) * 6)
