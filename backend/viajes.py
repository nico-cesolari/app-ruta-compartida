# Archivo: backend/viajes.py
# Responsabilidad: Compatibilidad pública del módulo de viajes.
# Diseño: Fachada de composición; las rutas canónicas viven bajo modulos/viajes/rutas.
# Las funciones auxiliares se reexportan para conservar imports históricos del backend.
"""Fachada de compatibilidad del dominio de viajes compartidos.

Los adaptadores HTTP/WebSocket se implementan en modulos/viajes/rutas/; los nombres
router_*.py se mantienen como aliases de compatibilidad. Los casos de uso,
modelos, persistencia y reglas de dominio viven en sus paquetes especializados.
"""
from modulos.viajes.composicion import crear_router
from modulos.viajes.utilidades import (
    METODOS_PAGO_VIAJE,
    normalizar_metodos_pago,
    normalizar_identidad_externa,
    estimar_duracion_minutos_viaje,
    ahora_iso,
    validar_fecha,
    validar_dia,
)
from modulos.viajes.asientos import (
    LAYOUT_ASIENTOS_POR_DEFECTO,
    clasificar_tipo_vehiculo,
    calcular_aspecto_vehiculo,
    generar_layout_asientos,
    normalizar_layout_asientos,
)

__all__ = [
    "crear_router",
    "METODOS_PAGO_VIAJE",
    "normalizar_metodos_pago",
    "normalizar_identidad_externa",
    "estimar_duracion_minutos_viaje",
    "ahora_iso",
    "validar_fecha",
    "validar_dia",
    "LAYOUT_ASIENTOS_POR_DEFECTO",
    "clasificar_tipo_vehiculo",
    "calcular_aspecto_vehiculo",
    "generar_layout_asientos",
    "normalizar_layout_asientos",
]
