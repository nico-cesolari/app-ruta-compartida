# Archivo: backend/test_fachadas_compatibilidad.py
"""Pruebas de importación de las fachadas de compatibilidad del backend."""
from __future__ import annotations

from importlib import import_module

import pytest


FACHADAS = (
    ("modulos.soporte.router_acceso", "modulos.soporte.rutas.acceso"),
    ("modulos.soporte.router_actividad", "modulos.soporte.rutas.actividad"),
    ("modulos.soporte.router_calificaciones", "modulos.soporte.rutas.calificaciones"),
    ("modulos.soporte.router_catalogos", "modulos.soporte.rutas.catalogos"),
    ("modulos.soporte.router_consultas", "modulos.soporte.rutas.consultas"),
    ("modulos.soporte.router_eventos", "modulos.soporte.rutas.eventos"),
    ("modulos.soporte.router_licencias", "modulos.soporte.rutas.licencias"),
    ("modulos.soporte.router_moderacion", "modulos.soporte.rutas.moderacion"),
    ("modulos.soporte.router_pagos", "modulos.soporte.rutas.pagos"),
    ("modulos.soporte.router_paquetes", "modulos.soporte.rutas.paquetes"),
    ("modulos.soporte.router_reservas", "modulos.soporte.rutas.reservas"),
    ("modulos.soporte.router_resumen", "modulos.soporte.rutas.resumen"),
    ("modulos.soporte.router_tickets", "modulos.soporte.rutas.tickets"),
    ("modulos.soporte.router_usuarios", "modulos.soporte.rutas.usuarios"),
    ("modulos.soporte.router_viajes", "modulos.soporte.rutas.viajes"),
    ("modulos.soporte.servicio_actividad_panel", "modulos.soporte.casos_uso.actividad_panel"),
    ("modulos.soporte.servicio_calificaciones_panel", "modulos.soporte.casos_uso.calificaciones_panel"),
    ("modulos.soporte.servicio_catalogos_panel", "modulos.soporte.casos_uso.catalogos_panel"),
    ("modulos.soporte.servicio_moderacion", "modulos.soporte.casos_uso.moderacion"),
    ("modulos.soporte.servicio_reservas_panel", "modulos.soporte.casos_uso.reservas_panel"),
    ("modulos.soporte.servicio_resumen", "modulos.soporte.casos_uso.resumen"),
    ("modulos.soporte.servicio_tickets", "modulos.soporte.casos_uso.tickets"),
    ("modulos.soporte.servicio_usuarios_panel", "modulos.soporte.casos_uso.usuarios_panel"),
    ("modulos.soporte.servicio_viajes_panel", "modulos.soporte.casos_uso.viajes_panel"),
    ("modulos.pagos.router_checkout_paquetes", "modulos.pagos.rutas.checkout_paquetes"),
    ("modulos.pagos.router_cobro_viaje", "modulos.pagos.rutas.cobro_viaje"),
    ("modulos.pagos.router_metodos", "modulos.pagos.rutas.metodos"),
    ("modulos.pagos.router_paquetes", "modulos.pagos.rutas.paquetes"),
    ("modulos.pagos.router_paquetes_operaciones", "modulos.pagos.rutas.paquetes_operaciones"),
    ("modulos.pagos.servicio_checkout_paquetes", "modulos.pagos.casos_uso.checkout_paquetes"),
    ("modulos.pagos.servicio_cobros_viaje", "modulos.pagos.casos_uso.cobros_viaje"),
    ("modulos.pagos.servicio_metodos_pago", "modulos.pagos.casos_uso.metodos_pago"),
    ("modulos.pagos.servicio_paquetes", "modulos.pagos.casos_uso.paquetes"),
    ("modulos.identidad.servicio_analisis_licencia", "modulos.identidad.integraciones.analisis_licencia"),
    ("modulos.identidad.servicio_autenticacion_correo", "modulos.identidad.casos_uso.autenticacion_correo"),
    ("modulos.identidad.servicio_eliminacion_cuenta", "modulos.identidad.casos_uso.eliminacion_cuenta"),
    ("modulos.identidad.servicio_licencias", "modulos.identidad.politicas.licencias"),
    ("modulos.identidad.servicio_oauth", "modulos.identidad.casos_uso.oauth"),
    ("modulos.identidad.servicio_perfil", "modulos.identidad.casos_uso.perfil"),
)


@pytest.mark.parametrize(("fachada", "implementacion"), FACHADAS)
def test_fachada_es_alias_del_modulo_de_implementacion(
    fachada: str, implementacion: str,
) -> None:
    modulo_real = import_module(implementacion)
    modulo_compatibilidad = import_module(fachada)

    assert modulo_compatibilidad is modulo_real
