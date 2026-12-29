# Archivo: backend/modulos/mensajeria/api.py
"""Contrato público de los servicios de mensajería y adjuntos."""
from modulos.mensajeria.casos_uso.adjuntos import (
    guardar_adjuntos_chat,
    registrar_reporte_adjunto,
)
from modulos.mensajeria.casos_uso.ubicaciones import finalizar_sesiones_de_viaje
from modulos.mensajeria.casos_uso.conversaciones import asegurar_conversacion_viaje
from .persistencia.conversaciones import (
    insertar_conversacion_viaje,
    obtener_conversacion_viaje,
)
from .modelos import MensajeBody, ReporteAdjuntoBody
from .limpieza_cuenta import (
    eliminar_datos_de_cuenta,
    eliminar_reportes_de_cuenta,
    obtener_objetos_de_cuenta,
)

__all__ = [
    "MensajeBody",
    "ReporteAdjuntoBody",
    "guardar_adjuntos_chat",
    "registrar_reporte_adjunto",
    "finalizar_sesiones_de_viaje",
    "asegurar_conversacion_viaje",
    "insertar_conversacion_viaje",
    "obtener_conversacion_viaje",
    "eliminar_datos_de_cuenta",
    "eliminar_reportes_de_cuenta",
    "obtener_objetos_de_cuenta",
]
