# Archivo: backend/modulos/viajes/casos_uso/gestion_asientos.py
"""Caso de uso para bloquear y ocupar plazas de un viaje."""
from __future__ import annotations

import sqlite3
from typing import Any

from compartido.persistencia import conexion, bloquear_recurso
from modulos.identidad.api import exigir_rol
from modulos.viajes.consultas_viajes import obtener_viaje
from modulos.viajes.estado_asientos import (
    estado_asientos, sincronizar_disponibilidad_viaje,
)
from modulos.viajes.estados_viaje import EstadoViaje
from modulos.viajes.modelos import GestionarAsientosBody
from modulos.viajes.persistencia import gestion_asientos as repositorio


class ErrorGestionAsientos(Exception):
    """Error de negocio traducido por el adaptador HTTP."""

    def __init__(self, codigo: str, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje


class GestorGestionAsientos:
    """Controlador del caso de uso de administrar la disponibilidad de asientos."""

    def __init__(
        self, abrir_conexion=None, bloquear=None, autorizar_rol=None,
        repositorio_asientos=None, consultar_estado=None, consultar_viaje=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._bloquear = bloquear or bloquear_recurso
        self._autorizar_rol = autorizar_rol or exigir_rol
        self._repositorio = repositorio_asientos or repositorio
        self._consultar_estado = consultar_estado or estado_asientos
        self._consultar_viaje = consultar_viaje or obtener_viaje

    def ejecutar(
        self, viaje_id: str, body: GestionarAsientosBody, usuario: dict[str, Any]
    ) -> dict[str, Any]:
        conductor_id = usuario["google_id"]
        with self._abrir_conexion() as con:
            # El rol se comprueba antes de bloquear el viaje solicitado por el cliente.
            self._autorizar_rol(con, conductor_id, "conductor")
            self._bloquear(con, f"viaje:{viaje_id}")
            viaje = self._repositorio.obtener_viaje_para_gestion(con, viaje_id, conductor_id)
            _validar_viaje(viaje)
            return self._guardar_cambios(con, viaje_id, body, conductor_id, viaje)

    def _guardar_cambios(self, con, viaje_id, body, conductor_id, viaje):
        estado = self._consultar_estado(con, viaje_id, viaje["layout_asientos"], viaje["asientos_totales"])
        no_disponibles, ocupados = _seleccionar_asientos(body, estado)
        disponibles, estado_viaje = _calcular_disponibilidad(viaje, estado, no_disponibles, ocupados)
        self._repositorio.guardar_estado_asientos(
            con, viaje_id, conductor_id, no_disponibles, ocupados, disponibles, estado_viaje
        )
        sincronizar_disponibilidad_viaje(con, viaje_id)
        return self._consultar_viaje(con, viaje_id)


def actualizar_asientos_viaje(
    viaje_id: str, body: GestionarAsientosBody, usuario: dict[str, Any]
) -> dict[str, Any]:
    """Fachada compatible del caso de uso."""
    return GestorGestionAsientos().ejecutar(viaje_id, body, usuario)


def _validar_viaje(viaje: Any) -> None:
    if not viaje:
        raise ErrorGestionAsientos("no_encontrado", "No se encontró un viaje propio.")
    if viaje["estado"] in ("cancelado", "finalizado"):
        raise ErrorGestionAsientos(
            "conflicto", "No se pueden cambiar los asientos de un viaje finalizado o cancelado."
        )


def _seleccionar_asientos(body: GestionarAsientosBody, estado: dict[str, Any]):
    ids_pasajero = {
        asiento["id"] for asiento in estado["layout_asientos"]
        if asiento.get("rol") == "pasajero"
    }
    no_disponibles = body.asientos_no_disponibles
    ocupados = body.asientos_ocupados_conductor
    _validar_selecciones(no_disponibles, ocupados, ids_pasajero)
    _validar_asientos_reservados(estado, no_disponibles, ocupados)
    return no_disponibles, ocupados


def _validar_selecciones(
    no_disponibles: list[str], ocupados: list[str], ids_pasajero: set[str]
) -> None:
    if any(not isinstance(seat_id, str) or not seat_id.strip()
           for seat_id in [*no_disponibles, *ocupados]):
        raise ErrorGestionAsientos(
            "dato_invalido", "Hay identificadores de asientos vacíos o inválidos."
        )
    if len(set(no_disponibles)) != len(no_disponibles):
        raise ErrorGestionAsientos("dato_invalido", "Hay asientos no disponibles repetidos.")
    if len(set(ocupados)) != len(ocupados):
        raise ErrorGestionAsientos("dato_invalido", "Hay asientos ocupados repetidos.")
    if any(seat_id not in ids_pasajero for seat_id in [*no_disponibles, *ocupados]):
        raise ErrorGestionAsientos(
            "dato_invalido", "Uno de los asientos no pertenece al plano de este vehículo."
        )
    if set(no_disponibles).intersection(ocupados):
        raise ErrorGestionAsientos(
            "dato_invalido", "Un asiento no puede estar ocupado y no disponible a la vez."
        )


def _validar_asientos_reservados(
    estado: dict[str, Any], no_disponibles: list[str], ocupados: list[str]
) -> None:
    reservados = set(estado["asientos_reservados"])
    if reservados.intersection(no_disponibles):
        raise ErrorGestionAsientos(
            "conflicto",
            "No podés bloquear un asiento que ya tiene una solicitud o reserva. Elegí otra plaza.",
        )
    if reservados.intersection(ocupados):
        raise ErrorGestionAsientos(
            "conflicto",
            "No podés marcar como ocupada una plaza que ya está reservada por un pasajero.",
        )


def _calcular_disponibilidad(
    viaje: Any, estado: dict[str, Any], no_disponibles: list[str], ocupados: list[str]
) -> tuple[int, str]:
    # Toda reserva activa bloquea plazas, incluso si todavía está pendiente.
    # asientos_ocupados solo incluye reservas aceptadas y dejaría libres las
    # plazas de solicitudes pendientes al recalcular la disponibilidad.
    reservados = set(estado["asientos_reservados"])
    disponibles = max(
        0, int(viaje["asientos_totales"]) - len(no_disponibles)
        - len(ocupados) - len(reservados),
    )
    nuevo_estado = EstadoViaje.desde(viaje["estado"]).ajustar_disponibilidad(disponibles)
    return disponibles, nuevo_estado.valor
