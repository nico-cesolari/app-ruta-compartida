# Archivo: backend/test_notificaciones_persistencia_compatibilidad.py
"""Verifica las fachadas históricas de persistencia de Notificaciones."""

from modulos.notificaciones import (
    repositorio as compatibilidad_bandeja,
    repositorio_outbox as compatibilidad_outbox,
)
from modulos.notificaciones.persistencia import bandeja, outbox


def test_fachada_de_bandeja_reexporta_persistencia_canonica() -> None:
    assert compatibilidad_bandeja.insertar is bandeja.insertar
    assert compatibilidad_bandeja.iterar_actividades is bandeja.iterar_actividades
    assert compatibilidad_bandeja.guardar_token is bandeja.guardar_token
    assert compatibilidad_bandeja.eliminar_token is bandeja.eliminar_token
    assert compatibilidad_bandeja.listar_notificaciones is bandeja.listar_notificaciones
    assert compatibilidad_bandeja.marcar_todas_leidas is bandeja.marcar_todas_leidas
    assert compatibilidad_bandeja.marcar_leida is bandeja.marcar_leida
    assert compatibilidad_bandeja.eliminar_todas is bandeja.eliminar_todas
    assert compatibilidad_bandeja.eliminar_una is bandeja.eliminar_una
    assert compatibilidad_bandeja.limpiar_historial is bandeja.limpiar_historial
    assert compatibilidad_bandeja.eliminar_actividades is bandeja.eliminar_actividades


def test_fachada_outbox_reexporta_persistencia_canonica() -> None:
    assert compatibilidad_outbox.MAX_INTENTOS == outbox.MAX_INTENTOS
    assert compatibilidad_outbox.encolar is outbox.encolar
    assert compatibilidad_outbox.reclamar_siguiente is outbox.reclamar_siguiente
    assert compatibilidad_outbox.marcar_enviada is outbox.marcar_enviada
    assert compatibilidad_outbox.registrar_fallo is outbox.registrar_fallo
