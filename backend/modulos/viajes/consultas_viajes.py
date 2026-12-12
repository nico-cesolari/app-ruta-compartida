# Archivo: backend/modulos/viajes/consultas_viajes.py
"""Casos de uso de consulta y presentación de viajes."""
from __future__ import annotations

import os
import sqlite3
from datetime import datetime
from zoneinfo import ZoneInfo

from fastapi import HTTPException

from compartido.dinero import centavos_o_legacy, desde_centavos
from compartido.moneda import obtener_adaptador
from compartido.persistencia import conexion
from compartido.modo_piloto import modo_piloto_activo
from .estado_asientos import estado_asientos, estados_asientos_lote
from .persistencia.viajes import (
    obtener_detalle_viaje,
    obtener_detalles_viajes,
    obtener_permisos_detalle_viajes,
    obtener_datos_para_envio as _obtener_datos_para_envio,
)
from .presentadores import presentar_fotos_viaje
from .utilidades import estimar_duracion_minutos_viaje, normalizar_metodos_pago


ZONA_HORARIA_ARGENTINA = ZoneInfo("America/Argentina/Cordoba")


def _fecha_local_verificacion(ahora: datetime | None = None) -> str:
    instante = ahora or datetime.now(ZoneInfo("UTC"))
    if instante.tzinfo is None:
        raise ValueError("La fecha de verificación debe incluir zona horaria.")
    return instante.astimezone(ZONA_HORARIA_ARGENTINA).date().isoformat()

def _normalizar_extremos(resultado: dict) -> None:
    resultado["origen"] = resultado.pop("origen_evento_nombre") or resultado["origen"]
    resultado["destino"] = resultado.pop("destino_evento_nombre") or resultado["destino"]

def _normalizar_duracion(resultado: dict) -> None:
    claves = ("origen_latitud", "origen_longitud", "destino_latitud", "destino_longitud")
    coordenadas = [resultado.get(clave) for clave in claves]
    resultado["duracion_minutos"] = estimar_duracion_minutos_viaje(*coordenadas)

def _normalizar_pagos(resultado: dict) -> None:
    resultado["metodos_pago"] = normalizar_metodos_pago(resultado.get("metodos_pago"))
    resultado["metodo_pago"] = resultado["metodos_pago"][0]

def _normalizar_precio_por_asiento(resultado: dict) -> None:
    moneda_codigo = str(
        resultado.get("moneda_precio_codigo") or "ARS"
    ).strip().upper()
    try:
        adaptador = obtener_adaptador(moneda_codigo)
    except ValueError as error:
        raise HTTPException(
            status_code=409,
            detail=f"No está disponible el adapter de la moneda histórica {moneda_codigo} del viaje.",
        ) from error
    centavos = centavos_o_legacy(
        resultado.get("precio_por_asiento_centavos"),
        resultado.get("precio_por_asiento", 0),
        codigo=moneda_codigo,
    )
    resultado["precio_por_asiento"] = desde_centavos(
        centavos, codigo=moneda_codigo,
    )
    resultado["moneda_codigo"] = moneda_codigo
    resultado["moneda_simbolo"] = adaptador.simbolo
    resultado["moneda_decimales"] = adaptador.decimales
    resultado.pop("moneda_precio_codigo", None)
    resultado.pop("precio_por_asiento_centavos", None)


def _normalizar_condiciones(resultado: dict) -> None:
    for campo in ("acepta_paquetes", "acepta_mascotas", "acepta_bebes"):
        resultado[campo] = bool(resultado.get(campo, 0))
    for campo in ("condiciones_mascotas", "condiciones_bebes"):
        resultado[campo] = str(resultado.get(campo) or "")

def _adjuntar_estado_asientos(con: sqlite3.Connection, viaje_id: str, resultado: dict) -> None:
    estado = estado_asientos(
        con, viaje_id, resultado.get("layout_asientos"),
        resultado.get("asientos_totales"), resultado.get("vehiculo_marca_modelo"),
        persistir_reparaciones=False,
    )
    resultado.update(estado)

def _presentar_fila_viaje(con: sqlite3.Connection, fila, estado_asientos_lote_viaje: dict | None = None) -> dict:
    """Enriquece una fila SQL usando la misma conexión de la operación."""
    resultado = dict(fila)
    if (os.getenv("APP_ENV") or "production").strip().lower() not in {"development", "test"}:
        resultado.pop("es_demo", None)
    _normalizar_extremos(resultado)
    _normalizar_duracion(resultado)
    _normalizar_pagos(resultado)
    _normalizar_condiciones(resultado)
    _normalizar_precio_por_asiento(resultado)
    if estado_asientos_lote_viaje is None:
        _adjuntar_estado_asientos(con, str(resultado["id"]), resultado)
    else:
        resultado.update(estado_asientos_lote_viaje)
    return resultado


def obtener_viaje(con: sqlite3.Connection, viaje_id: str) -> dict:
    fila = obtener_detalle_viaje(con, viaje_id, _fecha_local_verificacion())
    if not fila:
        raise HTTPException(status_code=404, detail="Viaje no encontrado.")
    if modo_piloto_activo() and not bool(fila["es_demo"]):
        raise HTTPException(status_code=404, detail="Viaje no encontrado.")
    return _presentar_fila_viaje(con, fila)


def obtener_viajes(con: sqlite3.Connection, viaje_ids: list[str]) -> dict[str, dict]:
    """Presenta hasta 100 viajes consultando sus detalles SQL en un único lote."""
    ids = list(dict.fromkeys(
        str(viaje_id).strip()
        for viaje_id in viaje_ids
        if isinstance(viaje_id, str) and str(viaje_id).strip()
    ))
    if len(ids) > 100:
        raise ValueError("Se pueden consultar hasta 100 viajes por lote.")
    filas = obtener_detalles_viajes(con, ids, _fecha_local_verificacion())
    estados = estados_asientos_lote(con, [dict(fila) for fila in filas])
    return {
        str(fila["id"]): _presentar_fila_viaje(
            con, fila, estados.get(str(fila["id"]), {}),
        )
        for fila in filas
    }



def obtener_viaje_para_envio(con: sqlite3.Connection, viaje_id: str):
    return _obtener_datos_para_envio(con, viaje_id)


# CU-004: Recupera y presenta el detalle consultable de un viaje.
def consultar_viaje(viaje_id: str, usuario_id: str | None = None) -> dict:
    """Autoriza primero, consulta luego y presenta las fotos privadas al final."""
    with conexion() as con:
        if usuario_id is not None:
            permisos = obtener_permisos_detalle_viajes(
                con, usuario_id, [viaje_id],
            )
            if viaje_id not in permisos:
                raise HTTPException(status_code=404, detail="Viaje no encontrado.")
            puede_ver_patente = permisos[viaje_id]
        else:
            puede_ver_patente = True
        resultado = obtener_viaje(con, viaje_id)
        if not puede_ver_patente:
            resultado.pop("vehiculo_patente", None)
    # La firma de Storage ocurre fuera de la transacción de lectura.
    return presentar_fotos_viaje(resultado)
