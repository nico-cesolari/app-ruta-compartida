# Archivo: backend/test_soporte_capas_compatibilidad.py
"""Verifica que servicios y routers históricos de Soporte deleguen en capas."""

from importlib import import_module

from modulos.soporte.casos_uso import (
    actividad_panel,
    calificaciones_panel,
    catalogos_panel,
    moderacion,
    reservas_panel,
    resumen,
    tickets,
    usuarios_panel,
    viajes_panel,
)
from modulos.soporte.rutas import (
    acceso,
    actividad,
    calificaciones,
    catalogos,
    consultas,
    eventos,
    licencias,
    moderacion as rutas_moderacion,
    pagos,
    paquetes,
    reservas,
    resumen as rutas_resumen,
    tickets as rutas_tickets,
    usuarios,
    viajes,
)


def test_fachadas_de_servicios_historicos_apuntan_a_casos_de_uso() -> None:
    assert import_module("modulos.soporte.servicio_actividad_panel") is actividad_panel
    assert import_module("modulos.soporte.servicio_calificaciones_panel") is calificaciones_panel
    assert import_module("modulos.soporte.servicio_catalogos_panel") is catalogos_panel
    assert import_module("modulos.soporte.servicio_moderacion") is moderacion
    assert import_module("modulos.soporte.servicio_reservas_panel") is reservas_panel
    assert import_module("modulos.soporte.servicio_resumen") is resumen
    assert import_module("modulos.soporte.servicio_tickets") is tickets
    assert import_module("modulos.soporte.servicio_usuarios_panel") is usuarios_panel
    assert import_module("modulos.soporte.servicio_viajes_panel") is viajes_panel


def test_fachadas_de_routers_historicos_apuntan_a_rutas_canonicas() -> None:
    assert import_module("modulos.soporte.router_acceso") is acceso
    assert import_module("modulos.soporte.router_actividad") is actividad
    assert import_module("modulos.soporte.router_calificaciones") is calificaciones
    assert import_module("modulos.soporte.router_catalogos") is catalogos
    assert import_module("modulos.soporte.router_consultas") is consultas
    assert import_module("modulos.soporte.router_eventos") is eventos
    assert import_module("modulos.soporte.router_licencias") is licencias
    assert import_module("modulos.soporte.router_moderacion") is rutas_moderacion
    assert import_module("modulos.soporte.router_pagos") is pagos
    assert import_module("modulos.soporte.router_paquetes") is paquetes
    assert import_module("modulos.soporte.router_reservas") is reservas
    assert import_module("modulos.soporte.router_resumen") is rutas_resumen
    assert import_module("modulos.soporte.router_tickets") is rutas_tickets
    assert import_module("modulos.soporte.router_usuarios") is usuarios
    assert import_module("modulos.soporte.router_viajes") is viajes


def test_api_publica_mantiene_el_router_compuesto() -> None:
    from modulos.soporte.api import router

    assert router is not None
    assert any(
        ruta.path == "/mobile/soporte/tickets" and "POST" in getattr(ruta, "methods", set())
        for ruta in router.routes
    )
