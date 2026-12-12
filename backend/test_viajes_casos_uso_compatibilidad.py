# Archivo: backend/test_viajes_casos_uso_compatibilidad.py
"""Verifica que los servicios históricos sean alias de los casos de uso actuales."""

from __future__ import annotations

from importlib import import_module


ALIAS_SERVICIOS = {
    "actividades": "servicio_actividades",
    "bloqueos": "servicio_bloqueos",
    "busqueda_viajes": "servicio_busqueda_viajes",
    "calificaciones": "servicio_calificaciones",
    "estado_viaje": "servicio_estado_viaje",
    "eventos": "servicio_eventos",
    "gestion_asientos": "servicio_gestion_asientos",
    "paradas": "servicio_paradas",
    "pasajeros_guardados": "servicio_pasajeros_guardados",
    "publicacion": "servicio_publicacion",
    "roles": "servicio_roles",
    "seguimiento": "servicio_seguimiento",
    "solicitudes": "servicio_solicitudes",
    "solicitudes_creacion": "servicio_solicitudes_creacion",
}


def test_servicios_historicos_son_alias_de_los_casos_de_uso() -> None:
    """Conserva imports y monkeypatch históricos sin duplicar implementaciones."""
    for caso_uso, servicio_historico in ALIAS_SERVICIOS.items():
        implementacion = import_module(f"modulos.viajes.casos_uso.{caso_uso}")
        compatibilidad = import_module(f"modulos.viajes.{servicio_historico}")
        assert compatibilidad is implementacion, servicio_historico


def test_fachada_servicios_reexporta_modelos_de_mensajeria() -> None:
    """Mantiene los modelos de chat publicados históricamente por Viajes."""
    viajes = import_module("modulos.viajes.servicios")
    mensajeria = import_module("modulos.mensajeria.modelos")

    assert viajes.MensajeBody is mensajeria.MensajeBody
    assert viajes.ReporteAdjuntoBody is mensajeria.ReporteAdjuntoBody
    assert "MensajeBody" in viajes.__all__
    assert "ReporteAdjuntoBody" in viajes.__all__

