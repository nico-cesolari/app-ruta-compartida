# Archivo: backend/test_autorizacion_antes_bloqueos.py
"""Regresión: los permisos deben validarse antes de bloquear recursos."""
from __future__ import annotations

from contextlib import nullcontext

import pytest

from modulos.viajes.casos_uso.gestion_asientos import GestorGestionAsientos
from modulos.viajes.casos_uso.solicitudes import GestorDecisionSolicitudes
from modulos.viajes.modelos import DecisionMasivaBody, GestionarAsientosBody


def _denegar_rol(eventos):
    """Registra la autorización y rechaza la operación como haría identidad."""
    def denegar(con, usuario_id, rol):
        eventos.append(("autorizar", usuario_id, rol))
        raise PermissionError("Rol insuficiente")

    return denegar


def test_decisiones_masivas_autorizan_antes_de_bloquear_solicitudes():
    eventos = []
    gestor = GestorDecisionSolicitudes(
        abrir_conexion=lambda: nullcontext(object()),
        bloquear=lambda con, recurso: eventos.append(("bloquear", recurso)),
        autorizar_rol=_denegar_rol(eventos),
        bloquear_viajes=lambda con, ids: eventos.append(("bloquear_viajes", tuple(ids))),
    )

    body = DecisionMasivaBody(solicitud_ids=["solicitud-ajena"], accion="rechazar")
    with pytest.raises(PermissionError, match="Rol insuficiente"):
        gestor.ejecutar(body, {"google_id": "pasajero"})

    assert eventos == [("autorizar", "pasajero", "conductor")]


def test_gestion_de_asientos_autoriza_antes_de_bloquear_el_viaje():
    eventos = []
    gestor = GestorGestionAsientos(
        abrir_conexion=lambda: nullcontext(object()),
        bloquear=lambda con, recurso: eventos.append(("bloquear", recurso)),
        autorizar_rol=_denegar_rol(eventos),
    )

    with pytest.raises(PermissionError, match="Rol insuficiente"):
        gestor.ejecutar(
            "viaje-ajeno", GestionarAsientosBody(), {"google_id": "pasajero"}
        )

    assert eventos == [("autorizar", "pasajero", "conductor")]
