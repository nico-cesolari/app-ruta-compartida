# Archivo: backend/test_paquetes_mutacion_individual.py
"""Regresión: las mutaciones de paquetes no deben recargar el historial completo."""

from __future__ import annotations

from contextlib import contextmanager
from unittest.mock import Mock

from fastapi import APIRouter

from modulos.pagos.casos_uso.paquetes import GestorPaquetes
from modulos.pagos.modelos import PaqueteEstadoBody
from modulos.pagos.rutas.paquetes_operaciones import registrar_rutas_operativas


def _gestor(repositorio):
    @contextmanager
    def abrir_conexion():
        yield object()

    return GestorPaquetes(
        abrir_conexion=abrir_conexion,
        bloquear=lambda _con, _recurso: None,
        repositorio_paquetes=repositorio,
        consultar_roles=lambda _uid: ["pasajero", "conductor"],
        notificar_usuario=lambda *_args, **_kwargs: None,
    )


def test_cancelar_individual_recupera_un_solo_paquete():
    paquete = {"id": "paquete-1", "estado": "cancelado"}
    repositorio = Mock()
    repositorio.cancelar_paquete_en_transaccion.return_value = True
    repositorio.obtener_paquete_presentado.return_value = paquete

    resultado = _gestor(repositorio).cancelar_individual(
        "paquete-1", {"google_id": "pasajero-1"},
    )

    assert resultado == paquete
    repositorio.cancelar_paquete_en_transaccion.assert_called_once()
    repositorio.obtener_paquete_presentado.assert_called_once()
    repositorio.listar_paquetes.assert_not_called()


def test_transicion_individual_recupera_un_solo_envio():
    candidato = {
        "id": "paquete-1",
        "viaje_id": "viaje-1",
        "estado": "pendiente",
        "estado_pago_sena": "pagada",
        "estado_viaje": "publicado",
        "conductor_id": "conductor-1",
        "usuario_id": "pasajero-1",
        "destinatario": "Ana",
    }
    actualizado = {**candidato, "estado": "aceptado"}
    repositorio = Mock()
    repositorio.obtener_paquete_para_conductor.return_value = candidato
    repositorio.actualizar_estado.return_value = True
    repositorio.obtener_paquete_recibido_presentado.return_value = actualizado

    resultado = _gestor(repositorio).cambiar_estado_individual(
        "paquete-1", PaqueteEstadoBody(estado="aceptado"),
        {"google_id": "conductor-1"},
    )

    assert resultado == actualizado
    repositorio.obtener_paquete_recibido_presentado.assert_called_once()
    repositorio.listar_paquetes_recibidos.assert_not_called()


def test_router_expone_mutaciones_individuales_sin_reemplazar_rutas_legacy():
    router = APIRouter()
    gestor = Mock()
    registrar_rutas_operativas(router, gestor)
    contratos = {
        (ruta.path, metodo, ruta.name)
        for ruta in router.routes
        for metodo in getattr(ruta, "methods", set())
    }

    assert (
        "/paquetes/{paquete_id}/estado-individual",
        "POST",
        "cambiar_estado_paquete_individual",
    ) in contratos
    assert (
        "/paquetes/{paquete_id}/cancelar-individual",
        "POST",
        "cancelar_paquete_individual",
    ) in contratos
    assert (
        "/paquetes/{paquete_id}/estado",
        "POST",
        "cambiar_estado_paquete_recibido",
    ) in contratos
    assert (
        "/paquetes/{paquete_id}/cancelar",
        "POST",
        "cancelar_mi_paquete",
    ) in contratos
