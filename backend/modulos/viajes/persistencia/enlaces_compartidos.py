# Archivo: backend/modulos/viajes/persistencia/enlaces_compartidos.py
"""Persistencia de códigos cortos para compartir viajes sin exponer IDs internos."""
from __future__ import annotations

import secrets
import string
from datetime import datetime, timezone

from compartido.persistencia import bloquear_recurso


_ALFABETO_CODIGOS = string.ascii_uppercase + string.digits
_LONGITUD_CODIGO = 8


def obtener_o_crear_codigo_compartido(con, viaje_id: str) -> str:
    """Devuelve un código estable por viaje; serializa las altas concurrentes."""
    identificador = str(viaje_id).strip()
    if not identificador:
        raise ValueError("El identificador del viaje no es válido.")

    bloquear_recurso(con, f"enlace-compartir-viaje:{identificador}")
    existente = con.execute(
        "SELECT codigo FROM enlaces_compartidos_viajes WHERE viaje_id = ?",
        (identificador,),
    ).fetchone()
    if existente:
        return str(existente["codigo"])

    creado = datetime.now(timezone.utc).isoformat()
    for _ in range(12):
        codigo = "".join(
            secrets.choice(_ALFABETO_CODIGOS)
            for _ in range(_LONGITUD_CODIGO)
        )
        con.execute(
            """INSERT INTO enlaces_compartidos_viajes (codigo, viaje_id, creado)
               VALUES (?, ?, ?)
               ON CONFLICT DO NOTHING""",
            (codigo, identificador, creado),
        )
        guardado = con.execute(
            "SELECT codigo FROM enlaces_compartidos_viajes WHERE viaje_id = ?",
            (identificador,),
        ).fetchone()
        if guardado:
            return str(guardado["codigo"])

    raise RuntimeError("No se pudo reservar un código corto único para el viaje.")


def obtener_viaje_id_por_codigo(con, codigo: str) -> str | None:
    """Resuelve un código de ocho caracteres sin devolver datos del viaje."""
    valor = str(codigo).strip().upper()
    if len(valor) != _LONGITUD_CODIGO or any(caracter not in _ALFABETO_CODIGOS for caracter in valor):
        return None
    fila = con.execute(
        "SELECT viaje_id FROM enlaces_compartidos_viajes WHERE codigo = ?",
        (valor,),
    ).fetchone()
    return str(fila["viaje_id"]) if fila else None
