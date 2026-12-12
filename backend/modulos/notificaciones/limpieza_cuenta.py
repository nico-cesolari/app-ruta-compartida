# Archivo: backend/modulos/notificaciones/limpieza_cuenta.py
"""Limpieza de tokens y notificaciones vinculados a una cuenta."""
from __future__ import annotations

import sqlite3

SQL_NOTIFICACIONES_UBICACION_SESIONES = """DELETE FROM notificaciones
    WHERE referencia_tipo = 'ubicacion_chat' AND referencia_id IN (
        SELECT id FROM sesiones_ubicacion_chat WHERE sender_id = ? OR destinatario_id = ?
    )"""
SQL_NOTIFICACIONES_UBICACION_MENSAJES = """DELETE FROM notificaciones
    WHERE referencia_tipo = 'ubicacion_chat' AND referencia_id IN (
        SELECT id FROM ubicaciones_chat_mensajes
        WHERE autor_id = ?
          OR (chat_tipo = 'viaje' AND conversacion_id IN (
              SELECT id FROM conversaciones WHERE pasajero_id = ? OR conductor_id = ?
                OR viaje_id IN (SELECT id FROM viajes WHERE conductor_id = ?)))
          OR (chat_tipo = 'amigo' AND conversacion_id IN (
              SELECT id FROM conversaciones_amigos WHERE usuario_1_id = ? OR usuario_2_id = ?))
    )"""
SQL_NOTIFICACIONES_RECURSOS = """DELETE FROM notificaciones
    WHERE referencia_id IN (SELECT id FROM viajes WHERE conductor_id = ?)
       OR referencia_id IN (
          SELECT id FROM solicitudes_reserva WHERE pasajero_id = ?
             OR viaje_id IN (SELECT id FROM viajes WHERE conductor_id = ?))
       OR referencia_id IN (
          SELECT id FROM paquetes WHERE usuario_id = ?
             OR viaje_id IN (SELECT id FROM viajes WHERE conductor_id = ?))
       OR referencia_id IN (SELECT id FROM eventos WHERE creador_id = ?)"""


def eliminar_referencias_de_cuenta(con: sqlite3.Connection, usuario_id: str) -> None:
    _eliminar_tokens(con, usuario_id)
    _eliminar_outbox(con, usuario_id)
    _eliminar_notificaciones_ubicacion(con, usuario_id)
    _eliminar_notificaciones_recursos(con, usuario_id)
    con.execute("DELETE FROM notificaciones WHERE usuario_id = ?", (usuario_id,))
    # La actividad es información personal del perfil, no un comprobante contable.
    con.execute("DELETE FROM actividades_usuario WHERE usuario_id = ?", (usuario_id,))


def _eliminar_tokens(con: sqlite3.Connection, usuario_id: str) -> None:
    con.execute("DELETE FROM tokens_push WHERE usuario_id = ?", (usuario_id,))


def _eliminar_outbox(con: sqlite3.Connection, usuario_id: str) -> None:
    """Purga payloads push y destinos de una cuenta que se está eliminando.

    No depende de que SQLite tenga habilitadas las FK con ON DELETE CASCADE:
    elimina primero las tablas hijas y después el evento. Los eventos que esta
    misma baja genere para notificar a otros usuarios permanecen intactos.
    """
    eventos_usuario = """SELECT id FROM notificaciones_outbox WHERE usuario_id = ?"""
    con.execute(
        f"""DELETE FROM notificaciones_outbox_dispositivos
            WHERE evento_id IN ({eventos_usuario})""",
        (usuario_id,),
    )
    con.execute(
        f"""DELETE FROM notificaciones_outbox_destinos
            WHERE evento_id IN ({eventos_usuario})""",
        (usuario_id,),
    )
    con.execute(
        "DELETE FROM notificaciones_outbox WHERE usuario_id = ?",
        (usuario_id,),
    )


def _eliminar_outbox_por_eventos(con, eventos: list[str]) -> None:
    """Elimina payloads y destinos push de un conjunto acotado de eventos."""
    identificadores = list(dict.fromkeys(str(evento) for evento in eventos if evento))
    for inicio in range(0, len(identificadores), 200):
        lote = identificadores[inicio:inicio + 200]
        marcadores = ",".join("?" for _ in lote)
        parametros = tuple(lote)
        con.execute(
            f"""DELETE FROM notificaciones_outbox_dispositivos
                WHERE evento_id IN ({marcadores})""",
            parametros,
        )
        con.execute(
            f"""DELETE FROM notificaciones_outbox_destinos
                WHERE evento_id IN ({marcadores})""",
            parametros,
        )
        con.execute(
            f"""DELETE FROM notificaciones_outbox
                WHERE id IN ({marcadores})""",
            parametros,
        )


def _eliminar_notificacion_y_outbox(
    con, consulta_delete: str, parametros: tuple,
) -> None:
    """Elimina la notificación y su push asociado usando el ID transaccional común."""
    consulta_ids = consulta_delete.replace(
        "DELETE FROM notificaciones", "SELECT id FROM notificaciones", 1,
    )
    filas = con.execute(consulta_ids, parametros).fetchall()
    _eliminar_outbox_por_eventos(con, [fila["id"] for fila in filas])
    con.execute(consulta_delete, parametros)


def _eliminar_notificaciones_ubicacion(
    con: sqlite3.Connection, usuario_id: str
) -> None:
    _eliminar_notificacion_y_outbox(
        con, SQL_NOTIFICACIONES_UBICACION_SESIONES, (usuario_id, usuario_id),
    )
    _eliminar_notificacion_y_outbox(
        con, SQL_NOTIFICACIONES_UBICACION_MENSAJES, (usuario_id,) * 6,
    )


def eliminar_notificaciones_de_recursos(
    con: sqlite3.Connection, usuario_id: str
) -> None:
    _eliminar_notificacion_y_outbox(
        con, SQL_NOTIFICACIONES_RECURSOS, (usuario_id,) * 6,
    )


def _eliminar_notificaciones_recursos(
    con: sqlite3.Connection, usuario_id: str
) -> None:
    eliminar_notificaciones_de_recursos(con, usuario_id)
