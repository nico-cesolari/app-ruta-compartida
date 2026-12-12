# Archivo: backend/modulos/viajes/api.py
"""Contrato público compartido del módulo Viajes."""
from .errores import ErrorReglaViaje
from .casos_uso.actividades import registrar_actividad
from .casos_uso.eventos import ErrorEvento, moderar_evento
from .casos_uso.bloqueos import exigir_sin_bloqueo
from .consultas_viajes import obtener_viaje, obtener_viaje_para_envio
from .estado_asientos import estado_asientos
from .estrategias_extremos import validar_extremo
from .normalizacion_pasajeros import normalizar_pasajero
from modulos.identidad.api import exigir_rol
from .presentadores import presentar_solicitud
from .utilidades import (
    METODOS_PAGO_VIAJE,
    normalizar_metodos_pago,
    normalizar_identidad_externa,
    estimar_duracion_minutos_viaje,
    ahora_iso,
    validar_fecha,
    validar_dia,
)
from .persistencia.solicitudes import eliminar_cerradas_de_pasajero
from .persistencia.cobros import (
    obtener_viaje_para_cobro,
    obtener_solicitud_aceptada_para_cobro,
)
from .asientos import (
    LAYOUT_ASIENTOS_POR_DEFECTO,
    clasificar_tipo_vehiculo,
    calcular_aspecto_vehiculo,
    generar_layout_asientos,
    normalizar_layout_asientos,
)
from .limpieza_cuenta import eliminar_datos_de_cuenta

__all__ = [
    "ErrorReglaViaje",
    "registrar_actividad",
    "moderar_evento",
    "ErrorEvento",
    "eliminar_solicitudes_cerradas",
    "exigir_sin_bloqueo",
    "exigir_rol",
    "estado_asientos",
    "presentar_solicitud",
    "obtener_viaje",
    "obtener_viaje_para_envio",
    "normalizar_pasajero",
    "validar_extremo",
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
    "eliminar_datos_de_cuenta",
]


def eliminar_solicitudes_cerradas(con, pasajero_id: str) -> int:
    """Expone la limpieza de solicitudes sin divulgar detalles de persistencia."""
    return eliminar_cerradas_de_pasajero(con, pasajero_id)
