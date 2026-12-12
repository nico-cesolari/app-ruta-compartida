# Archivo: backend/modulos/notificaciones/observadores.py
"""Observadores de notificaciones: bandeja y outbox transaccional."""
from __future__ import annotations

import push

from compartido.eventos import EventoDominio, bus_eventos
from .persistencia import bandeja as repositorio
from .persistencia import outbox as repositorio_outbox


def guardar_en_bandeja(con, evento: EventoDominio) -> None:
    """Persiste la notificación visible dentro de la transacción de negocio."""
    datos = evento.datos
    campos = (
        "notificacion_id", "usuario_id", "tipo", "titulo", "cuerpo",
        "referencia_tipo", "referencia_id", "creado",
    )
    repositorio.insertar(con, **{campo: datos[campo] for campo in campos})


def guardar_en_outbox(con, evento: EventoDominio) -> None:
    """Encola el push en la misma transacción que la notificación visible."""
    datos = evento.datos
    if (
        not datos["enviar_push"]
        or not push.push_remoto_habilitado()
        or not datos["titulo"]
        or not datos["cuerpo"]
    ):
        return
    if datos["referencia_tipo"] in {"mensaje", "amigo_mensaje"}:
        duplicada = con.execute(
            """SELECT 1 FROM notificaciones
               WHERE usuario_id = ? AND referencia_tipo = ? AND referencia_id = ?
                 AND id <> ? LIMIT 1""",
            (
                datos["usuario_id"], datos["referencia_tipo"],
                datos["referencia_id"], datos["notificacion_id"],
            ),
        ).fetchone()
        if duplicada:
            return
    metadata = {
        campo: datos[campo]
        for campo in ("tipo", "referencia_tipo", "referencia_id")
    }
    repositorio_outbox.encolar(
        con,
        evento_id=datos["notificacion_id"],
        usuario_id=datos["usuario_id"],
        titulo=datos["titulo"],
        cuerpo=datos["cuerpo"],
        datos=metadata,
        creada_en=datos["creado"],
    )


def registrar_observadores() -> None:
    """Registra una sola vez los observadores de persistencia."""
    bus_eventos.suscribir("notificacion.solicitada", guardar_en_bandeja)
    bus_eventos.suscribir("notificacion.solicitada", guardar_en_outbox)
