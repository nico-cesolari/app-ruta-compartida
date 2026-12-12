# Archivo: backend/modulos/soporte/persistencia/actividad.py
"""Persistencia de la auditoría operativa del módulo Soporte."""
from __future__ import annotations

import sqlite3
from typing import Any


def insertar_actividad(
    con: sqlite3.Connection, actividad: dict[str, Any]
) -> None:
    con.execute(
        """INSERT INTO actividad_sistema
           (id, usuario_id, metodo, ruta, accion, estado_http, creado,
            actor_tipo, actor_identificador)
           VALUES (:id, :usuario_id, :metodo, :ruta, :accion, :estado_http, :creado,
                   :actor_tipo, :actor_identificador)""",
        actividad,
    )
