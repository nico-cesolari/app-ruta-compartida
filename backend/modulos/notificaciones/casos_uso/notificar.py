# Archivo: backend/modulos/notificaciones/casos_uso/notificar.py
"""Caso de uso de publicación de notificaciones mediante Observer."""
from __future__ import annotations
import uuid
from datetime import datetime, timezone
import sqlite3
from compartido.eventos import EventoDominio, bus_eventos
from modulos.notificaciones.observadores import registrar_observadores

def notificar(
    con: sqlite3.Connection, usuario_id: str, tipo: str, titulo: str,
    cuerpo: str, referencia_tipo: str, referencia_id: str, *,
    enviar_push: bool = True, creado: str | None = None,
) -> None:
    """Publica una intención; los observadores persisten y entregan la notificación."""
    registrar_observadores()
    datos = dict(
        notificacion_id=uuid.uuid4().hex,
        usuario_id=usuario_id,
        tipo=tipo,
        titulo=titulo,
        cuerpo=cuerpo,
        referencia_tipo=referencia_tipo,
        referencia_id=referencia_id,
        creado=creado or datetime.now(timezone.utc).isoformat(),
        enviar_push=enviar_push,
    )
    bus_eventos.publicar(con, EventoDominio("notificacion.solicitada", datos))
