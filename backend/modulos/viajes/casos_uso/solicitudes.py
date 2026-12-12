# Archivo: backend/modulos/viajes/casos_uso/solicitudes.py
"""Casos de uso para solicitudes y reservas de viajes.

Coordina reglas, transacciones y notificaciones. El SQL vive en repositorio_solicitudes.
"""
from __future__ import annotations

import json
import sqlite3
from typing import Any

from compartido.persistencia import conexion, bloquear_recurso, IntegrityError
from modulos.notificaciones.api import notificar
from modulos.viajes.utilidades import ahora_iso, normalizar_metodos_pago
from modulos.viajes.estado_asientos import (
    estado_asientos, sincronizar_disponibilidad_viaje,
)
from modulos.identidad.api import exigir_rol
from modulos.viajes.presentadores import presentar_solicitud
from modulos.viajes.casos_uso.actividades import registrar_actividad
from modulos.viajes.casos_uso import solicitudes_creacion as reglas_creacion
from modulos.viajes.errores import ErrorReglaViaje
from modulos.viajes.modelos import DecisionMasivaBody, PuntoEncuentroBody, SolicitudBody
from modulos.viajes.persistencia import solicitudes as repositorio
from modulos.viajes.politicas_solapamiento import fecha_futura


class ErrorSolicitud(Exception):
    """Error de aplicación que la capa HTTP traduce a un código de respuesta."""

    def __init__(self, codigo: str, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje


def listar_solicitudes_viaje(viaje_id: str, usuario: dict[str, Any]) -> dict[str, Any]:
    """Fachada compatible del caso de uso de consulta por viaje."""
    return GestorConsultaSolicitudes().listar_por_viaje(viaje_id, usuario)

def _validar_propietario_viaje(viaje: Any, usuario_id: str) -> None:
    if not viaje:
        raise ErrorSolicitud("no_encontrada", "Viaje no encontrado.")
    # RN-021: Solo el conductor propietario puede consultar todas las solicitudes de su viaje.
    if viaje["conductor_id"] != usuario_id:
        raise ErrorSolicitud("sin_permiso", "Solo el conductor puede ver todas las solicitudes.")


def listar_mis_solicitudes(usuario: dict[str, Any]) -> dict[str, Any]:
    """Fachada compatible del caso de uso de consulta personal."""
    return GestorConsultaSolicitudes().listar_propias(usuario)

def decidir_solicitudes(body: DecisionMasivaBody, usuario: dict[str, Any]) -> dict[str, Any]:
    """Fachada compatible del caso de uso de decisión masiva."""
    return GestorDecisionSolicitudes().ejecutar(body, usuario)

def _bloquear_cuentas_solicitudes(
    con, filas: list[Any], usuario_id: str, bloquear=None,
) -> None:
    """Serializa la operación con la baja de todas las cuentas relacionadas."""
    adquirir = bloquear_recurso if bloquear is None else bloquear
    cuentas = {str(usuario_id)}
    for fila in filas:
        for campo in ("pasajero_id", "conductor_id"):
            try:
                identificador = fila[campo]
            except (KeyError, IndexError, TypeError):
                continue
            if identificador:
                cuentas.add(str(identificador))
    for identificador in sorted(cuentas):
        adquirir(con, f"cuenta:{identificador}")


def _bloquear_contexto_solicitud(
    con, solicitud_id: str, fila: Any, usuario_id: str, bloquear=None,
) -> None:
    """Adquiere bloqueos de participantes, viaje y solicitud en orden global."""
    adquirir = bloquear_recurso if bloquear is None else bloquear
    _bloquear_cuentas_solicitudes(con, [fila], usuario_id, adquirir)
    adquirir(con, f"viaje:{fila['viaje_id']}")
    adquirir(con, f"solicitud:{solicitud_id}")


def _bloquear_viajes_de_solicitudes(
    con, solicitud_ids: list[str], repositorio_solicitudes=None, bloquear=None,
) -> None:
    destino = repositorio if repositorio_solicitudes is None else repositorio_solicitudes
    adquirir = bloquear_recurso if bloquear is None else bloquear
    listar_lotes = getattr(destino, "listar_viajes_por_solicitudes", None)
    if callable(listar_lotes):
        filas = listar_lotes(con, solicitud_ids)
        viaje_ids = {fila["viaje_id"] for fila in filas}
    else:
        # Compatibilidad con repositorios inyectados anteriores.
        viaje_ids = {
            fila["viaje_id"] for sid in solicitud_ids
            if (fila := destino.buscar_para_decision(con, sid))
        }
    for viaje_id in sorted(viaje_ids):
        adquirir(con, f"viaje:{viaje_id}")

def _decidir_una(
    con: sqlite3.Connection, solicitud_id: str, accion: str, usuario: dict[str, Any],
    repositorio_solicitudes=None, reloj=None, notificar_usuario=None, registrar=None,
) -> dict[str, Any]:
    destino = repositorio if repositorio_solicitudes is None else repositorio_solicitudes
    ahora = ahora_iso if reloj is None else reloj
    fila = destino.buscar_para_decision(con, solicitud_id)
    error = _validar_decision(fila, solicitud_id, accion, usuario["google_id"])
    if error:
        return error
    return _guardar_decision(
        con, solicitud_id, accion, usuario, fila, destino, ahora,
        notificar if notificar_usuario is None else notificar_usuario,
        registrar_actividad if registrar is None else registrar,
    )


def _guardar_decision(
    con, solicitud_id, accion: str, usuario, fila, repositorio_solicitudes=None,
    reloj=None, notificar_usuario=None, registrar=None,
):
    destino = repositorio if repositorio_solicitudes is None else repositorio_solicitudes
    ahora = ahora_iso if reloj is None else reloj
    enviar = notificar if notificar_usuario is None else notificar_usuario
    guardar_actividad = registrar_actividad if registrar is None else registrar
    nuevo_estado = "aceptada" if accion == "aceptar" else "rechazada"
    con.execute("SAVEPOINT decision_reserva")
    actualizado = destino.actualizar_estado(con, solicitud_id, nuevo_estado, ahora())
    if not actualizado:
        _revertir_decision(con)
        return _resultado(solicitud_id, "La solicitud ya fue resuelta.")
    if accion == "rechazar":
        destino.liberar_asientos_activos(con, solicitud_id)
    # La aceptación solo cambia el estado: la plaza ya estaba bloqueada
    # por la solicitud pendiente y sigue perteneciendo a la misma reserva.
    sincronizar_disponibilidad_viaje(con, fila["viaje_id"])
    con.execute("RELEASE SAVEPOINT decision_reserva")
    _notificar_decision(con, fila, nuevo_estado, usuario["google_id"], enviar, guardar_actividad)
    return {"solicitud_id": solicitud_id, "ok": True, "estado": nuevo_estado}


def _revertir_decision(con) -> None:
    con.execute("ROLLBACK TO SAVEPOINT decision_reserva")
    con.execute("RELEASE SAVEPOINT decision_reserva")

def _validar_decision(
    fila: Any, solicitud_id: str, accion: str, usuario_id: str
) -> dict[str, Any] | None:
    if not fila:
        return _resultado(solicitud_id, "No encontrada.")
    # RN-021: Solo el conductor del viaje puede decidir sobre sus solicitudes.
    if fila["conductor_id"] != usuario_id:
        return _resultado(fila["id"], "No tenés permiso.")
    # RN-021: Solo una solicitud pendiente puede recibir una decisión o ser modificada.
    if fila["estado"] != "pendiente":
        return _resultado(fila["id"], "La solicitud ya fue resuelta.")
    if accion == "aceptar":
        return _validar_aceptacion(fila)
    return None


def _validar_aceptacion(fila: Any) -> dict[str, Any] | None:
    # RN-012: No se puede aceptar una reserva si el viaje dejó de admitir solicitudes.
    if not _viaje_admite_reservas(fila):
        return _resultado(fila["id"], "El viaje ya no admite reservas.")
    # RN-022: Cada plaza solicitada debe tener una asignación real antes de aceptar.
    if not _tiene_asientos_completos(fila):
        return _resultado(
            fila["id"],
            "No se puede aceptar la reserva porque no tiene todos los asientos asignados. Rechazala para que el pasajero pueda volver a reservar.",
        )
    return None


def _tiene_asientos_completos(fila: Any) -> bool:
    try:
        cantidad = int(fila["cantidad_asientos"])
        asientos = json.loads(fila["asientos_ids"] or "[]")
    except (KeyError, TypeError, ValueError):
        return False
    return (
        cantidad > 0 and isinstance(asientos, list)
        and len(asientos) == cantidad
        and all(isinstance(item, str) and item.strip() for item in asientos)
        and len(set(asientos)) == cantidad
    )


def _viaje_admite_reservas(fila: Any) -> bool:
    """Permite resolver solicitudes existentes en viajes completos aún futuros."""
    if fila["estado_viaje"] not in ("publicado", "completo"):
        return False
    return fecha_futura(fila["fecha_salida"], ahora_iso())


def _resultado(solicitud_id: str, motivo: str) -> dict[str, Any]:
    return {"solicitud_id": solicitud_id, "ok": False, "motivo": motivo}


def _notificar_decision(
    con: sqlite3.Connection, fila: Any, nuevo_estado: str, conductor_id: str,
    notificar_usuario=None, registrar=None,
) -> None:
    enviar = notificar if notificar_usuario is None else notificar_usuario
    guardar_actividad = registrar_actividad if registrar is None else registrar
    cantidad = int(fila["cantidad_asientos"])
    tipo = f"reserva_{nuevo_estado}"
    titulo = "Reserva aceptada" if nuevo_estado == "aceptada" else "Reserva rechazada"
    detalle = f"Tu solicitud de {cantidad} {_etiqueta_asientos(cantidad)} fue {nuevo_estado}."
    enviar(con, fila["pasajero_id"], tipo, titulo, detalle, "solicitud", fila["id"])
    resumen = f"{fila['origen']} → {fila['destino']} · {cantidad} {_etiqueta_asientos(cantidad)}"
    _registrar_actividad_decision(
        con, conductor_id, fila["id"], nuevo_estado, resumen, True, guardar_actividad,
    )
    _registrar_actividad_decision(
        con, fila["pasajero_id"], fila["id"], nuevo_estado, resumen, False, guardar_actividad,
    )


def _registrar_actividad_decision(
    con: sqlite3.Connection, usuario_id: str, solicitud_id: str,
    estado: str, detalle: str, es_conductor: bool, registrar=None,
) -> None:
    accion = "Aceptaste" if estado == "aceptada" else "Rechazaste"
    titulo = f"{accion} una reserva" if es_conductor else f"Tu reserva fue {estado}"
    tipo = f"reserva_{estado}"
    guardar = registrar_actividad if registrar is None else registrar
    guardar(con, usuario_id, tipo, titulo, detalle, solicitud_id)


def _etiqueta_asientos(cantidad: int) -> str:
    return "asiento" if cantidad == 1 else "asientos"


def modificar_solicitud(
    solicitud_id: str, body: SolicitudBody, usuario: dict[str, Any]
) -> dict[str, Any]:
    """Fachada compatible del caso de uso de modificación."""
    return GestorModificacionSolicitud().ejecutar(solicitud_id, body, usuario)

def _validar_edicion(fila: Any, pasajero_id: str) -> None:
    if not fila:
        raise ErrorSolicitud("no_encontrada", "Solicitud no encontrada.")
    # RN-021: Un pasajero solo puede modificar sus propias solicitudes.
    if fila["pasajero_id"] != pasajero_id:
        raise ErrorSolicitud("sin_permiso", "Solo podés modificar tus propias solicitudes.")
    # RN-021: Solo una solicitud pendiente puede recibir una decisión o ser modificada.
    if fila["estado"] != "pendiente":
        raise ErrorSolicitud("conflicto", "Solo podés modificar una solicitud que todavía no fue confirmada.")
    # RN-012: No se puede modificar una reserva cuando el viaje ya no admite solicitudes.
    if not _viaje_admite_reservas(fila):
        raise ErrorSolicitud("conflicto", "Este viaje ya no admite modificaciones.")


def _revertir_edicion(con) -> None:
    con.execute("ROLLBACK TO SAVEPOINT modificar_solicitud")
    con.execute("RELEASE SAVEPOINT modificar_solicitud")


def _pasajeros_guardados(fila: Any, pasajero_id: str) -> list[dict[str, Any]]:
    try:
        pasajeros = json.loads(fila["pasajeros_json"]) if fila["pasajeros_json"] else []
    except (TypeError, ValueError):
        pasajeros = []
    if not isinstance(pasajeros, list):
        pasajeros = []
    resultado = [dict(item) for item in pasajeros if isinstance(item, dict)]
    return resultado or [{"usuario_id": pasajero_id}]


def _seleccionar_asientos(
    con: sqlite3.Connection, fila: Any, solicitud_id: str, body: SolicitudBody,
    repositorio_solicitudes=None, consultar_estado=None,
) -> tuple[list[str], Any]:
    destino = repositorio if repositorio_solicitudes is None else repositorio_solicitudes
    consultar = estado_asientos if consultar_estado is None else consultar_estado
    estado = consultar(con, fila["viaje_id"], fila["layout_asientos"])
    fila_actual = destino.obtener_por_id(con, solicitud_id)
    ids_actuales = _leer_ids_actuales(fila_actual)
    ids_pasajero = [a["id"] for a in estado["layout_asientos"] if a["rol"] != "conductor"]
    bloqueados = set(estado["asientos_bloqueados"]) - set(ids_actuales)
    capacidad = max(0, int(estado["asientos_disponibles"]) + len(set(ids_actuales) & set(ids_pasajero)))
    elegidos = _elegir_asientos(body, ids_pasajero, bloqueados, capacidad)
    return elegidos, fila_actual


def _leer_ids_actuales(fila_actual: Any) -> list[str]:
    try:
        ids = json.loads(fila_actual["asientos_ids"]) if fila_actual["asientos_ids"] else []
    except (TypeError, ValueError):
        return []
    return ids if isinstance(ids, list) else []


def _elegir_asientos(
    body: SolicitudBody, ids_pasajero: list[str], bloqueados: set[str], capacidad: int
) -> list[str]:
    # RN-022: La modificación no puede solicitar más asientos de los que quedan disponibles.
    if body.cantidad_asientos > capacidad:
        raise ErrorSolicitud("conflicto", f"Quedan {capacidad} asientos disponibles para modificar la solicitud.")
    disponibles = [seat_id for seat_id in ids_pasajero if seat_id not in bloqueados]
    elegidos = disponibles[:body.cantidad_asientos] if body.asientos_ids is None else body.asientos_ids
    _validar_asientos_elegidos(elegidos, body.cantidad_asientos, ids_pasajero, bloqueados)
    return elegidos


def _validar_asientos_elegidos(
    elegidos: list[str], cantidad: int, ids_pasajero: list[str], bloqueados: set[str]
) -> None:
    # RN-022: La cantidad de asientos seleccionados debe coincidir con la cantidad de la solicitud.
    if len(elegidos) != cantidad:
        raise ErrorSolicitud("dato_invalido", "La cantidad debe coincidir con los asientos elegidos.")
    # RN-022: Una misma plaza no puede asignarse dos veces en una solicitud.
    if len(set(elegidos)) != len(elegidos):
        raise ErrorSolicitud("dato_invalido", "No podés elegir el mismo asiento más de una vez.")
    # RN-022: La solicitud solo puede incluir plazas existentes para pasajeros.
    if any(seat_id not in ids_pasajero for seat_id in elegidos):
        raise ErrorSolicitud("dato_invalido", "Uno de los asientos elegidos no existe para este vehículo.")
    # RN-022: No se permite seleccionar asientos que ya están ocupados o reservados.
    if any(seat_id in bloqueados for seat_id in elegidos):
        raise ErrorSolicitud("conflicto", "Uno o más asientos ya no están disponibles. Actualizá la selección.")


def _seleccionar_metodo_pago(body: SolicitudBody, fila: Any, fila_actual: Any) -> str:
    disponibles = normalizar_metodos_pago(fila["metodos_pago"])
    metodo = body.metodo_pago or fila_actual["metodo_pago"] or disponibles[0]
    # RN-064: La modificación debe mantener un método de pago aceptado por el conductor.
    if metodo not in disponibles:
        raise ErrorSolicitud("dato_invalido", "Elegí un método de pago aceptado por el conductor.")
    return metodo


def _notificar_modificacion(
    con: sqlite3.Connection, conductor_id: str, solicitud_id: str, cantidad: int,
    notificar_usuario=None,
) -> None:
    enviar = notificar if notificar_usuario is None else notificar_usuario
    detalle = f"Un pasajero actualizó su solicitud: {cantidad} {_etiqueta_asientos(cantidad)}."
    enviar(
        con, conductor_id, "solicitud_modificada", "Solicitud de reserva modificada",
        detalle, "solicitud", solicitud_id,
    )


def guardar_punto_encuentro(
    solicitud_id: str, body: PuntoEncuentroBody, usuario: dict[str, Any]
) -> dict[str, Any]:
    """Fachada compatible del caso de uso de punto de encuentro."""
    return GestorPuntoEncuentro().ejecutar(solicitud_id, body, usuario)

def _validar_punto_encuentro(fila: Any, usuario_id: str) -> None:
    if not fila:
        raise ErrorSolicitud("no_encontrada", "Solicitud no encontrada.")
    # RN-021: Solo el conductor propietario puede establecer el punto de encuentro de una solicitud.
    if fila["conductor_id"] != usuario_id:
        raise ErrorSolicitud("sin_permiso", "Solo el conductor del viaje puede registrar el punto de encuentro.")
    # RN-021: El punto de encuentro solo se registra después de aceptar la reserva.
    if fila["estado"] != "aceptada":
        raise ErrorSolicitud("conflicto", "Primero debe aceptarse la reserva.")


def _notificar_punto_encuentro(
    con: sqlite3.Connection, fila: Any, solicitud_id: str, punto: str,
    usuario: dict[str, Any], notificar_usuario=None,
) -> None:
    enviar = notificar if notificar_usuario is None else notificar_usuario
    nombre = usuario.get("nombre") or "El conductor"
    enviar(
        con, fila["pasajero_id"], "punto_encuentro", "Punto de encuentro definido",
        f"{nombre} indicó: {punto}", "solicitud", solicitud_id,
    )


def cancelar_solicitud(solicitud_id: str, usuario: dict[str, Any]) -> dict[str, Any]:
    """Fachada compatible del caso de uso de cancelación."""
    return GestorCancelacionSolicitud().ejecutar(solicitud_id, usuario)

def _validar_cancelacion(fila: Any, usuario_id: str) -> None:
    if not fila:
        raise ErrorSolicitud("no_encontrada", "Solicitud no encontrada.")
    # RN-021: Solo el pasajero titular puede cancelar su solicitud.
    if fila["pasajero_id"] != usuario_id:
        raise ErrorSolicitud("sin_permiso", "Solo podés cancelar tus solicitudes.")
    # RN-021: Solo pueden cancelarse solicitudes que todavía estén pendientes o aceptadas.
    if fila["estado"] not in ("pendiente", "aceptada"):
        raise ErrorSolicitud("conflicto", "La solicitud ya está cerrada.")


def _registrar_cancelacion(
    con: sqlite3.Connection, fila: Any, solicitud_id: str,
    usuario_id: str, estado_anterior: str, notificar_usuario=None, registrar=None,
) -> None:
    enviar = notificar if notificar_usuario is None else notificar_usuario
    guardar_actividad = registrar_actividad if registrar is None else registrar
    cantidad = int(fila["cantidad_asientos"])
    detalle = f"{cantidad} {_etiqueta_asientos(cantidad)}"
    guardar_actividad(con, usuario_id, "reserva_cancelada", "Cancelaste una reserva", detalle, solicitud_id)
    if estado_anterior != "aceptada":
        return
    enviar(
        con, fila["conductor_id"], "reserva_cancelada", "Reserva cancelada",
        f"El pasajero canceló {detalle}.", "solicitud", solicitud_id,
    )
    guardar_actividad(
        con, fila["conductor_id"], "reserva_cancelada_recibida",
        "Se canceló una reserva", detalle, solicitud_id,
    )

class GestorConsultaSolicitudes:
    """Controlador de consultas de solicitudes desde cada perspectiva."""

    def __init__(self, abrir_conexion=None, repositorio_consultas=None,
                 autorizar_rol=None, presentar=None):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_consultas or repositorio
        self._autorizar = autorizar_rol or exigir_rol
        self._presentar = presentar or presentar_solicitud

    def listar_por_viaje(self, viaje_id: str, usuario: dict[str, Any]) -> dict[str, Any]:
        with self._abrir_conexion() as con:
            uid = usuario["google_id"]
            self._autorizar(con, uid, "conductor")
            viaje = self._repositorio.obtener_propietario_viaje(con, viaje_id)
            _validar_propietario_viaje(viaje, uid)
            filas = self._repositorio.listar_por_viaje(con, viaje_id)
        return {"solicitudes": [self._presentar(fila) for fila in filas]}

    def listar_recibidas(self, usuario: dict[str, Any]) -> dict[str, Any]:
        """Lista las solicitudes de todos los viajes propios con una consulta agregada."""
        with self._abrir_conexion() as con:
            uid = usuario["google_id"]
            self._autorizar(con, uid, "conductor")
            filas = self._repositorio.listar_por_conductor(con, uid)
        return {"solicitudes": [self._presentar(fila) for fila in filas]}

    def obtener_contexto(self, solicitud_id: str, usuario: dict[str, Any]) -> dict[str, str]:
        """Devuelve el viaje de una solicitud solo a su pasajero o conductor."""
        with self._abrir_conexion() as con:
            fila = self._repositorio.obtener_contexto_solicitud(con, solicitud_id)
            usuario_id = usuario["google_id"]
            if not fila or usuario_id not in (fila["pasajero_id"], fila["conductor_id"]):
                # Un mismo 404 evita revelar si existe una solicitud ajena.
                raise ErrorSolicitud("no_encontrada", "Solicitud no encontrada.")
            return {"viaje_id": fila["viaje_id"]}

    # CU-008: Recupera las reservas vinculadas al usuario para su consulta y gestión desde la aplicación.
    def listar_propias(self, usuario: dict[str, Any]) -> dict[str, Any]:
        with self._abrir_conexion() as con:
            filas = self._repositorio.listar_por_pasajero(con, usuario["google_id"])
        return {"solicitudes": [self._presentar(fila) for fila in filas]}


class GestorDecisionSolicitudes:
    """Controlador que coordina el procesamiento transaccional de decisiones."""

    def __init__(self, abrir_conexion=None, bloquear=None, autorizar_rol=None,
                 repositorio_solicitudes=None, bloquear_viajes=None, decidir_una=None,
                 notificar_usuario=None, registrar=None, reloj=None):
        self._abrir_conexion = abrir_conexion or conexion
        self._bloquear = bloquear or bloquear_recurso
        self._autorizar = autorizar_rol or exigir_rol
        self._repositorio = repositorio if repositorio_solicitudes is None else repositorio_solicitudes
        self._bloquear_viajes = bloquear_viajes or self._bloquear_viajes_por_lotes
        self._notificar = notificar if notificar_usuario is None else notificar_usuario
        self._registrar = registrar_actividad if registrar is None else registrar
        self._reloj = ahora_iso if reloj is None else reloj
        if decidir_una is None:
            self._decidir_una = lambda con, sid, accion, usuario: _decidir_una(
                con, sid, accion, usuario, self._repositorio, self._reloj,
                self._notificar, self._registrar,
            )
        else:
            self._decidir_una = decidir_una

    def _bloquear_viajes_por_lotes(self, con, solicitud_ids):
        _bloquear_viajes_de_solicitudes(
            con, solicitud_ids, self._repositorio, self._bloquear,
        )

    # CU-007: Procesa las decisiones del conductor sobre las solicitudes de sus viajes.
    def ejecutar(self, body: DecisionMasivaBody, usuario: dict[str, Any]) -> dict[str, Any]:
        ids = list(dict.fromkeys(body.solicitud_ids))
        with self._abrir_conexion() as con:
            # El actor y cada pasajero afectado se bloquean antes que viaje/solicitud.
            self._autorizar(con, usuario["google_id"], "conductor")
            contextos = [
                fila
                for solicitud_id in ids
                if (fila := self._repositorio.buscar_para_decision(con, solicitud_id))
                and fila["conductor_id"] == usuario["google_id"]
            ]
            _bloquear_cuentas_solicitudes(
                con, contextos, usuario["google_id"], self._bloquear,
            )
            self._bloquear_viajes(con, ids)
            for solicitud_id in sorted(ids):
                self._bloquear(con, f"solicitud:{solicitud_id}")
            resultados = [self._decidir_una(con, sid, body.accion, usuario) for sid in ids]
        return {"resultados": resultados}


class GestorModificacionSolicitud:
    """Controlador del caso de uso de modificación de una reserva pendiente."""

    def __init__(self, abrir_conexion=None, bloquear=None, repositorio_solicitudes=None,
                 consultar_estado=None, notificar_usuario=None, presentar=None, reloj=None):
        self._abrir_conexion = abrir_conexion or conexion
        self._bloquear = bloquear or bloquear_recurso
        self._repositorio = repositorio_solicitudes or repositorio
        self._consultar_estado = consultar_estado or estado_asientos
        self._notificar = notificar_usuario or notificar
        self._presentar = presentar or presentar_solicitud
        self._reloj = reloj or ahora_iso

    def ejecutar(self, solicitud_id: str, body: SolicitudBody,
                 usuario: dict[str, Any]) -> dict[str, Any]:
        uid = usuario["google_id"]
        with self._abrir_conexion() as con:
            fila = self._repositorio.obtener_para_edicion(con, solicitud_id)
            _validar_edicion(fila, uid)
            _bloquear_contexto_solicitud(
                con, solicitud_id, fila, uid, self._bloquear,
            )
            fila = self._repositorio.obtener_para_edicion(con, solicitud_id)
            _validar_edicion(fila, uid)
            return self._guardar_edicion(con, solicitud_id, body, uid, fila)

    def _guardar_edicion(self, con, solicitud_id, body, uid, fila):
        con.execute("SAVEPOINT modificar_solicitud")
        try:
            resultado = self._guardar_edicion_atomica(
                con, solicitud_id, body, uid, fila,
            )
        except IntegrityError as error:
            _revertir_edicion(con)
            raise ErrorSolicitud(
                "conflicto",
                "Uno o más asientos o identidades ya no están disponibles. Actualizá la selección.",
            ) from error
        except reglas_creacion.ErrorSolicitudCreacion as error:
            _revertir_edicion(con)
            codigo = {
                403: "sin_permiso", 409: "conflicto", 422: "dato_invalido",
            }.get(error.codigo, "dato_invalido")
            raise ErrorSolicitud(codigo, error.mensaje) from error
        except ErrorReglaViaje as error:
            _revertir_edicion(con)
            raise ErrorSolicitud(error.codigo, error.mensaje) from error
        except BaseException:
            _revertir_edicion(con)
            raise
        con.execute("RELEASE SAVEPOINT modificar_solicitud")
        return resultado

    def _guardar_edicion_atomica(self, con, solicitud_id, body, uid, fila):
        ids, actual = _seleccionar_asientos(
            con, fila, solicitud_id, body, self._repositorio, self._consultar_estado,
        )
        reglas_creacion._validar_admisiones(fila, body)
        detalles = reglas_creacion._detalles_acompanantes(body)
        metodo = _seleccionar_metodo_pago(body, fila, actual)
        pasajeros = reglas_creacion._preparar_pasajeros(
            con, {"google_id": uid}, body,
            normalizar_metodos_pago(fila["metodos_pago"]), metodo,
        )
        hashes_nuevos = reglas_creacion._hashes_identidades_pasajeros(pasajeros)
        pasajeros_anteriores = _pasajeros_guardados(actual, uid)
        hashes_anteriores = self._repositorio.listar_identidades_activas(
            con, solicitud_id,
        )
        reglas_creacion._bloquear_identidades_pasajeros(
            con, pasajeros_anteriores + pasajeros, self._bloquear,
            hashes_adicionales=hashes_anteriores,
        )

        # La reserva propia se excluye temporalmente para que la búsqueda de
        # solapamientos no la compare consigo misma. El savepoint restaura sus
        # hashes originales si falla cualquier validación o escritura posterior.
        self._repositorio.liberar_identidades_activas(con, solicitud_id)
        reglas_creacion._validar_superposicion(
            con, dict(fila), pasajeros, hashes_nuevos,
        )

        guardada = self._repositorio.guardar_edicion(
            con, solicitud_id, uid, body.cantidad_asientos,
            json.dumps(ids, ensure_ascii=False), metodo, self._reloj(),
            pasajeros_json=json.dumps(pasajeros, ensure_ascii=False),
            viaja_con_mascota=int(body.viaja_con_mascota),
            cantidad_mascotas=detalles["cantidad_mascotas"],
            detalle_mascotas=detalles["detalle_mascotas"],
            viaja_con_bebe=int(body.viaja_con_bebe),
            cantidad_bebes=detalles["cantidad_bebes"],
            detalle_bebes=detalles["detalle_bebes"],
            confirmo_condiciones_bebe=int(
                body.viaja_con_bebe and body.confirmo_condiciones_bebe
            ),
        )
        if not guardada:
            raise ErrorSolicitud(
                "conflicto",
                "La solicitud dejó de estar pendiente mientras la modificabas. Actualizá la lista.",
            )
        self._repositorio.reemplazar_asientos_activos(
            con, fila["viaje_id"], solicitud_id, ids,
        )
        self._repositorio.registrar_identidades_activas(
            con, solicitud_id, hashes_nuevos,
        )
        sincronizar_disponibilidad_viaje(con, fila["viaje_id"])
        _notificar_modificacion(
            con, fila["conductor_id"], solicitud_id, body.cantidad_asientos,
            self._notificar,
        )
        return self._presentar(self._repositorio.obtener_por_id(con, solicitud_id))


class GestorPuntoEncuentro:
    """Controlador de la definición y comunicación del punto de encuentro."""

    def __init__(self, abrir_conexion=None, bloquear=None, repositorio_solicitudes=None,
                 notificar_usuario=None, reloj=None):
        self._abrir_conexion = abrir_conexion or conexion
        self._bloquear = bloquear or bloquear_recurso
        self._repositorio = repositorio_solicitudes or repositorio
        self._notificar = notificar_usuario or notificar
        self._reloj = reloj or ahora_iso

    def ejecutar(self, solicitud_id: str, body: PuntoEncuentroBody,
                 usuario: dict[str, Any]) -> dict[str, Any]:
        punto = body.punto_encuentro.strip()
        if len(punto) < 2:
            raise ErrorSolicitud("dato_invalido", "Indicá un punto de encuentro válido.")
        with self._abrir_conexion() as con:
            uid = usuario["google_id"]
            fila = self._repositorio.obtener_para_punto_encuentro(con, solicitud_id)
            _validar_punto_encuentro(fila, uid)
            _bloquear_contexto_solicitud(
                con, solicitud_id, fila, uid, self._bloquear,
            )
            fila = self._repositorio.obtener_para_punto_encuentro(con, solicitud_id)
            _validar_punto_encuentro(fila, uid)
            actualizado = self._reloj()
            guardado = self._repositorio.guardar_punto_encuentro(
                con, solicitud_id, punto, actualizado, body.latitud, body.longitud,
            )
            if not guardado:
                raise ErrorSolicitud(
                    "conflicto",
                    "La reserva cambió de estado. Actualizá la lista e intentá nuevamente.",
                )
            if (fila["punto_encuentro"] or "").strip() != punto:
                _notificar_punto_encuentro(con, fila, solicitud_id, punto, usuario, self._notificar)
        return {
            "ok": True,
            "punto_encuentro": punto,
            "punto_encuentro_actualizado": actualizado,
            "punto_encuentro_latitud": body.latitud,
            "punto_encuentro_longitud": body.longitud,
            "aviso_cercania_disponible": body.latitud is not None and body.longitud is not None,
        }

class GestorCancelacionSolicitud:
    """Controlador de cancelación y liberación de recursos de una reserva."""

    def __init__(self, abrir_conexion=None, bloquear=None, repositorio_solicitudes=None,
                 notificar_usuario=None, registrar=None, reloj=None):
        self._abrir_conexion = abrir_conexion or conexion
        self._bloquear = bloquear or bloquear_recurso
        self._repositorio = repositorio_solicitudes or repositorio
        self._notificar = notificar_usuario or notificar
        self._registrar = registrar or registrar_actividad
        self._reloj = reloj or ahora_iso

    def ejecutar(self, solicitud_id: str, usuario: dict[str, Any]) -> dict[str, Any]:
        uid = usuario["google_id"]
        with self._abrir_conexion() as con:
            fila = self._repositorio.obtener_para_cancelacion(con, solicitud_id)
            _validar_cancelacion(fila, uid)
            _bloquear_contexto_solicitud(
                con, solicitud_id, fila, uid, self._bloquear,
            )
            fila = self._repositorio.obtener_para_cancelacion(con, solicitud_id)
            _validar_cancelacion(fila, uid)
            estado = fila["estado"]
            cancelada = self._repositorio.marcar_cancelada(
                con, solicitud_id, self._reloj(),
            )
            if not cancelada:
                raise ErrorSolicitud(
                    "conflicto",
                    "La solicitud ya fue modificada o cancelada. Actualizá la lista.",
                )
            self._repositorio.liberar_asientos_activos(con, solicitud_id)
            sincronizar_disponibilidad_viaje(con, fila["viaje_id"])
            _registrar_cancelacion(
                con, fila, solicitud_id, uid, estado, self._notificar, self._registrar,
            )
        return {"ok": True, "estado": "cancelada"}


