# Archivo: backend/modulos/viajes/casos_uso/estado_viaje.py
"""Casos de uso para finalizar o cancelar viajes."""
from __future__ import annotations

from typing import Any

from compartido.persistencia import conexion, bloquear_recurso
from modulos.mensajeria.api import finalizar_sesiones_de_viaje
from modulos.notificaciones.api import notificar
from modulos.viajes.utilidades import ahora_iso
from modulos.identidad.api import exigir_rol
from modulos.viajes.casos_uso.actividades import registrar_actividad
from modulos.viajes.estados_viaje import EstadoViaje
from modulos.viajes.persistencia import estado_viaje as repositorio
from modulos.viajes.persistencia import solicitudes as repositorio_solicitudes


class ErrorEstadoViaje(Exception):
    """Error de aplicación al localizar el viaje que se quiere cerrar."""

    def __init__(self, codigo: int, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje


class GestorFinalizacionViaje:
    """Controlador del caso de uso finalizar viaje."""

    def __init__(self, abrir_conexion=None, autorizar_rol=None, cerrar_sesiones=None):
        self._abrir_conexion = abrir_conexion or conexion
        self._autorizar_rol = autorizar_rol or exigir_rol
        self._cerrar_sesiones = cerrar_sesiones or finalizar_sesiones_de_viaje

    def ejecutar(self, viaje_id: str, usuario: dict[str, Any]) -> dict[str, Any]:
        uid = usuario["google_id"]
        with self._abrir_conexion() as con:
            bloquear_recurso(con, f"viaje:{viaje_id}")
            self._autorizar_rol(con, uid, "conductor")
            viaje = _exigir_viaje_propio(con, viaje_id, uid)
            estado_actual = EstadoViaje.desde(viaje["estado"])
            nuevo = estado_actual.al_finalizar()
            # La transición devuelve el estado de destino. La idempotencia debe
            # evaluarse contra el estado persistido antes de aplicar la transición.
            ya_finalizado = estado_actual.valor == "finalizado"
            finalizado = None
            if not ya_finalizado:
                finalizado = ahora_iso()
                _guardar_finalizacion(con, viaje, nuevo.valor, finalizado)
            else:
                # También repara viajes finalizados por versiones anteriores,
                # que pudieron dejar solicitudes pendientes o identidades activas.
                _cerrar_solicitudes_pendientes(con, viaje, ahora_iso())
                repositorio_solicitudes.limpiar_identidades_activas_viaje(con, viaje_id)
        # La limpieza externa se repite de forma segura si un intento anterior
        # confirmó la transacción pero se interrumpió antes de cerrar las sesiones.
        self._cerrar_sesiones(viaje_id)
        if ya_finalizado:
            return {"ok": True, "estado": "finalizado"}
        return {"ok": True, "estado": "finalizado", "finalizado": finalizado}


def finalizar_viaje(viaje_id: str, usuario: dict[str, Any]) -> dict[str, Any]:
    """Fachada compatible del caso de uso."""
    return GestorFinalizacionViaje().ejecutar(viaje_id, usuario)


def _exigir_viaje_propio(con, viaje_id: str, uid: str):
    viaje = repositorio.obtener_viaje_propio(con, viaje_id, uid)
    if not viaje:
        raise ErrorEstadoViaje(404, "No se encontró un viaje propio.")
    return viaje


def _guardar_finalizacion(con, viaje, estado: str, finalizado: str) -> None:
    viaje_id = viaje["id"]
    repositorio.actualizar_estado(con, viaje_id, estado)
    repositorio.finalizar_seguimiento(con, viaje_id, finalizado)
    _cerrar_solicitudes_pendientes(con, viaje, finalizado)
    repositorio_solicitudes.limpiar_identidades_activas_viaje(con, viaje_id)
    registrar_actividad(
        con, viaje["conductor_id"], "viaje_finalizado",
        "Finalizaste un viaje",
        f"{viaje['origen']} → {viaje['destino']}", viaje_id,
    )
    _notificar_pasajeros_finalizacion(con, viaje, finalizado)


def _cerrar_solicitudes_pendientes(con, viaje, finalizado: str) -> None:
    """Evita que queden solicitudes abiertas cuando ya no existe un viaje reservable."""
    solicitudes = repositorio.cancelar_reservas_pendientes(
        con, viaje["id"], finalizado,
    )
    for solicitud in solicitudes:
        # Las solicitudes pendientes bloquean plazas e identidades para evitar
        # duplicados; ambas reservas temporales deben liberarse al cerrar.
        repositorio_solicitudes.liberar_asientos_activos(con, solicitud["id"])
        repositorio_solicitudes.liberar_identidades_activas(con, solicitud["id"])
        detalle = (
            f"El viaje {viaje['origen']} → {viaje['destino']} ya fue finalizado. "
            "Tu solicitud quedó cerrada porque el viaje ya no admite nuevas reservas."
        )
        registrar_actividad(
            con, solicitud["pasajero_id"], "reserva_cancelada",
            "Tu solicitud se cerró", detalle, viaje["id"],
        )
        notificar(
            con, solicitud["pasajero_id"], "reserva_cancelada",
            "Solicitud cerrada", detalle, "viaje", viaje["id"],
        )


def _notificar_pasajeros_finalizacion(con, viaje, finalizado: str) -> None:
    detalle = f"El conductor finalizó el viaje {viaje['origen']} → {viaje['destino']}."
    for pasajero in repositorio.listar_pasajeros_aceptados(con, viaje["id"]):
        registrar_actividad(
            con, pasajero["pasajero_id"], "viaje_finalizado",
            "Tu viaje fue finalizado", detalle, viaje["id"],
        )
        notificar(
            con, pasajero["pasajero_id"], "viaje_finalizado", "Viaje finalizado",
            detalle, "viaje", viaje["id"],
        )


class GestorCancelacionViaje:
    """Controlador del caso de uso cancelar viaje."""

    def __init__(self, abrir_conexion=None, autorizar_rol=None, cerrar_sesiones=None):
        self._abrir_conexion = abrir_conexion or conexion
        self._autorizar_rol = autorizar_rol or exigir_rol
        self._cerrar_sesiones = cerrar_sesiones or finalizar_sesiones_de_viaje

    def ejecutar(self, viaje_id: str, usuario: dict[str, Any]) -> dict[str, Any]:
        uid = usuario["google_id"]
        ahora = ahora_iso()
        with self._abrir_conexion() as con:
            bloquear_recurso(con, f"viaje:{viaje_id}")
            self._autorizar_rol(con, uid, "conductor")
            viaje = _exigir_viaje_propio(con, viaje_id, uid)
            estado_actual = EstadoViaje.desde(viaje["estado"])
            nuevo = estado_actual.al_cancelar()
            # No confundir el nuevo estado calculado con el estado ya guardado:
            # un viaje publicado también produce "cancelado" como destino válido.
            ya_cancelado = estado_actual.valor == "cancelado"
            if not ya_cancelado:
                if repositorio.listar_pasajeros_aceptados(con, viaje_id):
                    raise ErrorEstadoViaje(
                        409,
                        "Este viaje ya tiene pasajeros confirmados. No podés cancelarlo; solo podés finalizarlo.",
                    )
                _guardar_cancelacion(con, viaje, uid, nuevo.valor, ahora)
            else:
                # Repara residuos de versiones anteriores sin repetir notificaciones.
                repositorio.cancelar_reservas_activas(con, viaje_id, ahora)
                repositorio_solicitudes.limpiar_asientos_activos_viaje(con, viaje_id)
                repositorio_solicitudes.limpiar_identidades_activas_viaje(con, viaje_id)
        # Una cancelación repetida permite completar una limpieza que pudo
        # quedar pendiente tras confirmar la transacción principal.
        self._cerrar_sesiones(viaje_id)
        return {"ok": True, "estado": "cancelado"}


def cancelar_viaje(viaje_id: str, usuario: dict[str, Any]) -> dict[str, Any]:
    """Fachada compatible del caso de uso."""
    return GestorCancelacionViaje().ejecutar(viaje_id, usuario)


def _guardar_cancelacion(con, viaje, uid: str, estado: str, ahora: str) -> None:
    viaje_id = viaje["id"]
    repositorio.actualizar_estado(con, viaje_id, estado)
    repositorio.cerrar_seguimiento_activo(con, viaje_id, ahora)
    reservas = repositorio.listar_reservas_activas(con, viaje_id)
    repositorio.cancelar_reservas_activas(con, viaje_id, ahora)
    repositorio_solicitudes.limpiar_asientos_activos_viaje(con, viaje_id)
    repositorio_solicitudes.limpiar_identidades_activas_viaje(con, viaje_id)
    _notificar_reservas_canceladas(con, viaje, uid, reservas)
    _cancelar_paquetes(con, viaje)


def _notificar_reservas_canceladas(con, viaje, uid: str, reservas) -> None:
    detalle = f"{viaje['origen']} → {viaje['destino']}"
    registrar_actividad(con, uid, "viaje_cancelado", "Cancelaste un viaje", detalle, viaje["id"])
    for reserva in reservas:
        _notificar_reserva_cancelada(con, viaje, reserva, detalle)


def _notificar_reserva_cancelada(con, viaje, reserva, detalle: str) -> None:
    notificar(
        con, reserva["pasajero_id"], "viaje_cancelado", "Viaje cancelado",
        f"El conductor canceló el viaje {detalle}.", "solicitud", reserva["id"],
    )
    registrar_actividad(
        con, reserva["pasajero_id"], "viaje_cancelado",
        "Se canceló un viaje reservado", detalle, viaje["id"],
    )


def _cancelar_paquetes(con, viaje) -> None:
    from modulos.pagos.api import cancelar_paquetes_pendientes_de_viaje

    paquetes = cancelar_paquetes_pendientes_de_viaje(con, viaje["id"])
    for paquete in paquetes:
        _notificar_paquete_cancelado(con, paquete, viaje["id"])


def _notificar_paquete_cancelado(con, paquete, viaje_id: str) -> None:
    if paquete.get("estado_pago_sena") == "pagada":
        mensaje = (
            "El conductor canceló el viaje y el envío quedó cancelado. "
            "La seña de seguridad ya abonada se conserva registrada para conciliación. "
            "Contactá a soporte para gestionar el reintegro."
        )
    else:
        mensaje = (
            "El conductor canceló el viaje y el envío quedó cancelado. "
            "No realices el pago de la seña. Si ya hiciste un pago que todavía no se acreditó, "
            "contactá a soporte para conciliarlo."
        )
    notificar(
        con, paquete["usuario_id"], "viaje_cancelado", "Envío cancelado",
        mensaje, "viaje", viaje_id,
    )
