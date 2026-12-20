# Archivo: backend/modulos/viajes/presentadores.py
"""Transformaciones de filas SQL a contratos públicos de Viajes."""
from __future__ import annotations
import json
import os

def _leer_json(valor: object) -> object:
    if not isinstance(valor, str):
        return valor
    try:
        return json.loads(valor)
    except (TypeError, ValueError):
        return []

def _normalizar_flags(resultado: dict) -> None:
    for campo in ("viaja_con_mascota", "viaja_con_bebe", "confirmo_condiciones_bebe"):
        resultado[campo] = bool(resultado.get(campo, 0))

def _normalizar_cantidades(resultado: dict) -> None:
    for campo in ("cantidad_mascotas", "cantidad_bebes"):
        resultado[campo] = int(resultado.get(campo) or 0)

def _normalizar_detalles(resultado: dict) -> None:
    for campo in ("detalle_mascotas", "detalle_bebes", "detalle_motivo_viaje"):
        resultado[campo] = str(resultado.get(campo) or "")

def presentar_solicitud(fila) -> dict:
    resultado = dict(fila)
    if (os.getenv("APP_ENV") or "production").strip().lower() not in {"development", "test"}:
        resultado.pop("es_demo", None)
    resultado["asientos_ids"] = _leer_json(resultado.get("asientos_ids")) or []
    resultado["propuesta_asientos_ids"] = (
        _leer_json(resultado.get("propuesta_asientos_ids")) or []
    )
    resultado["pasajeros"] = _leer_json(resultado.get("pasajeros_json")) or []
    resultado["aviso_cercania_disponible"] = (
        resultado.get("punto_encuentro_latitud") is not None
        and resultado.get("punto_encuentro_longitud") is not None
    )
    _normalizar_flags(resultado)
    _normalizar_cantidades(resultado)
    _normalizar_detalles(resultado)
    return resultado


def presentar_fotos_viajes(
    viajes: list[dict], presentar_imagenes=None,
) -> list[dict]:
    """Firma en lote las imágenes privadas de una colección de viajes."""
    resultados = [dict(viaje) for viaje in viajes]
    rutas = list(dict.fromkeys(
        valor
        for viaje in resultados
        for campo in ("conductor_foto", "vehiculo_foto")
        for valor in [viaje.get(campo)]
        if isinstance(valor, str) and valor
    ))
    if not rutas:
        return resultados

    presentar = presentar_imagenes
    if presentar is None:
        from modulos.identidad.api import presentar_imagenes_id
        presentar = presentar_imagenes_id
    urls = presentar(rutas)

    if not isinstance(urls, dict):
        raise TypeError("El firmador de imágenes debe devolver un mapa de rutas y URLs.")
    for viaje in resultados:
        for campo in ("conductor_foto", "vehiculo_foto"):
            ruta = viaje.get(campo)
            if ruta in urls:
                viaje[campo] = urls[ruta]
    return resultados


def presentar_fotos_viaje(viaje: dict, presentar_foto=None) -> dict:
    """Firma las fotos privadas de un viaje manteniendo compatibilidad de inyección."""
    resultado = dict(viaje)
    if presentar_foto is not None:
        for campo in ("conductor_foto", "vehiculo_foto"):
            if resultado.get(campo):
                resultado[campo] = presentar_foto(resultado[campo])
        return resultado
    return presentar_fotos_viajes([resultado])[0]
