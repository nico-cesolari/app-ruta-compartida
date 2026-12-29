# Archivo: backend/test_notificaciones_capas_compatibilidad.py
"""Verifica las fachadas históricas de rutas y casos de uso de Notificaciones."""

from modulos.notificaciones import (
    api,
    router as compatibilidad_router,
    servicio_bandeja as compatibilidad_bandeja,
)
import modulos.notificaciones.casos_uso.notificar as compatibilidad_publicacion
from modulos.notificaciones.casos_uso import bandeja, notificar
from modulos.notificaciones.rutas import router


def test_fachadas_historicas_delegan_en_capas_canonicas() -> None:
    assert compatibilidad_router.crear_router is router.crear_router
    assert compatibilidad_publicacion.notificar is notificar.notificar
    assert api.notificar is notificar.notificar

    assert compatibilidad_bandeja.registrar_push_token is bandeja.registrar_push_token
    assert compatibilidad_bandeja.dar_de_baja_push_token is bandeja.dar_de_baja_push_token
    assert compatibilidad_bandeja.listar_notificaciones is bandeja.listar_notificaciones
    assert compatibilidad_bandeja.marcar_todas_leidas is bandeja.marcar_todas_leidas
    assert compatibilidad_bandeja.marcar_leida is bandeja.marcar_leida
    assert compatibilidad_bandeja.eliminar_todas is bandeja.eliminar_todas
    assert compatibilidad_bandeja.eliminar_una is bandeja.eliminar_una
    assert compatibilidad_bandeja.listar_actividades is bandeja.listar_actividades
    assert compatibilidad_bandeja.eliminar_actividades is bandeja.eliminar_actividades
