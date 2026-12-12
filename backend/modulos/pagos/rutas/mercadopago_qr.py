# Archivo: backend/modulos/pagos/rutas/mercadopago_qr.py
"""Endpoints OAuth, QR individual y conciliación de órdenes Mercado Pago."""
from __future__ import annotations

import asyncio
import os
from collections.abc import Callable
from typing import Any
from urllib.parse import urlencode

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import RedirectResponse

from modulos.identidad.api import obtener_usuario_actual
from modulos.pagos.casos_uso.mercadopago_qr import (
    ErrorMercadoPagoQr, GestorMercadoPagoQr,
)
from modulos.pagos.proveedores.mercadopago_qr import (
    MercadoPagoQrError, verificar_firma_webhook,
)


def _ejecutar(operacion: Callable[..., Any], *argumentos: Any) -> Any:
    try:
        return operacion(*argumentos)
    except ErrorMercadoPagoQr as error:
        raise HTTPException(status_code=error.codigo, detail=error.mensaje) from error
    except MercadoPagoQrError as error:
        raise HTTPException(status_code=error.codigo, detail=error.mensaje) from error


def crear_router(
    usuario_actual=None,
    gestor_mercadopago_qr: GestorMercadoPagoQr | None = None,
) -> APIRouter:
    router = APIRouter(tags=["pagos · Mercado Pago"])
    dependencia = obtener_usuario_actual if usuario_actual is None else usuario_actual
    gestor = gestor_mercadopago_qr or GestorMercadoPagoQr()

    @router.get("/me/pagos/mercadopago", name="estado_cuenta_mercadopago")
    def estado_cuenta(usuario: dict = Depends(dependencia)):
        return _ejecutar(gestor.estado_conexion, usuario)

    @router.post("/me/pagos/mercadopago/oauth/iniciar", name="iniciar_oauth_mercadopago")
    def iniciar_oauth(usuario: dict = Depends(dependencia)):
        return _ejecutar(gestor.iniciar_conexion, usuario)

    @router.delete("/me/pagos/mercadopago", name="desconectar_mercadopago")
    def desconectar(usuario: dict = Depends(dependencia)):
        return _ejecutar(gestor.desconectar, usuario)

    @router.get("/pagos/mercadopago/oauth/callback", name="callback_oauth_mercadopago")
    def callback_oauth(
        code: str | None = None,
        state: str | None = None,
        error: str | None = None,
    ):
        destino = "rutacompartida://pagos/mercadopago"
        try:
            _ejecutar(gestor.finalizar_conexion, code, state, error)
            return RedirectResponse(
                destino + "?" + urlencode({"estado": "conectado"}),
                status_code=303,
            )
        except HTTPException:
            return RedirectResponse(
                destino + "?" + urlencode({"estado": "error"}),
                status_code=303,
            )

    @router.post(
        "/viajes/{viaje_id}/cobros/{pasajero_id}/qr",
        name="crear_qr_individual_mercadopago",
    )
    def crear_qr(
        viaje_id: str,
        pasajero_id: str,
        usuario: dict = Depends(dependencia),
    ):
        return _ejecutar(gestor.crear_qr_por_asiento, viaje_id, pasajero_id, usuario)

    @router.get("/me/pagos/qr/{pago_id}", name="consultar_estado_qr_mercadopago")
    def consultar_pago(
        pago_id: str,
        usuario: dict = Depends(dependencia),
    ):
        return _ejecutar(gestor.obtener_estado_pago, pago_id, usuario)

    @router.get(
        "/me/pagos/comprobantes/{comprobante_id}",
        name="consultar_comprobante_pago",
    )
    def consultar_comprobante(
        comprobante_id: str,
        usuario: dict = Depends(dependencia),
    ):
        return _ejecutar(gestor.obtener_comprobante_pago, comprobante_id, usuario)

    @router.get("/me/pagos/movimientos", name="listar_movimientos_pago_usuario")
    def listar_movimientos(usuario: dict = Depends(dependencia)):
        return _ejecutar(gestor.listar_movimientos, usuario)

    @router.get("/viajes/{viaje_id}/pagos-qr", name="listar_qr_viaje")
    def listar_qr_viaje(
        viaje_id: str,
        usuario: dict = Depends(dependencia),
    ):
        return _ejecutar(gestor.listar_pagos_viaje, viaje_id, usuario)

    @router.post("/pagos/mercadopago/webhook", name="webhook_qr_mercadopago")
    async def webhook(request: Request):
        try:
            cuerpo = await request.json()
        except Exception:
            cuerpo = {}
        if not isinstance(cuerpo, dict):
            cuerpo = {}
        data_id = str(request.query_params.get("data.id") or "").strip()
        secreto = (os.getenv("MERCADOPAGO_WEBHOOK_SECRET") or "").strip()
        if not secreto:
            raise HTTPException(
                status_code=503,
                detail="El secreto de firma de webhooks de Mercado Pago no está configurado.",
            )
        firma = request.headers.get("x-signature", "")
        request_id = request.headers.get("x-request-id", "")
        if not verificar_firma_webhook(firma, request_id, data_id, secreto):
            raise HTTPException(
                status_code=401,
                detail="La firma de la notificación de Mercado Pago no es válida.",
            )
        return await asyncio.to_thread(
            _ejecutar, gestor.conciliar_notificacion, data_id, cuerpo,
        )

    return router
