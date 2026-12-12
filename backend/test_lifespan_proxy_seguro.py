# Archivo: backend/test_lifespan_proxy_seguro.py
"""La API valida proxies confiables antes de iniciar recursos."""
from __future__ import annotations

import asyncio

import lifespan


def test_lifespan_valida_proxies_antes_de_iniciar_workers(monkeypatch) -> None:
    eventos = []

    monkeypatch.setattr(
        lifespan, "validar_configuracion_proxy",
        lambda: eventos.append("validar_proxies"),
    )
    monkeypatch.setattr(
        lifespan, "iniciar_worker_solicitudes",
        lambda: eventos.append("iniciar_telemetria"),
    )

    async def iniciar_pubsub():
        eventos.append("iniciar_pubsub")
        return "pubsub"

    async def detener_pubsub(_tarea):
        eventos.append("detener_pubsub")

    monkeypatch.setattr(lifespan, "iniciar_pubsub_chat", iniciar_pubsub)
    monkeypatch.setattr(lifespan, "detener_pubsub_chat", detener_pubsub)
    monkeypatch.setattr(
        lifespan, "detener_worker_solicitudes",
        lambda: eventos.append("detener_telemetria"),
    )

    async def ejecutar():
        async with lifespan.lifespan_aplicacion(None):
            eventos.append("api_disponible")

    asyncio.run(ejecutar())

    assert eventos == [
        "validar_proxies",
        "iniciar_telemetria",
        "iniciar_pubsub",
        "api_disponible",
        "detener_telemetria",
        "detener_pubsub",
    ]
