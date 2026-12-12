# Archivo: backend/modulos/pagos/rutas/paquetes.py
"""Fachada HTTP de paquetes: compone operaciones y cobros sin duplicar rutas."""
from fastapi import APIRouter

from .paquetes_operaciones import registrar_rutas_operativas
from .checkout_paquetes import registrar_rutas_de_cobro


def crear_router(*, incluir_webhook: bool = True) -> APIRouter:
    router = APIRouter(tags=["pagos"])
    registrar_rutas_operativas(router)
    registrar_rutas_de_cobro(router, incluir_webhook=incluir_webhook)
    return router
