# Archivo: backend/modulos/pagos/modelos.py
# ¿Para qué sirve? Define los contratos y límites de entrada para pagos y paquetes.
# ¿Qué hace? Valida los datos recibidos por la API, incluido el peso máximo de los envíos.

"""Modelos de entrada de métodos de pago, paquetes y estados de envío."""
from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field

# Define el límite único de peso para las solicitudes de envío.
MAX_PESO_PAQUETE_KG = 50

class MetodoPagoBody(BaseModel):
    tipo: str = Field(pattern="^(tarjeta|mercadopago|transferencia|efectivo)$")
    titular: str = Field(min_length=1, max_length=80)
    ultimos4: str = Field(pattern=r"^\d{4}$")
    marca: str | None = Field(default=None, max_length=30)
    finalidad: str = Field(default="pago", pattern="^(pago|cobro)$")
    referencia: str | None = Field(default=None, max_length=2048)



class PaqueteBody(BaseModel):
    viaje_id: str = Field(min_length=1, max_length=64)
    viaje_resumen: str = Field(min_length=1, max_length=200)
    descripcion: str = Field(min_length=3, max_length=300)
    tamano: str = Field(pattern="^(chico|mediano|grande)$")
    peso_kg: float = Field(gt=0, le=MAX_PESO_PAQUETE_KG)
    destinatario: str = Field(min_length=2, max_length=80)
    telefono_dest: str = Field(min_length=6, max_length=30)
    metodo_pago_sena: str = Field(pattern="^mercadopago$")



class PaqueteEstadoBody(BaseModel):
    estado: str = Field(pattern="^(aceptado|entregado)$")


