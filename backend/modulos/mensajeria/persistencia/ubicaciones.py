# Archivo: backend/modulos/mensajeria/persistencia/ubicaciones.py
"""Persistencia de sesiones, puntos y mensajes de ubicación."""
from __future__ import annotations

import sqlite3
from typing import Any

from .tablas_chat import TABLAS_CHAT, TABLAS_MENSAJES


def inicializar(con: sqlite3.Connection) -> None:
    """Compatibilidad histórica: delega al esquema propietario de Mensajería."""
    from modulos.mensajeria.persistencia.esquema import crear_tablas_ubicaciones_chat

    crear_tablas_ubicaciones_chat(con)


def obtener_conversacion(con: sqlite3.Connection, tipo: str, conversacion_id: str) -> Any:
    tabla = TABLAS_CHAT[tipo][0]
    return con.execute(f"SELECT * FROM {tabla} WHERE id = ?", (conversacion_id,)).fetchone()


def obtener_viaje(con: sqlite3.Connection, viaje_id: str) -> Any:
    return con.execute("SELECT * FROM viajes WHERE id = ?", (viaje_id,)).fetchone()


def tiene_reserva_aceptada(con: sqlite3.Connection, viaje_id: str, pasajero_id: str) -> bool:
    return con.execute(
        """SELECT 1 FROM solicitudes_reserva
           WHERE viaje_id = ? AND pasajero_id = ? AND estado = 'aceptada' LIMIT 1""",
        (viaje_id, pasajero_id),
    ).fetchone() is not None


def obtener_nombre_usuario(con: sqlite3.Connection, usuario_id: str) -> str:
    fila = con.execute(
        "SELECT nombre FROM usuarios WHERE google_id = ?", (usuario_id,)
    ).fetchone()
    return (fila["nombre"] if fila else None) or "Un participante"


