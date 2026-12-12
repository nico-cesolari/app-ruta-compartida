# Archivo: backend/modulos/viajes/casos_uso/paradas.py
"""Casos de uso para listar, agregar, completar y eliminar paradas."""
from __future__ import annotations

import uuid
from typing import Any

from compartido.persistencia import conexion, bloquear_recurso
from modulos.notificaciones.api import notificar
from modulos.viajes.utilidades import ahora_iso
from modulos.identidad.api import exigir_rol
from modulos.viajes.casos_uso.actividades import registrar_actividad
from modulos.viajes.modelos import EstadoParadaBody, ParadaBody
from modulos.viajes.persistencia import paradas as repositorio


class ErrorParada(Exception):
    """Error de acceso, estado o existencia de una parada."""

    def __init__(self, codigo: int, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje


class GestorParadas:
    """Controlador de aplicación para las operaciones del agregado de paradas."""

    def __init__(
        self, abrir_conexion=None, repositorio_paradas=None, bloquear=None,
        autorizar_rol=None, notificar_usuario=None, registrar_evento=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_paradas or repositorio
        self._bloquear = bloquear or bloquear_recurso
        self._autorizar_rol = autorizar_rol or exigir_rol
        self._notificar = notificar_usuario or notificar
        self._registrar = registrar_evento or registrar_actividad

    def listar(self, viaje_id: str, usuario: dict[str, Any]) -> dict[str, list[dict[str, Any]]]:
        uid = usuario["google_id"]
        with self._abrir_conexion() as con:
            viaje = _exigir_viaje(con, viaje_id, self._repositorio)
            _validar_acceso_lectura(con, viaje, viaje_id, uid, self._repositorio)
            filas = self._repositorio.listar_paradas(con, viaje_id)
        return {"paradas": [dict(fila) for fila in filas]}

    def agregar(self, viaje_id: str, body: ParadaBody, usuario: dict[str, Any]) -> dict[str, Any]:
        uid, nombre = usuario["google_id"], body.nombre.strip()
        with self._abrir_conexion() as con:
            self._bloquear(con, f"viaje:{viaje_id}")
            self._autorizar_rol(con, uid, "conductor")
            viaje = _exigir_viaje(con, viaje_id, self._repositorio)
            _validar_propietario(viaje, uid)
            _validar_viaje_abierto(con, viaje_id, viaje, self._repositorio)
            datos = _datos_parada(con, viaje_id, uid, nombre, body, self._repositorio)
            self._repositorio.insertar_parada(con, datos)
            _registrar_alta_y_notificar(con, viaje, datos, self._repositorio, self._registrar, self._notificar)
            fila = self._repositorio.obtener_parada(con, viaje_id, datos["id"])
        return dict(fila)

    def actualizar_estado(
        self, viaje_id: str, parada_id: str, body: EstadoParadaBody, usuario: dict[str, Any]
    ) -> dict[str, Any]:
        uid = usuario["google_id"]
        with self._abrir_conexion() as con:
            self._bloquear(con, f"viaje:{viaje_id}")
            self._autorizar_rol(con, uid, "conductor")
            viaje = _exigir_viaje_gestion(con, viaje_id, uid, self._repositorio)
            parada = _exigir_parada(con, viaje_id, parada_id, self._repositorio)
            _validar_actualizacion(con, viaje_id, viaje, body.estado, self._repositorio)
            return self._guardar_estado(con, viaje_id, parada_id, uid, parada, body.estado)

    def _guardar_estado(self, con, viaje_id, parada_id, uid, parada, estado):
        self._repositorio.actualizar_estado(con, parada_id, estado, ahora_iso())
        _registrar_actualizacion(con, uid, parada, estado, self._registrar)
        return dict(self._repositorio.obtener_parada(con, viaje_id, parada_id))

    def eliminar(self, viaje_id: str, parada_id: str, usuario: dict[str, Any]) -> dict[str, bool]:
        uid = usuario["google_id"]
        with self._abrir_conexion() as con:
            self._bloquear(con, f"viaje:{viaje_id}")
            self._autorizar_rol(con, uid, "conductor")
            viaje = _exigir_viaje_gestion(con, viaje_id, uid, self._repositorio)
            parada = _exigir_parada(con, viaje_id, parada_id, self._repositorio)
            _validar_eliminacion(viaje, parada)
            self._repositorio.eliminar_parada(con, parada_id)
            self._repositorio.reordenar_paradas(con, viaje_id, parada["orden"])
            _registrar_eliminacion(con, uid, parada, self._registrar)
        return {"ok": True}


def listar_paradas(viaje_id: str, usuario: dict[str, Any]) -> dict[str, list[dict[str, Any]]]:
    """Fachada compatible del caso de uso de consulta."""
    return GestorParadas().listar(viaje_id, usuario)


def _exigir_viaje(con, viaje_id: str, repositorio_paradas=None):
    destino = repositorio if repositorio_paradas is None else repositorio_paradas
    viaje = destino.obtener_viaje(con, viaje_id)
    if not viaje:
        raise ErrorParada(404, "Viaje no encontrado.")
    return viaje


def _validar_acceso_lectura(con, viaje, viaje_id: str, uid: str, repositorio_paradas=None) -> None:
    destino = repositorio if repositorio_paradas is None else repositorio_paradas
    if viaje["conductor_id"] == uid:
        return
    if not destino.tiene_reserva_aceptada(con, viaje_id, uid):
        raise ErrorParada(
            403, "Solo el conductor y los pasajeros con reserva confirmada pueden ver las paradas."
        )


def agregar_parada(
    viaje_id: str, body: ParadaBody, usuario: dict[str, Any]
) -> dict[str, Any]:
    """Fachada compatible del caso de uso de alta."""
    return GestorParadas().agregar(viaje_id, body, usuario)


def _validar_propietario(viaje, uid: str) -> None:
    if viaje["conductor_id"] != uid:
        raise ErrorParada(404, "No se encontró un viaje propio.")


def _validar_viaje_abierto(con, viaje_id: str, viaje, repositorio_paradas=None) -> None:
    destino = repositorio if repositorio_paradas is None else repositorio_paradas
    seguimiento = destino.obtener_seguimiento(con, viaje_id)
    if viaje["estado"] in ("cancelado", "finalizado") or (
        seguimiento and seguimiento["finalizado"]
    ):
        raise ErrorParada(
            409, "No podés agregar paradas a un viaje finalizado o cancelado."
        )


def _datos_parada(
    con, viaje_id: str, uid: str, nombre: str, body: ParadaBody, repositorio_paradas=None
) -> dict:
    destino = repositorio if repositorio_paradas is None else repositorio_paradas
    creado = ahora_iso()
    return {
        "id": uuid.uuid4().hex, "viaje_id": viaje_id, "conductor_id": uid,
        "orden": destino.obtener_ultima_orden(con, viaje_id) + 1,
        "nombre": nombre, "latitud": body.latitud, "longitud": body.longitud,
        "creado": creado, "actualizado": creado,
    }


def _registrar_alta_y_notificar(
    con, viaje, datos: dict[str, Any], repositorio_paradas=None,
    registrar=None, notificar_usuario=None,
) -> None:
    guardar_actividad = registrar_actividad if registrar is None else registrar
    enviar_notificacion = notificar if notificar_usuario is None else notificar_usuario
    nombre = datos["nombre"]
    detalle = f"{nombre} · {viaje['origen']} → {viaje['destino']}"
    guardar_actividad(
        con, datos["conductor_id"], "parada_agregada",
        "Agregaste una parada", detalle, datos["id"],
    )
    _notificar_pasajeros_parada(con, viaje["id"], nombre, repositorio_paradas, enviar_notificacion)


def _notificar_pasajeros_parada(
    con, viaje_id: str, nombre: str, repositorio_paradas=None, notificar_usuario=None
) -> None:
    destino = repositorio if repositorio_paradas is None else repositorio_paradas
    enviar = notificar if notificar_usuario is None else notificar_usuario
    for pasajero in destino.listar_pasajeros_aceptados(con, viaje_id):
        enviar(
            con, pasajero["pasajero_id"], "parada_agregada", "Nueva parada en tu viaje",
            f"El conductor agregó la parada: {nombre}.", "solicitud", pasajero["id"],
        )


def actualizar_estado_parada(
    viaje_id: str, parada_id: str, body: EstadoParadaBody,
    usuario: dict[str, Any],
) -> dict[str, Any]:
    """Fachada compatible del caso de uso de actualización."""
    return GestorParadas().actualizar_estado(viaje_id, parada_id, body, usuario)


def _exigir_viaje_gestion(con, viaje_id: str, uid: str, repositorio_paradas=None):
    destino = repositorio if repositorio_paradas is None else repositorio_paradas
    viaje = destino.obtener_viaje_gestion(con, viaje_id)
    if not viaje or viaje["conductor_id"] != uid:
        raise ErrorParada(404, "No se encontró un viaje propio.")
    return viaje


def _exigir_parada(con, viaje_id: str, parada_id: str, repositorio_paradas=None):
    destino = repositorio if repositorio_paradas is None else repositorio_paradas
    parada = destino.obtener_parada(con, viaje_id, parada_id)
    if not parada:
        raise ErrorParada(404, "Parada no encontrada.")
    return parada


def _validar_actualizacion(con, viaje_id: str, viaje, estado: str, repositorio_paradas=None) -> None:
    destino = repositorio if repositorio_paradas is None else repositorio_paradas
    if viaje["estado"] in ("cancelado", "finalizado"):
        raise ErrorParada(409, "El viaje ya terminó.")
    if estado == "completada":
        seguimiento = destino.obtener_seguimiento(con, viaje_id)
        if not seguimiento or not seguimiento["iniciado"] or seguimiento["finalizado"]:
            raise ErrorParada(
                409, "Iniciá el seguimiento del viaje antes de marcar una parada como completada."
            )


def _registrar_actualizacion(con, uid: str, parada, estado: str, registrar=None) -> None:
    guardar_actividad = registrar_actividad if registrar is None else registrar
    guardar_actividad(
        con, uid, "parada_actualizada", "Actualizaste una parada",
        f"{parada['nombre']} · {estado}", parada["id"],
    )


def eliminar_parada(
    viaje_id: str, parada_id: str, usuario: dict[str, Any]
) -> dict[str, bool]:
    """Fachada compatible del caso de uso de eliminación."""
    return GestorParadas().eliminar(viaje_id, parada_id, usuario)


def _validar_eliminacion(viaje, parada) -> None:
    if parada["estado"] == "completada" or viaje["estado"] in ("cancelado", "finalizado"):
        raise ErrorParada(
            409, "No se puede eliminar una parada completada o de un viaje cerrado."
        )


def _registrar_eliminacion(con, uid: str, parada, registrar=None) -> None:
    guardar_actividad = registrar_actividad if registrar is None else registrar
    guardar_actividad(
        con, uid, "parada_eliminada", "Eliminaste una parada",
        parada["nombre"], parada["id"],
    )
