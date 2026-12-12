# Archivo: backend/modulos/mensajeria/persistencia/mensajes.py
"""Consultas y escrituras del ciclo de vida de mensajes."""
from __future__ import annotations

import sqlite3
from typing import Any

from .conversaciones import obtener_conversacion as _obtener_conversacion
from .tablas_chat import TABLAS, TABLAS_CHAT


def obtener_conversacion(
    con: sqlite3.Connection, tipo: str, conversacion_id: str
) -> Any:
    """Compatibilidad: reutiliza la consulta central de conversaciones."""
    return _obtener_conversacion(con, tipo, conversacion_id)


def buscar_reintento(
    con: sqlite3.Connection, tipo: str, conversacion_id: str,
    autor_id: str, client_id: str,
) -> Any:
    tabla = TABLAS_CHAT[tipo][1]
    return con.execute(
        f"""SELECT m.*, u.nombre AS autor_nombre, u.foto AS autor_foto
            FROM {tabla} m JOIN usuarios u ON u.google_id = m.autor_id
            WHERE m.conversacion_id = ? AND m.autor_id = ? AND m.client_id = ?
            LIMIT 1""",
        (conversacion_id, autor_id, client_id),
    ).fetchone()


def insertar_mensaje(
    con: sqlite3.Connection, tipo: str, datos: dict[str, Any]
) -> None:
    tabla = TABLAS_CHAT[tipo][1]
    con.execute(
        f"""INSERT INTO {tabla}
            (id, conversacion_id, autor_id, contenido, creado, leido, entregado, leido_en, client_id)
            VALUES (:id, :conversacion_id, :autor_id, :contenido, :creado, 0, 0, NULL, :client_id)""",
        datos,
    )


def obtener_mensaje(con: sqlite3.Connection, tipo: str, mensaje_id: str) -> Any:
    tabla = TABLAS_CHAT[tipo][1]
    return con.execute(
        f"""SELECT m.*, u.nombre AS autor_nombre, u.foto AS autor_foto
            FROM {tabla} m JOIN usuarios u ON u.google_id = m.autor_id
            WHERE m.id = ?""",
        (mensaje_id,),
    ).fetchone()


def marcar_entregado(con: sqlite3.Connection, tipo: str, mensaje_id: str) -> None:
    tabla = TABLAS_CHAT[tipo][1]
    con.execute(f"UPDATE {tabla} SET entregado = 1 WHERE id = ?", (mensaje_id,))


def obtener_conversacion_de_mensaje(
    con: sqlite3.Connection, tipo: str, mensaje_id: str
) -> Any:
    tabla_conversacion, tabla_mensaje = TABLAS_CHAT[tipo][:2]
    return con.execute(
        f"""SELECT c.* FROM {tabla_mensaje} m
            JOIN {tabla_conversacion} c ON c.id = m.conversacion_id
            WHERE m.id = ?""",
        (mensaje_id,),
    ).fetchone()


def editar_mensaje(
    con, tipo: str, conversacion_id: str, mensaje_id: str,
    autor_id: str, contenido: str, editado_en: str,
) -> Any:
    """Edita únicamente un mensaje de texto existente de su propio autor."""
    tabla = TABLAS_CHAT[tipo][1]
    cursor = con.execute(
        f"""UPDATE {tabla}
            SET contenido = ?, editado_en = ?
            WHERE id = ? AND conversacion_id = ? AND autor_id = ?""",
        (contenido, editado_en, mensaje_id, conversacion_id, autor_id),
    )
    if getattr(cursor, "rowcount", 0) != 1:
        return None
    return obtener_mensaje(con, tipo, mensaje_id)


def actualizar_reaccion(
    con, tipo: str, conversacion_id: str, mensaje_id: str,
    usuario_id: str, emoji: str, actualizada_en: str,
) -> list[dict[str, Any]]:
    """Alterna o reemplaza la reacción del usuario y devuelve el resumen compartido."""
    existente = con.execute(
        """SELECT emoji FROM reacciones_mensajes
           WHERE chat_tipo = ? AND mensaje_id = ? AND usuario_id = ?""",
        (tipo, mensaje_id, usuario_id),
    ).fetchone()
    if existente and existente["emoji"] == emoji:
        con.execute(
            """DELETE FROM reacciones_mensajes
               WHERE chat_tipo = ? AND mensaje_id = ? AND usuario_id = ?""",
            (tipo, mensaje_id, usuario_id),
        )
    else:
        con.execute(
            """INSERT INTO reacciones_mensajes
               (chat_tipo, conversacion_id, mensaje_id, usuario_id, emoji, creada_en, actualizada_en)
               VALUES (?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT (chat_tipo, mensaje_id, usuario_id)
               DO UPDATE SET emoji = excluded.emoji, actualizada_en = excluded.actualizada_en""",
            (tipo, conversacion_id, mensaje_id, usuario_id, emoji, actualizada_en, actualizada_en),
        )
    return listar_reacciones(con, tipo, mensaje_id, usuario_id)


