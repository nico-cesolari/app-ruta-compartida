# Archivo: backend/modulos/viajes/estados_viaje.py
"""Patrón State para las transiciones permitidas del ciclo de vida de un viaje."""
from __future__ import annotations
from fastapi import HTTPException

def _conflicto(detalle: str) -> None:
    raise HTTPException(status_code=409, detail=detalle)

class EstadoViaje:
    """Contrato de estado; cada estado decide qué transiciones admite."""
    valor = "desconocido"

    @classmethod
    def desde(cls, valor: str) -> "EstadoViaje":
        return _ESTADOS.get(valor, EstadoDesconocido(valor))

    def al_finalizar(self) -> "EstadoViaje":
        _conflicto("El estado actual no permite finalizar este viaje.")

    def al_cancelar(self) -> "EstadoViaje":
        _conflicto("El estado actual no permite cancelar este viaje.")

    def ajustar_disponibilidad(self, disponibles: int) -> "EstadoViaje":
        return self

class EstadoPublicado(EstadoViaje):
    valor = "publicado"

    def al_finalizar(self) -> EstadoViaje:
        return EstadoFinalizado()

    def al_cancelar(self) -> EstadoViaje:
        return EstadoCancelado()

    def ajustar_disponibilidad(self, disponibles: int) -> EstadoViaje:
        return EstadoCompleto() if disponibles <= 0 else self

class EstadoCompleto(EstadoViaje):
    valor = "completo"

    def al_finalizar(self) -> EstadoViaje:
        return EstadoFinalizado()

    def al_cancelar(self) -> EstadoViaje:
        return EstadoCancelado()

    def ajustar_disponibilidad(self, disponibles: int) -> EstadoViaje:
        return EstadoPublicado() if disponibles > 0 else self

class EstadoFinalizado(EstadoViaje):
    valor = "finalizado"

    def al_finalizar(self) -> EstadoViaje:
        return self

class EstadoCancelado(EstadoViaje):
    valor = "cancelado"

    def al_cancelar(self) -> EstadoViaje:
        return self

class EstadoDesconocido(EstadoViaje):
    """Mantiene compatibilidad con estados heredados aún no tipificados."""
    def __init__(self, valor: str):
        self.valor = valor

    def al_finalizar(self) -> EstadoViaje:
        return EstadoFinalizado()

    def al_cancelar(self) -> EstadoViaje:
        return EstadoCancelado()

_ESTADOS = {
    "publicado": EstadoPublicado(),
    "completo": EstadoCompleto(),
    "finalizado": EstadoFinalizado(),
    "cancelado": EstadoCancelado(),
}
