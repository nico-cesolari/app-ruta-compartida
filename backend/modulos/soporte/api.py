# Archivo: backend/modulos/soporte/api.py
"""API pública y composición del módulo de soporte."""
from modulos.soporte.rutas import (
    acceso as router_acceso,
    actividad as router_actividad,
    catalogos as router_catalogos,
    conductores_seguridad as router_conductores_seguridad,
    consultas as router_consultas,
    diagnostico as router_diagnostico,
    metricas as router_metricas,
    moderacion as router_moderacion,
    solicitudes as router_solicitudes,
    seguridad as router_seguridad,
    tickets as router_tickets,
)
from .auditoria import instalar_auditoria
from .limpieza_cuenta import eliminar_reportes_de_cuenta
from .base import inicializar_tablas_admin, router

__all__ = [
    "router",
    "instalar_auditoria",
    "inicializar_tablas_admin",
    "eliminar_reportes_de_cuenta",
]
