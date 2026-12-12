# Archivo: backend/modulos/viajes/casos_uso/pasajeros_guardados.py
"""Casos de uso de la libreta de pasajeros guardados."""
from __future__ import annotations

import uuid
from typing import Any

from compartido.persistencia import conexion
from modulos.viajes.utilidades import ahora_iso
from modulos.viajes.normalizacion_pasajeros import normalizar_pasajero
from modulos.viajes.modelos import PasajeroBody
from modulos.viajes.persistencia import pasajeros_guardados as repositorio


class ErrorPasajeroGuardado(Exception):
    """Error de negocio del ciclo de vida del pasajero guardado."""


class GestorPasajerosGuardados:
    """Controlador GRASP de la libreta de pasajeros del usuario."""

    def __init__(
        self, abrir_conexion=None, repositorio_pasajeros=None,
        normalizar=None, reloj=None, generar_id=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_pasajeros or repositorio
        self._normalizar = normalizar or normalizar_pasajero
        self._reloj = reloj or ahora_iso
        self._generar_id = generar_id or (lambda: uuid.uuid4().hex)

    def listar(self, usuario: dict[str, Any]) -> dict[str, list[dict[str, Any]]]:
        with self._abrir_conexion() as con:
            filas = self._repositorio.listar_pasajeros(con, usuario["google_id"])
        return {"pasajeros": [dict(fila) for fila in filas]}

    def guardar(self, body: PasajeroBody, usuario: dict[str, Any]) -> dict[str, Any]:
        propietario_id = usuario["google_id"]
        with self._abrir_conexion() as con:
            datos = self._normalizar(con, propietario_id, body)
            existente = _buscar_existente(con, propietario_id, datos, self._repositorio)
            if existente:
                return _actualizar_existente(
                    con, existente["id"], propietario_id, datos,
                    self._repositorio, self._reloj,
                )
            return _insertar_nuevo(
                con, propietario_id, datos, self._repositorio,
                self._reloj, self._generar_id,
            )

    def eliminar(self, pasajero_id: str, usuario: dict[str, Any]) -> dict[str, bool]:
        with self._abrir_conexion() as con:
            eliminado = self._repositorio.eliminar_pasajero(
                con, pasajero_id, usuario["google_id"],
            )
        if not eliminado:
            raise ErrorPasajeroGuardado("Pasajero guardado no encontrado.")
        return {"ok": True}


def listar_pasajeros_guardados(
    usuario: dict[str, Any],
) -> dict[str, list[dict[str, Any]]]:
    """Fachada compatible de consulta de la libreta."""
    return GestorPasajerosGuardados().listar(usuario)


def guardar_pasajero_guardado(
    body: PasajeroBody, usuario: dict[str, Any],
) -> dict[str, Any]:
    """Fachada compatible de alta o actualización de un pasajero."""
    return GestorPasajerosGuardados().guardar(body, usuario)


def _buscar_existente(
    con, propietario_id: str, datos: dict[str, Any], destino=None,
):
    origen = repositorio if destino is None else destino
    if datos["usuario_id"]:
        return origen.buscar_por_usuario(con, propietario_id, datos["usuario_id"])
    return origen.buscar_invitado(
        con, propietario_id, datos["nombre"], datos["apellido"],
    )


def _actualizar_existente(
    con, pasajero_id: str, propietario_id: str, datos,
    destino=None, reloj=None,
):
    origen = repositorio if destino is None else destino
    ahora = ahora_iso if reloj is None else reloj
    actualizado = ahora()
    actualizador = (
        origen.actualizar_registrado if datos["usuario_id"]
        else origen.actualizar_invitado
    )
    actualizador(con, pasajero_id, propietario_id, datos, actualizado)
    return dict(origen.obtener_pasajero(con, pasajero_id))


def _insertar_nuevo(
    con, propietario_id: str, datos, destino=None, reloj=None, generar_id=None,
):
    origen = repositorio if destino is None else destino
    ahora = ahora_iso if reloj is None else reloj
    crear_id = (lambda: uuid.uuid4().hex) if generar_id is None else generar_id
    pasajero_id = crear_id()
    origen.insertar_pasajero(con, pasajero_id, propietario_id, datos, ahora())
    return dict(origen.obtener_pasajero(con, pasajero_id))


def eliminar_pasajero_guardado(
    pasajero_id: str, usuario: dict[str, Any],
) -> dict[str, bool]:
    """Fachada compatible del caso de uso de eliminación."""
    return GestorPasajerosGuardados().eliminar(pasajero_id, usuario)