def insertar_mensaje(
    con: sqlite3.Connection, mensaje_id: str, tipo: str, conversacion_id: str,
    autor_id: str, categoria: str, contenido: str, creado: str,
    sesion_id: str | None = None,
) -> None:
    con.execute(
        """INSERT INTO ubicaciones_chat_mensajes
           (id, chat_tipo, conversacion_id, autor_id, tipo, sesion_id, contenido, creado)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            mensaje_id, tipo, conversacion_id, autor_id, categoria,
            sesion_id, contenido, creado,
        ),
    )
    tabla = TABLAS_MENSAJES[tipo]
    con.execute(
        f"""INSERT INTO {tabla}
            (id, conversacion_id, autor_id, contenido, creado, leido)
            VALUES (?, ?, ?, ?, ?, 0)""",
        (mensaje_id, conversacion_id, autor_id, contenido, creado),
    )


def insertar_sesion(con: sqlite3.Connection, datos: dict[str, Any]) -> None:
    con.execute(
        """INSERT INTO sesiones_ubicacion_chat
           (id, chat_tipo, conversacion_id, sender_id, destinatario_id,
            started_at, expires_at, last_lat, last_lng, last_updated_at,
            status, created_at)
           VALUES (:id, :chat_tipo, :conversacion_id, :sender_id, :destinatario_id,
            :started_at, :expires_at, :last_lat, :last_lng, :last_updated_at,
            :status, :created_at)""",
        datos,
    )


def obtener_sesion(
    con: sqlite3.Connection, tipo: str, conversacion_id: str, sesion_id: str
) -> Any:
    return con.execute(
        """SELECT * FROM sesiones_ubicacion_chat
           WHERE id = ? AND chat_tipo = ? AND conversacion_id = ?""",
        (sesion_id, tipo, conversacion_id),
    ).fetchone()


def buscar_sesion_activa(
    con: sqlite3.Connection, tipo: str, conversacion_id: str, usuario_id: str, ahora: str
) -> Any:
    return con.execute(
        """SELECT id FROM sesiones_ubicacion_chat
           WHERE chat_tipo = ? AND conversacion_id = ? AND sender_id = ?
             AND status = 'active' AND expires_at > ?""",
        (tipo, conversacion_id, usuario_id, ahora),
    ).fetchone()


def actualizar_coordenadas(
    con: sqlite3.Connection, sesion_id: str, lat: float, lng: float, actualizado: str
) -> None:
    con.execute(
        """UPDATE sesiones_ubicacion_chat SET last_lat = ?, last_lng = ?, last_updated_at = ?
           WHERE id = ?""",
        (lat, lng, actualizado, sesion_id),
    )


def actualizar_estado_sesion(
    con: sqlite3.Connection, sesion_id: str, estado: str, finalizada: str
) -> None:
    con.execute(
        """UPDATE sesiones_ubicacion_chat SET status = ?, ended_at = ?
           WHERE id = ? AND status = 'active'""",
        (estado, finalizada, sesion_id),
    )


def obtener_mensaje_live_por_sesion(
    con: sqlite3.Connection, sesion_id: str,
) -> Any:
    """Obtiene el mensaje de una sesión mediante el índice de sesion_id."""
    return con.execute(
        """SELECT id, contenido FROM ubicaciones_chat_mensajes
           WHERE sesion_id = ? AND tipo = 'live_location'
           LIMIT 1""",
        (sesion_id,),
    ).fetchone()


def listar_mensajes_live(
    con: sqlite3.Connection, tipo: str, conversacion_id: str
) -> list[Any]:
    return con.execute(
        """SELECT id, contenido FROM ubicaciones_chat_mensajes
           WHERE chat_tipo = ? AND conversacion_id = ? AND tipo = 'live_location'""",
        (tipo, conversacion_id),
    ).fetchall()


def guardar_contenido_live(
    con: sqlite3.Connection, tipo: str, conversacion_id: str,
    mensaje_id: str, contenido: str,
) -> None:
    con.execute(
        """UPDATE ubicaciones_chat_mensajes SET contenido = ? WHERE id = ?""",
        (contenido, mensaje_id),
    )
    tabla = TABLAS_MENSAJES[tipo]
    con.execute(
        f"UPDATE {tabla} SET contenido = ? WHERE id = ? AND conversacion_id = ?",
        (contenido, mensaje_id, conversacion_id),
    )


def listar_sesiones_vencidas(con: sqlite3.Connection, ahora: str) -> list[Any]:
    return con.execute(
        """SELECT id, sender_id, destinatario_id FROM sesiones_ubicacion_chat
           WHERE status = 'active' AND expires_at <= ?""",
        (ahora,),
    ).fetchall()


def marcar_vencidas(con: sqlite3.Connection, ahora: str) -> None:
    con.execute(
        """UPDATE sesiones_ubicacion_chat SET status = 'expired', ended_at = expires_at
           WHERE status = 'active' AND expires_at <= ?""",
        (ahora,),
    )


def listar_sesiones_a_purgar(con: sqlite3.Connection, limite: str) -> list[Any]:
    return con.execute(
        """SELECT id, chat_tipo, conversacion_id FROM sesiones_ubicacion_chat
           WHERE status IN ('ended','expired') AND COALESCE(ended_at, expires_at) < ?
             AND (last_lat IS NOT NULL OR last_lng IS NOT NULL)""",
        (limite,),
    ).fetchall()


def purgar_coordenadas(con: sqlite3.Connection, limite: str) -> None:
    con.execute(
        """UPDATE sesiones_ubicacion_chat SET last_lat = NULL, last_lng = NULL
           WHERE status IN ('ended','expired') AND COALESCE(ended_at, expires_at) < ?""",
        (limite,),
    )


def listar_sesiones_activas_de_viaje(con: sqlite3.Connection, viaje_id: str) -> list[Any]:
    return con.execute(
        """SELECT s.id, s.sender_id, s.destinatario_id
           FROM sesiones_ubicacion_chat s
           JOIN conversaciones c ON c.id = s.conversacion_id
           WHERE c.viaje_id = ? AND s.chat_tipo = 'viaje' AND s.status = 'active'""",
        (viaje_id,),
    ).fetchall()


def listar_sesiones_usuario(
    con: sqlite3.Connection, tipo: str, conversacion_id: str, usuario_id: str
) -> list[Any]:
    return con.execute(
        """SELECT * FROM sesiones_ubicacion_chat
           WHERE chat_tipo = ? AND conversacion_id = ?
             AND (destinatario_id = ? OR sender_id = ?)
           ORDER BY created_at DESC LIMIT 20""",
        (tipo, conversacion_id, usuario_id, usuario_id),
    ).fetchall()
