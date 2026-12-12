# Archivo: backend/test_viajes_rutas_compatibilidad.py
"""Verifica que los routers históricos sean alias de las rutas canónicas."""

from __future__ import annotations

from importlib import import_module


ALIAS_RUTAS = {
    "busqueda_viajes": "router_busqueda_viajes",
    "calificaciones": "router_calificaciones",
    "cobro_qr": "router_cobro_qr",
    "detalle": "router_detalle",
    "estado_viaje": "router_estado_viaje",
    "eventos": "router_eventos",
    "gestion_asientos": "router_gestion_asientos",
    "paradas": "router_paradas",
    "pasajeros_guardados": "router_pasajeros_guardados",
    "publicacion": "router_publicacion",
    "reservas": "router_reservas",
    "roles": "router_roles",
    "seguimiento": "router_seguimiento",
    "seguimiento_http": "router_seguimiento_http",
    "seguimiento_websocket": "router_seguimiento_websocket",
    "solicitudes": "router_solicitudes",
    "solicitudes_creacion": "router_solicitudes_creacion",
    "solicitudes_gestion": "router_solicitudes_gestion",
}


def test_routers_historicos_son_alias_de_rutas_canonicas() -> None:
    """Conserva imports y monkeypatch antiguos sin duplicar adaptadores HTTP."""
    for ruta, alias_historico in ALIAS_RUTAS.items():
        implementacion = import_module(f"modulos.viajes.rutas.{ruta}")
        compatibilidad = import_module(f"modulos.viajes.{alias_historico}")
        assert compatibilidad is implementacion, alias_historico
