# Archivo: backend/modulos/pagos/rutas/metodos.py
"""Adaptador HTTP de la configuración de métodos de pago y cobro."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from modulos.identidad.api import obtener_usuario_actual
from modulos.pagos.modelos import MetodoPagoBody
from modulos.pagos.casos_uso.metodos_pago import ErrorMetodoPago, GestorMetodosPago


def _ejecutar(operacion: Callable[..., Any], *argumentos: Any) -> Any:
    try:
        return operacion(*argumentos)
    except ErrorMetodoPago as error:
        raise HTTPException(status_code=error.codigo, detail=error.mensaje) from error


def _endpoint_listar(gestor: GestorMetodosPago):
    def listar_pagos(
        finalidad: str = "pago", usuario: dict = Depends(obtener_usuario_actual)
    ):
        return _ejecutar(gestor.listar, usuario, finalidad)
    return listar_pagos


def _endpoint_agregar(gestor: GestorMetodosPago):
    def agregar_pago(
        body: MetodoPagoBody, usuario: dict = Depends(obtener_usuario_actual)
    ):
        return _ejecutar(gestor.agregar, body, usuario)
    return agregar_pago


def _endpoint_principal(gestor: GestorMetodosPago):
    def pago_principal(
        metodo_id: str, finalidad: str = "pago",
        usuario: dict = Depends(obtener_usuario_actual),
    ):
        return _ejecutar(gestor.marcar_principal, metodo_id, finalidad, usuario)
    return pago_principal


def _endpoint_eliminar(gestor: GestorMetodosPago):
    def borrar_pago(
        metodo_id: str, finalidad: str = "pago",
        usuario: dict = Depends(obtener_usuario_actual),
    ):
        return _ejecutar(gestor.eliminar, metodo_id, finalidad, usuario)
    return borrar_pago


def _rutas(gestor: GestorMetodosPago):
    return [
        ("/me/metodos-pago", _endpoint_listar(gestor), ["GET"], "listar_pagos", None),
        ("/me/metodos-pago", _endpoint_agregar(gestor), ["POST"], "agregar_pago", 201),
        ("/me/metodos-pago/{metodo_id}/principal", _endpoint_principal(gestor), ["POST"], "pago_principal", None),
        ("/me/metodos-pago/{metodo_id}", _endpoint_eliminar(gestor), ["DELETE"], "borrar_pago", None),
    ]


def crear_router(gestor_metodos_pago: GestorMetodosPago | None = None) -> APIRouter:
    router = APIRouter(tags=["pagos"])
    gestor = gestor_metodos_pago or GestorMetodosPago()
    for path, endpoint, methods, nombre, status in _rutas(gestor):
        router.add_api_route(path, endpoint, methods=methods, name=nombre, status_code=status)
    return router
