# Archivo: backend/test_identidad_rutas_compatibilidad.py
"""Verifica que los imports históricos de rutas de Identidad sigan vigentes."""

from importlib import import_module

from modulos.identidad.rutas import autenticacion, correo, oauth, perfil


def test_fachadas_historicas_apuntan_a_las_rutas_canonicas() -> None:
    assert import_module("modulos.identidad.router_autenticacion") is autenticacion
    assert import_module("modulos.identidad.router_correo") is correo
    assert import_module("modulos.identidad.router_oauth") is oauth
    assert import_module("modulos.identidad.router_perfil") is perfil


def test_composicion_de_autenticacion_conserva_las_rutas_oauth_y_correo() -> None:
    from modulos.identidad.rutas.autenticacion import crear_router

    router = crear_router()
    contratos = {
        (ruta.path, metodo)
        for ruta in router.routes
        for metodo in getattr(ruta, "methods", set())
    }
    esperadas = {
        ("/auth/google", "POST"),
        ("/auth/apple", "POST"),
        ("/auth/register", "POST"),
        ("/auth/register/confirmar", "POST"),
        ("/auth/register/reenviar", "POST"),
        ("/auth/password/recovery", "POST"),
        ("/auth/password/reset", "POST"),
        ("/auth/login", "POST"),
        ("/auth/logout", "POST"),
        ("/auth/refresh", "POST"),
        ("/auth/refresh/revoke", "POST"),
    }
    assert esperadas <= contratos
