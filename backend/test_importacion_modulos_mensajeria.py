# Archivo: backend/test_importacion_modulos_mensajeria.py
"""Evita regresiones de imports en todos los submódulos de Mensajería."""
from __future__ import annotations

import importlib
import pkgutil
from typing import get_type_hints

from fastapi import APIRouter, WebSocket

from modulos.mensajeria.casos_uso.websocket import ConexionWebSocket


def test_todos_los_modulos_de_mensajeria_se_pueden_importar(monkeypatch) -> None:
    monkeypatch.setenv(
        "JWT_SECRET",
        "test-only-jwt-secret-not-for-production-0123456789-abcdef",
    )
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "cliente-pruebas")

    paquete = importlib.import_module("modulos.mensajeria")
    nombres = sorted(
        modulo.name
        for modulo in pkgutil.walk_packages(
            paquete.__path__,
            prefix=paquete.__name__ + ".",
        )
    )
    assert nombres, "No se encontraron módulos para verificar."

    fallos = []
    for nombre in nombres:
        try:
            importlib.import_module(nombre)
        except ImportError as error:
            fallos.append(f"{nombre}: {type(error).__name__}: {error}")

    assert not fallos, "Hay módulos de Mensajería que no importan:\n" + "\n".join(fallos)


def test_facades_de_router_exponen_un_apirouter_y_su_compositor(monkeypatch) -> None:
    monkeypatch.setenv(
        "JWT_SECRET",
        "test-only-jwt-secret-not-for-production-0123456789-abcdef",
    )
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "cliente-pruebas")

    facades = (
        "router",
        "router_websocket",
        "router_amigos",
        "router_viajes",
        "router_adjuntos",
        "composicion",
    )
    for nombre in facades:
        modulo = importlib.import_module(f"modulos.mensajeria.{nombre}")
        assert isinstance(modulo.router, APIRouter), nombre
        assert callable(modulo.crear_router), nombre


def test_anotaciones_de_websocket_resuelven_tipos_de_transporte() -> None:
    modulo = importlib.import_module("modulos.mensajeria.casos_uso.websocket")

    for funcion in (
        modulo._mantener_conexion,
        modulo._autenticar_usuario,
        modulo._procesar_eventos,
        modulo._revalidar_sesion_websocket,
        modulo._procesar_evento,
    ):
        anotaciones = get_type_hints(funcion)
        assert anotaciones["websocket"] in {WebSocket, ConexionWebSocket}

