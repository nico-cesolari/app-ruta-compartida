# Archivo: backend/modulos/pagos/rutas/checkout_paquetes.py
"""Adaptadores HTTP de checkout, webhook y consulta de señas de paquetes."""
from __future__ import annotations

import asyncio
from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request

from modulos.identidad.api import obtener_usuario_actual
from modulos.pagos.casos_uso.checkout_paquetes import (
    ErrorCheckoutPaquete, GestorCheckoutPaquetes, consultar_estado_sena,
    crear_checkout_sena, procesar_webhook,
)


def _ejecutar(operacion: Callable[..., Any], *argumentos: Any) -> Any:
    try:
        return operacion(*argumentos)
    except ErrorCheckoutPaquete as error:
        raise HTTPException(status_code=error.codigo, detail=error.mensaje) from error


def crear_checkout_sena_paquete(
    paquete_id: str, usuario: dict = Depends(obtener_usuario_actual)
):
    return _ejecutar(crear_checkout_sena, paquete_id, usuario)


async def webhook_mercadopago(request: Request):
    try:
        body = await request.json()
    except Exception:
        body = {}
    if not isinstance(body, dict):
        body = {}
    return await asyncio.to_thread(
        _ejecutar,
        procesar_webhook,
        request.headers.get("x-signature", ""),
        request.headers.get("x-request-id", ""),
        request.query_params.get("data.id", "").lower(),
        body,
    )


def consultar_estado_sena_paquete(
    paquete_id: str, usuario: dict = Depends(obtener_usuario_actual)
):
    return _ejecutar(consultar_estado_sena, paquete_id, usuario)


def _crear_endpoints(gestor: GestorCheckoutPaquetes):
    def crear(paquete_id: str, usuario: dict = Depends(obtener_usuario_actual)):
        return _ejecutar(gestor.crear_checkout, paquete_id, usuario)

    async def webhook(request: Request):
        try:
            body = await request.json()
        except Exception:
            body = {}
        if not isinstance(body, dict):
            body = {}
        argumentos = _datos_webhook(request, body)
        return await asyncio.to_thread(
            _ejecutar, gestor.procesar_webhook, *argumentos,
        )

    def consultar(paquete_id: str, usuario: dict = Depends(obtener_usuario_actual)):
        return _ejecutar(gestor.consultar_estado, paquete_id, usuario)

    return crear, webhook, consultar


def _datos_webhook(request: Request, body: dict[str, Any]):
    return (
        request.headers.get("x-signature", ""),
        request.headers.get("x-request-id", ""),
        request.query_params.get("data.id", "").lower(),
        body,
    )


def registrar_rutas_de_cobro(
    router: APIRouter, *, incluir_webhook: bool = True,
    gestor_checkout: GestorCheckoutPaquetes | None = None,
) -> None:
    gestor = gestor_checkout or GestorCheckoutPaquetes()
    crear, webhook, consultar = _crear_endpoints(gestor)
    router.add_api_route(
        "/paquetes/{paquete_id}/checkout", crear,
        methods=["POST"], name="crear_checkout_sena_paquete",
    )
    if incluir_webhook:
        router.add_api_route(
            "/webhooks/mercadopago", webhook,
            methods=["POST"], name="webhook_mercadopago",
        )
    router.add_api_route(
        "/paquetes/{paquete_id}/estado-sena", consultar,
        methods=["GET"], name="consultar_estado_sena_paquete",
    )
