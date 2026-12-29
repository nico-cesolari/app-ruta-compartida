# Archivo: backend/composicion_api.py
"""Raíz de composición HTTP del monolito modular de Ruta Compartida.

Los módulos declaran sus routers; este archivo los reúne en una sola API.
No contiene reglas de negocio ni crea aplicaciones/procesos por dominio.
"""
from __future__ import annotations

from fastapi import APIRouter, FastAPI
from modulos.mochileros.rutas.router import crear_router as crear_router_mochileros
from modulos.identidad.api import obtener_usuario_actual
from modulos.identidad.rutas.autenticacion import crear_router as crear_router_autenticacion
from modulos.identidad.rutas.perfil import crear_router as crear_router_perfil
from modulos.pagos.rutas.metodos import crear_router as crear_router_metodos_pago
from modulos.pagos.rutas.paquetes import crear_router as crear_router_paquetes
from modulos.pagos.rutas.cobro_viaje import crear_router as crear_router_cobro_viaje
from modulos.pagos.rutas.mercadopago_qr import crear_router as crear_router_mercadopago_qr
from modulos.notificaciones.rutas.router import crear_router as crear_router_notificaciones
from modulos.historial.rutas.router import crear_router as crear_router_historial
from modulos.social.composicion import crear_router as crear_router_social
from modulos.mensajeria.rutas.composicion import crear_router as crear_router_mensajeria
from modulos.viajes.composicion import crear_router as crear_router_viajes
from modulos.observabilidad.router_health import crear_router as crear_router_health
from modulos.viajes.manejadores_http import registrar_manejadores_dominio
from modulos.identidad.adaptadores_http import registrar_manejadores_identidad
from modulos.pagos.adaptadores_http import registrar_manejadores_pagos


def crear_router_api(usuario_actual=None) -> APIRouter:
    """Compone los routers públicos de dominio en una única superficie HTTP."""
    dependencia_usuario = (
        obtener_usuario_actual if usuario_actual is None else usuario_actual
    )
    router = APIRouter()

    @router.get("/", tags=["infraestructura"], name="estado_api")
    def estado_api() -> dict[str, object]:
        """Publica el estado funcional básico conservado por compatibilidad."""
        return {"ok": True, "mensaje": "Servidor funcionando"}

    router.include_router(crear_router_autenticacion())
    router.include_router(crear_router_perfil())
    router.include_router(crear_router_metodos_pago())
    router.include_router(crear_router_paquetes(incluir_webhook=False))
    router.include_router(crear_router_notificaciones(dependencia_usuario))
    router.include_router(crear_router_historial(dependencia_usuario))
    router.include_router(crear_router_viajes(dependencia_usuario))
    router.include_router(crear_router_social(dependencia_usuario))
    router.include_router(crear_router_mensajeria(dependencia_usuario))
    router.include_router(crear_router_cobro_viaje(dependencia_usuario))
    router.include_router(crear_router_mercadopago_qr(dependencia_usuario))
    router.include_router(crear_router_health())
    router.include_router(crear_router_mochileros(dependencia_usuario))
    return router


def registrar_manejadores_api(aplicacion: FastAPI) -> None:
    """Registra en la aplicación los adaptadores HTTP de errores de cada dominio."""
    registrar_manejadores_dominio(aplicacion)
    registrar_manejadores_identidad(aplicacion)
    registrar_manejadores_pagos(aplicacion)
