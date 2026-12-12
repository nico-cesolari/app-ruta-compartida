# Archivo: backend/modulos/viajes/servicios.py
"""Fachada explícita de compatibilidad para contratos históricos de Viajes."""
from modulos.identidad.api import RolesBody
from modulos.mensajeria.api import MensajeBody, ReporteAdjuntoBody

from .modelos import (
    CalificacionBody,
    DecisionMasivaBody,
    EstadoParadaBody,
    EventoBody,
    GestionarAsientosBody,
    ParadaBody,
    PasajeroBody,
    PosicionGPSBody,
    PuntoEncuentroBody,
    SolicitudBody,
    ViajeBody,
)
from .utilidades import (
    METODOS_PAGO_VIAJE,
    ahora_iso,
    estimar_duracion_minutos_viaje,
    normalizar_identidad_externa,
    normalizar_metodos_pago,
    validar_dia,
    validar_fecha,
)
from .asientos import (
    LAYOUT_ASIENTOS_POR_DEFECTO,
    calcular_aspecto_vehiculo,
    clasificar_tipo_vehiculo,
    generar_layout_asientos,
    normalizar_layout_asientos,
)
from .consultas_viajes import obtener_viaje, obtener_viaje_para_envio
from .estado_asientos import estado_asientos
from .estrategias_extremos import validar_extremo
from .normalizacion_pasajeros import normalizar_pasajero
from .politicas_roles import exigir_rol
from .presentadores import presentar_solicitud
from .servicio_actividades import registrar_actividad
from .servicio_bloqueos import exigir_sin_bloqueo

__all__ = [
    "CalificacionBody", "DecisionMasivaBody", "EstadoParadaBody", "EventoBody",
    "GestionarAsientosBody", "MensajeBody", "ParadaBody", "PasajeroBody",
    "PosicionGPSBody", "PuntoEncuentroBody", "ReporteAdjuntoBody", "RolesBody",
    "SolicitudBody", "ViajeBody", "METODOS_PAGO_VIAJE", "ahora_iso",
    "estimar_duracion_minutos_viaje", "normalizar_identidad_externa",
    "normalizar_metodos_pago", "validar_dia", "validar_fecha",
    "LAYOUT_ASIENTOS_POR_DEFECTO", "calcular_aspecto_vehiculo",
    "clasificar_tipo_vehiculo", "generar_layout_asientos",
    "normalizar_layout_asientos", "obtener_viaje", "obtener_viaje_para_envio",
    "estado_asientos", "validar_extremo", "normalizar_pasajero", "exigir_rol",
    "presentar_solicitud", "registrar_actividad", "exigir_sin_bloqueo",
]
