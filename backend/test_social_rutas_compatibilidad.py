# Archivo: backend/test_social_rutas_compatibilidad.py
"""Verifica que las rutas históricas de Social deleguen en rutas canónicas."""

from modulos.social import (
    router as compatibilidad_router,
    router_amistades as compatibilidad_amistades,
    router_bloqueos as compatibilidad_bloqueos,
    router_invitaciones as compatibilidad_invitaciones,
    router_perfiles_publicos as compatibilidad_perfiles,
)
from modulos.social.rutas import (
    amistades,
    bloqueos,
    invitaciones,
    perfiles_publicos,
    router,
)


def test_fachadas_http_historicas_reexportan_las_rutas_canonicas() -> None:
    assert compatibilidad_router.crear_router is router.crear_router
    assert compatibilidad_amistades.crear_router is amistades.crear_router
    assert compatibilidad_bloqueos.crear_router is bloqueos.crear_router
    assert compatibilidad_invitaciones.crear_router is invitaciones.crear_router
    assert compatibilidad_perfiles.crear_router is perfiles_publicos.crear_router
