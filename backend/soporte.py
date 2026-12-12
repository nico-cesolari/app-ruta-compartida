# Archivo: backend/soporte.py
"""Compatibilidad de importación para el panel administrativo.

Los endpoints viven en modulos.soporte y se agrupan por responsabilidad.
Este módulo conserva el punto de entrada histórico usado por app.py.
"""
from modulos.soporte.api import instalar_auditoria, router
from modulos.soporte import (
    router_acceso,
    router_tickets,
    router_consultas,
    router_moderacion,
    router_actividad,
    router_catalogos,
)

# Reexportar handlers principales para conservar imports históricos.
iniciar_sesion_admin = router_acceso.iniciar_sesion_admin
pagina_soporte = router_acceso.pagina_soporte
crear_ticket = router_tickets.crear_ticket
listar_tickets = router_tickets.listar_tickets
actualizar_ticket = router_tickets.actualizar_ticket
admin_overview = router_consultas.admin_overview
admin_usuarios = router_consultas.admin_usuarios
admin_viajes = router_consultas.admin_viajes
admin_reservas = router_consultas.admin_reservas
admin_reportes = router_moderacion.admin_reportes
actualizar_revision_reporte = router_moderacion.actualizar_revision_reporte
admin_actividad = router_actividad.admin_actividad
admin_notificaciones = router_actividad.admin_notificaciones
admin_paquetes = router_catalogos.admin_paquetes
admin_eventos = router_catalogos.admin_eventos
admin_licencias = router_catalogos.admin_licencias
admin_pagos = router_catalogos.admin_pagos
admin_calificaciones = router_catalogos.admin_calificaciones

__all__ = ["router", "instalar_auditoria"]
