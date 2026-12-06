# Archivo: backend/main.py
# Responsabilidad: Fachada de compatibilidad para la API del backend.
"""Fachada de compatibilidad de la API principal.

La composición canónica vive en composicion_api.py. Este módulo mantiene una
instancia histórica de FastAPI y nombres importables por pruebas y consumidores
anteriores; el arranque productivo utiliza app.py directamente.
"""
from __future__ import annotations

from fastapi import FastAPI

import correo
import db
import viajes as viajes_api
import chat_ubicaciones

from modulos.identidad.api import obtener_usuario_actual
from modulos.identidad.rutas.autenticacion import crear_router as crear_router_autenticacion
from modulos.identidad.rutas.perfil import crear_router as crear_router_perfil
from modulos.pagos.rutas.metodos import crear_router as crear_router_metodos_pago
from modulos.pagos.rutas.paquetes import crear_router as crear_router_paquetes
from modulos.pagos.rutas.cobro_viaje import crear_router as crear_router_cobro_viaje
from modulos.notificaciones.rutas.router import crear_router as crear_router_notificaciones
from modulos.historial.rutas.router import crear_router as crear_router_historial
from modulos.social.composicion import crear_router as crear_router_social
from modulos.mensajeria.rutas.composicion import crear_router as crear_router_mensajeria
from lifespan import lifespan_aplicacion
from modulos.observabilidad.router_health import crear_router as crear_router_health
from modulos.observabilidad.middleware_request_id import MiddlewareRequestId
from modulos.viajes.manejadores_http import registrar_manejadores_dominio
from modulos.identidad.adaptadores_http import registrar_manejadores_identidad
from modulos.pagos.adaptadores_http import registrar_manejadores_pagos
from composicion_api import crear_router_api, registrar_manejadores_api

app = FastAPI(title="Ruta Compartida - API", lifespan=lifespan_aplicacion)
registrar_manejadores_api(app)
app.add_middleware(MiddlewareRequestId)

app.include_router(crear_router_api())

# Reexportaciones de compatibilidad: pruebas y consumidores históricos todavía
# importan main.db, main.correo, main.viajes_api y main.obtener_usuario_actual.
