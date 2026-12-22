# Archivo: backend/test_soporte_persistencia_compatibilidad.py
"""Verifica las fachadas históricas de persistencia de Soporte."""

from modulos.soporte import repositorio_tickets as compatibilidad_tickets
import modulos.soporte.persistencia.actividad as compatibilidad_actividad
import modulos.soporte.persistencia.actividad_panel as compatibilidad_actividad_panel
import modulos.soporte.persistencia.calificaciones as compatibilidad_calificaciones
import modulos.soporte.persistencia.catalogos_panel as compatibilidad_catalogos
import modulos.soporte.persistencia.moderacion as compatibilidad_moderacion
import modulos.soporte.persistencia.reservas_panel as compatibilidad_reservas
import modulos.soporte.persistencia.resumen as compatibilidad_resumen
import modulos.soporte.persistencia.usuarios_panel as compatibilidad_usuarios
import modulos.soporte.persistencia.viajes_panel as compatibilidad_viajes
from modulos.soporte.persistencia import (
    actividad,
    actividad_panel,
    calificaciones,
    catalogos_panel,
    moderacion,
    reservas_panel,
    resumen,
    tickets,
    usuarios_panel,
    viajes_panel,
)


def test_fachadas_historicas_reexportan_la_persistencia_canonica() -> None:
    assert compatibilidad_actividad.insertar_actividad is actividad.insertar_actividad
    assert compatibilidad_actividad_panel.listar_actividad is actividad_panel.listar_actividad
    assert compatibilidad_actividad_panel.listar_notificaciones is actividad_panel.listar_notificaciones
    assert compatibilidad_calificaciones.listar_calificaciones is calificaciones.listar_calificaciones
    assert compatibilidad_catalogos.listar_eventos is catalogos_panel.listar_eventos
    assert compatibilidad_catalogos.listar_licencias is catalogos_panel.listar_licencias
    assert compatibilidad_catalogos.listar_metodos_pago is catalogos_panel.listar_metodos_pago
    assert compatibilidad_catalogos.listar_paquetes is catalogos_panel.listar_paquetes
    assert compatibilidad_moderacion.listar_reportes is moderacion.listar_reportes
    assert compatibilidad_moderacion.guardar_revision is moderacion.guardar_revision
    assert compatibilidad_reservas.listar_reservas is reservas_panel.listar_reservas
    assert compatibilidad_resumen.obtener_metricas is resumen.obtener_metricas
    assert compatibilidad_tickets.insertar_ticket is tickets.insertar_ticket
    assert compatibilidad_tickets.actualizar_ticket is tickets.actualizar_ticket
    assert compatibilidad_tickets.listar_historial_ticket is tickets.listar_historial_ticket
    assert compatibilidad_usuarios.listar_usuarios is usuarios_panel.listar_usuarios
    assert compatibilidad_viajes.listar_viajes is viajes_panel.listar_viajes
