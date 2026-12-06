# Archivo: backend/test_reglas_paquetes.py
# ¿Para qué sirve? Verifica el límite de peso permitido para solicitar paquetes.
# ¿Qué hace? Comprueba que el contrato del backend acepte hasta 50 kg y rechace pesos superiores.

import pytest
from fastapi import APIRouter
from pydantic import ValidationError

from modulos.pagos.modelos import MAX_PESO_PAQUETE_KG, PaqueteBody
from modulos.pagos.router_paquetes_operaciones import registrar_rutas_operativas


# Construye una solicitud válida y permite variar únicamente el peso.
def solicitud_paquete(peso: float) -> dict:
    return {
        "viaje_id": "viaje-1",
        "viaje_resumen": "Origen → Destino",
        "descripcion": "Caja de libros",
        "tamano": "mediano",
        "peso_kg": peso,
        "destinatario": "Persona receptora",
        "telefono_dest": "3515551234",
        "metodo_pago_sena": "mercadopago",
    }


def test_el_limite_publicado_es_el_mismo_que_usa_el_contrato():
    assert MAX_PESO_PAQUETE_KG == 50
    assert PaqueteBody(**solicitud_paquete(50)).peso_kg == 50


def test_el_backend_rechaza_pesos_superiores_al_limite():
    with pytest.raises(ValidationError):
        PaqueteBody(**solicitud_paquete(50.1))


def test_la_configuracion_publica_el_mismo_limite_que_valida_el_backend():
    router = APIRouter()
    registrar_rutas_operativas(router)
    ruta = next(
        ruta for ruta in router.routes
        if getattr(ruta, "path", None) == "/paquetes/configuracion"
    )

    # La configuración es pública; no requiere identidad autenticada.
    configuracion = ruta.endpoint()

    assert configuracion["peso_maximo_kg"] == MAX_PESO_PAQUETE_KG