def listar_reacciones(
    con, tipo: str, mensaje_id: str, usuario_id: str,
) -> list[dict[str, Any]]:
    """Agrupa reacciones y marca cuáles pertenecen al usuario que consulta."""
    filas = con.execute(
        """SELECT emoji, COUNT(*) AS cantidad,
                  MAX(CASE WHEN usuario_id = ? THEN 1 ELSE 0 END) AS mia
           FROM reacciones_mensajes
           WHERE chat_tipo = ? AND mensaje_id = ?
           GROUP BY emoji
           ORDER BY emoji""",
        (usuario_id, tipo, mensaje_id),
    ).fetchall()
    return [
        {
            "emoji": fila["emoji"],
            "cantidad": int(fila["cantidad"]),
            "mia": bool(fila["mia"]),
        }
        for fila in filas
    ]


def listar_reacciones_pagina(
    con, tipo: str, mensaje_ids: list[str], usuario_id: str,
) -> dict[str, list[dict[str, Any]]]:
    """Carga en bloque las reacciones de una página, evitando consultas por mensaje."""
    if not mensaje_ids:
        return {}
    tabla = "reacciones_mensajes"
    placeholders = ",".join("?" for _ in mensaje_ids)
    filas = con.execute(
        f"""SELECT mensaje_id, emoji, COUNT(*) AS cantidad,
                   MAX(CASE WHEN usuario_id = ? THEN 1 ELSE 0 END) AS mia
            FROM {tabla}
            WHERE chat_tipo = ? AND mensaje_id IN ({placeholders})
            GROUP BY mensaje_id, emoji
            ORDER BY mensaje_id, emoji""",
        (usuario_id, tipo, *mensaje_ids),
    ).fetchall()
    agrupadas: dict[str, list[dict[str, Any]]] = {}
    for fila in filas:
        agrupadas.setdefault(fila["mensaje_id"], []).append({
            "emoji": fila["emoji"],
            "cantidad": int(fila["cantidad"]),
            "mia": bool(fila["mia"]),
        })
    return agrupadas



def listar_mensajes_alrededor(
    con, tipo: str, conversacion_id: str, mensaje_id: str,
    usuario_id: str, limite: int = 50,
) -> tuple[list[Any], bool]:
    """Carga una ventana cronológica alrededor de un mensaje visible para el participante."""
    tabla = TABLAS_CHAT[tipo][1]
    oculto = """AND NOT EXISTS (
        SELECT 1 FROM mensajes_ocultos h
        WHERE h.usuario_id = ? AND h.chat_tipo = ?
          AND h.conversacion_id = m.conversacion_id AND h.mensaje_id = m.id
    )"""
    objetivo = con.execute(
        f"""SELECT m.*, u.nombre AS autor_nombre, u.foto AS autor_foto
            FROM {tabla} m JOIN usuarios u ON u.google_id = m.autor_id
            WHERE m.id = ? AND m.conversacion_id = ? {oculto}""",
        (mensaje_id, conversacion_id, usuario_id, tipo),
    ).fetchone()
    if objetivo is None:
        return [], False

    limite = max(1, min(int(limite), 100))
    restantes = limite - 1
    cuota_anteriores = restantes // 2
    cuota_posteriores = restantes - cuota_anteriores

    def consultar(lado: str, cantidad: int):
        if cantidad <= 0:
            return []
        operador = "<" if lado == "anteriores" else ">"
        orden = "DESC" if lado == "anteriores" else "ASC"
        return con.execute(
            f"""SELECT m.*, u.nombre AS autor_nombre, u.foto AS autor_foto
                FROM {tabla} m JOIN usuarios u ON u.google_id = m.autor_id
                WHERE m.conversacion_id = ?
                  AND (m.creado {operador} ? OR (m.creado = ? AND m.id {operador} ?))
                  {oculto}
                ORDER BY m.creado {orden}, m.id {orden}
                LIMIT ?""",
            (
                conversacion_id, objetivo["creado"], objetivo["creado"],
                mensaje_id, usuario_id, tipo, cantidad,
            ),
        ).fetchall()

    anteriores = list(consultar("anteriores", restantes))
    posteriores = list(consultar("posteriores", restantes))

    # Mantiene la ventana balanceada, pero aprovecha plazas del lado que tenga
    # menos historial para no abrir un chat vacío alrededor del mensaje reciente.
    cantidad_anteriores = min(len(anteriores), cuota_anteriores)
    cantidad_posteriores = min(
        len(posteriores), restantes - cantidad_anteriores,
    )
    cantidad_anteriores = min(
        len(anteriores), restantes - cantidad_posteriores,
    )

    cercanos_anteriores = anteriores[:cantidad_anteriores]
    cercanos_posteriores = posteriores[:cantidad_posteriores]
    pagina = [
        *reversed(cercanos_anteriores),
        objetivo,
        *cercanos_posteriores,
    ]
    primero_visible = pagina[0]
    hay_mas_anteriores = con.execute(
        f"""SELECT 1 FROM {tabla} m
            WHERE m.conversacion_id = ?
              AND (m.creado < ? OR (m.creado = ? AND m.id < ?))
              {oculto}
            LIMIT 1""",
        (
            conversacion_id,
            primero_visible["creado"],
            primero_visible["creado"],
            primero_visible["id"],
            usuario_id,
            tipo,
        ),
    ).fetchone() is not None
    return pagina, hay_mas_anteriores
