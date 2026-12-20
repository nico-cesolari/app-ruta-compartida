# Archivo: backend/modulos/viajes/casos_uso/propuestas_parciales.py
"""Gestión transaccional de propuestas parciales de reservas grupales."""

from __future__ import annotations

import json
from datetime import datetime, timedelta
from typing import Any

from compartido.fechas import normalizar_iso_utc
from compartido.persistencia import conexion, bloquear_recurso, IntegrityError
from modulos.identidad.api import exigir_rol
from modulos.notificaciones.api import notificar
from modulos.viajes.utilidades import ahora_iso
from modulos.viajes.estado_asientos import sincronizar_disponibilidad_viaje
from modulos.viajes.casos_uso.actividades import registrar_actividad
from modulos.viajes.casos_uso import solicitudes as casos
from modulos.viajes.casos_uso import solicitudes_creacion as reglas
from modulos.viajes.persistencia import solicitudes as repositorio


def _fecha_utc(valor: object) -> datetime:
    normalizado = normalizar_iso_utc(valor)
    return datetime.fromisoformat(normalizado.replace("Z", "+00:00"))


def _iso_utc(valor: datetime) -> str:
    return valor.isoformat(timespec="seconds").replace("+00:00", "Z")


def _leer_lista(valor: object) -> list:
    if isinstance(valor, list):
        return valor
    if not isinstance(valor, str) or not valor.strip():
        return []
    try:
        resultado = json.loads(valor)
    except (TypeError, ValueError):
        return []
    return resultado if isinstance(resultado, list) else []


def _calcular_vencimiento(fecha_salida: object, instante: object) -> str:
    ahora = _fecha_utc(instante)
    salida = _fecha_utc(fecha_salida)
    vencimiento = min(ahora + timedelta(hours=12), salida)

    if vencimiento <= ahora:
        raise casos.ErrorSolicitud(
            "conflicto",
            "El viaje ya no tiene tiempo suficiente para recibir una propuesta.",
        )

    return _iso_utc(vencimiento)


def _cancelar_propuesta_en_con(
    con,
    fila,
    instante: str,
    motivo: str,
    cancelada_por: str | None,
    vencida: bool,
    notificar_usuario=None,
    registrar=None,
    bloquear=None,
) -> bool:
    enviar = notificar if notificar_usuario is None else notificar_usuario
    guardar = registrar_actividad if registrar is None else registrar

    # Serializa la liberación de las identidades con cualquier nueva reserva
    # que esté intentando registrar a las mismas personas.
    if bloquear is not None:
        pasajeros = _leer_lista(fila["pasajeros_json"])
        if not pasajeros:
            pasajeros = [{"usuario_id": fila["pasajero_id"]}]
        hashes_anteriores = repositorio.listar_identidades_activas(
            con, fila["id"],
        )
        reglas._bloquear_identidades_pasajeros(
            con,
            pasajeros,
            bloquear,
            hashes_adicionales=hashes_anteriores,
        )

    cursor = con.execute(
        """UPDATE solicitudes_reserva
           SET estado = 'cancelada',
               actualizado = ?,
               cancelada_por = ?,
               motivo_cancelacion = ?,
               propuesta_cantidad_asientos = NULL,
               propuesta_asientos_ids = NULL,
               propuesta_vencimiento = NULL
           WHERE id = ?
             AND estado = 'pendiente'
             AND propuesta_cantidad_asientos IS NOT NULL""",
        (instante, cancelada_por, motivo, fila["id"]),
    )

    if cursor.rowcount != 1:
        return False

    repositorio.liberar_asientos_activos(con, fila["id"])
    repositorio.liberar_identidades_activas(con, fila["id"])
    sincronizar_disponibilidad_viaje(con, fila["viaje_id"])

    if vencida:
        detalle_pasajero = (
            "La propuesta del conductor venció y la reserva se canceló."
        )
        detalle_conductor = (
            "La propuesta parcial venció sin confirmación del organizador."
        )
        enviar(
            con, fila["pasajero_id"], "reserva_propuesta_vencida",
            "La propuesta venció", detalle_pasajero, "solicitud", fila["id"],
        )
        enviar(
            con, fila["conductor_id"], "reserva_propuesta_vencida",
            "La propuesta venció", detalle_conductor, "solicitud", fila["id"],
        )
    else:
        detalle_pasajero = "Rechazaste la propuesta. La reserva fue cancelada."
        detalle_conductor = "El organizador rechazó la propuesta parcial."
        enviar(
            con, fila["pasajero_id"], "reserva_propuesta_rechazada",
            "Propuesta rechazada", detalle_pasajero, "solicitud", fila["id"],
        )
        enviar(
            con, fila["conductor_id"], "reserva_propuesta_rechazada",
            "Propuesta rechazada", detalle_conductor, "solicitud", fila["id"],
        )

    guardar(
        con, fila["pasajero_id"], "reserva_propuesta_cancelada",
        "La propuesta parcial terminó", detalle_pasajero, fila["id"],
    )
    guardar(
        con, fila["conductor_id"], "reserva_propuesta_cancelada",
        "La propuesta parcial terminó", detalle_conductor, fila["id"],
    )
    return True


class GestorPropuestasParciales:
    """Coordina propuestas del conductor y respuestas del organizador."""

    def __init__(
        self,
        abrir_conexion=None,
        bloquear=None,
        autorizar_rol=None,
        repositorio_solicitudes=None,
        notificar_usuario=None,
        registrar=None,
        reloj=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._bloquear = bloquear or bloquear_recurso
        self._autorizar = autorizar_rol or exigir_rol
        self._repositorio = repositorio_solicitudes or repositorio
        self._notificar = notificar if notificar_usuario is None else notificar_usuario
        self._registrar = registrar_actividad if registrar is None else registrar
        self._reloj = reloj or ahora_iso

    def proponer_parcial(
        self,
        solicitud_id: str,
        body,
        usuario: dict[str, Any],
    ) -> dict[str, Any]:
        """El conductor ofrece menos asientos sin aceptar todavía la reserva."""
        uid = usuario["google_id"]

        with self._abrir_conexion() as con:
            self._autorizar(con, uid, "conductor")

            fila = self._repositorio.buscar_para_decision(con, solicitud_id)
            if not fila:
                raise casos.ErrorSolicitud(
                    "no_encontrada", "Solicitud no encontrada."
                )
            if fila["conductor_id"] != uid:
                raise casos.ErrorSolicitud(
                    "sin_permiso",
                    "No tenés permiso para gestionar esta solicitud.",
                )

            casos._bloquear_contexto_solicitud(
                con, solicitud_id, fila, uid, self._bloquear,
            )

            fila = self._repositorio.buscar_para_decision(con, solicitud_id)
            if not fila or fila["conductor_id"] != uid:
                raise casos.ErrorSolicitud(
                    "no_encontrada", "Solicitud no encontrada."
                )
            if fila["estado"] != "pendiente":
                raise casos.ErrorSolicitud(
                    "conflicto", "La solicitud ya fue resuelta."
                )
            if fila["propuesta_cantidad_asientos"] is not None:
                raise casos.ErrorSolicitud(
                    "conflicto",
                    "La solicitud ya tiene una propuesta parcial pendiente.",
                )
            if not casos._viaje_admite_reservas(fila):
                raise casos.ErrorSolicitud(
                    "conflicto", "El viaje ya no admite reservas."
                )

            cantidad_original = int(fila["cantidad_asientos"])
            cantidad_propuesta = int(body.cantidad_asientos)

            if cantidad_propuesta < 1 or cantidad_propuesta >= cantidad_original:
                raise casos.ErrorSolicitud(
                    "dato_invalido",
                    "La propuesta debe ofrecer al menos un asiento y menos que la solicitud original.",
                )

            asientos_originales = _leer_lista(fila["asientos_ids"])
            if (
                len(asientos_originales) != cantidad_original
                or len(set(asientos_originales)) != cantidad_original
                or not all(
                    isinstance(item, str) and item.strip()
                    for item in asientos_originales
                )
            ):
                raise casos.ErrorSolicitud(
                    "conflicto",
                    "La solicitud no tiene todos sus asientos asignados. Actualizá el viaje.",
                )

            instante = self._reloj()
            vencimiento = _calcular_vencimiento(
                fila["fecha_salida"], instante,
            )
            asientos_propuestos = asientos_originales[:cantidad_propuesta]

            con.execute("SAVEPOINT crear_propuesta_parcial")
            try:
                actualizado = con.execute(
                    """UPDATE solicitudes_reserva
                       SET propuesta_cantidad_asientos = ?,
                           propuesta_asientos_ids = ?,
                           propuesta_vencimiento = ?,
                           actualizado = ?
                       WHERE id = ?
                         AND estado = 'pendiente'
                         AND propuesta_cantidad_asientos IS NULL""",
                    (
                        cantidad_propuesta,
                        json.dumps(asientos_propuestos, ensure_ascii=False),
                        vencimiento,
                        instante,
                        solicitud_id,
                    ),
                )

                if actualizado.rowcount != 1:
                    raise casos.ErrorSolicitud(
                        "conflicto",
                        "La solicitud cambió mientras preparabas la propuesta.",
                    )

                self._repositorio.reemplazar_asientos_activos(
                    con, fila["viaje_id"], solicitud_id, asientos_propuestos,
                )
                sincronizar_disponibilidad_viaje(con, fila["viaje_id"])

            except IntegrityError as error:
                con.execute("ROLLBACK TO SAVEPOINT crear_propuesta_parcial")
                con.execute("RELEASE SAVEPOINT crear_propuesta_parcial")
                raise casos.ErrorSolicitud(
                    "conflicto",
                    "Los asientos ofrecidos dejaron de estar disponibles.",
                ) from error
            except BaseException:
                con.execute("ROLLBACK TO SAVEPOINT crear_propuesta_parcial")
                con.execute("RELEASE SAVEPOINT crear_propuesta_parcial")
                raise

            con.execute("RELEASE SAVEPOINT crear_propuesta_parcial")

            detalle = (
                f"El conductor te ofrece {cantidad_propuesta} "
                f"{'asiento' if cantidad_propuesta == 1 else 'asientos'} "
                f"en lugar de los {cantidad_original} solicitados. "
                "Elegí quiénes viajan para confirmar."
            )
            self._notificar(
                con, fila["pasajero_id"], "reserva_propuesta_parcial",
                "El conductor hizo una propuesta", detalle,
                "solicitud", solicitud_id,
            )
            self._registrar(
                con, uid, "reserva_propuesta_parcial",
                "Ofreciste menos asientos", detalle, solicitud_id,
            )
            self._registrar(
                con, fila["pasajero_id"], "reserva_propuesta_parcial",
                "El conductor hizo una propuesta", detalle, solicitud_id,
            )

        return {
            "solicitud_id": solicitud_id,
            "ok": True,
            "estado": "pendiente",
            "propuesta_cantidad_asientos": cantidad_propuesta,
            "propuesta_asientos_ids": asientos_propuestos,
            "propuesta_vencimiento": vencimiento,
        }

    def responder_propuesta(
        self,
        solicitud_id: str,
        body,
        usuario: dict[str, Any],
    ) -> dict[str, Any]:
        """El organizador confirma pasajeros concretos o rechaza la propuesta."""
        uid = usuario["google_id"]

        with self._abrir_conexion() as con:
            fila = self._repositorio.buscar_para_decision(con, solicitud_id)
            if not fila:
                raise casos.ErrorSolicitud(
                    "no_encontrada", "Solicitud no encontrada."
                )
            if fila["pasajero_id"] != uid:
                raise casos.ErrorSolicitud(
                    "sin_permiso",
                    "Solo quien creó la reserva puede responder la propuesta.",
                )

            casos._bloquear_contexto_solicitud(
                con, solicitud_id, fila, uid, self._bloquear,
            )

            fila = self._repositorio.buscar_para_decision(con, solicitud_id)
            if not fila or fila["pasajero_id"] != uid:
                raise casos.ErrorSolicitud(
                    "no_encontrada", "Solicitud no encontrada."
                )
            if (
                fila["estado"] != "pendiente"
                or fila["propuesta_cantidad_asientos"] is None
                or not fila["propuesta_vencimiento"]
            ):
                raise casos.ErrorSolicitud(
                    "conflicto", "Esta solicitud ya no tiene una propuesta activa."
                )

            instante = self._reloj()
            if _fecha_utc(fila["propuesta_vencimiento"]) <= _fecha_utc(instante):
                cancelada = _cancelar_propuesta_en_con(
                    con, fila, instante,
                    "La propuesta parcial venció sin confirmación.",
                    None, True, self._notificar, self._registrar,
                    self._bloquear,
                )
                return {
                    "solicitud_id": solicitud_id,
                    "ok": False,
                    "estado": "cancelada" if cancelada else fila["estado"],
                    "motivo": "La propuesta venció y la reserva se canceló.",
                }

            if body.accion == "rechazar":
                cancelada = _cancelar_propuesta_en_con(
                    con, fila, instante,
                    "El organizador rechazó la propuesta parcial.",
                    uid, False, self._notificar, self._registrar,
                    self._bloquear,
                )
                return {
                    "solicitud_id": solicitud_id,
                    "ok": cancelada,
                    "estado": "cancelada" if cancelada else fila["estado"],
                }

            pasajeros_originales = _leer_lista(fila["pasajeros_json"])
            cantidad_original = int(fila["cantidad_asientos"])
            cantidad_propuesta = int(fila["propuesta_cantidad_asientos"])
            indices = list(body.pasajeros_indices)

            if (
                len(pasajeros_originales) != cantidad_original
                or not all(isinstance(item, dict) for item in pasajeros_originales)
            ):
                raise casos.ErrorSolicitud(
                    "conflicto",
                    "No se pudo recuperar la lista original de pasajeros.",
                )

            if (
                len(indices) != cantidad_propuesta
                or len(set(indices)) != len(indices)
                or any(
                    not isinstance(indice, int)
                    or indice < 0
                    or indice >= len(pasajeros_originales)
                    for indice in indices
                )
            ):
                raise casos.ErrorSolicitud(
                    "dato_invalido",
                    f"Seleccioná exactamente {cantidad_propuesta} pasajeros.",
                )

            pasajeros_seleccionados = [
                pasajeros_originales[indice] for indice in indices
            ]
            asientos_propuestos = _leer_lista(
                fila["propuesta_asientos_ids"],
            )

            if (
                len(asientos_propuestos) != cantidad_propuesta
                or len(set(asientos_propuestos)) != cantidad_propuesta
                or not all(
                    isinstance(item, str) and item.strip()
                    for item in asientos_propuestos
                )
            ):
                raise casos.ErrorSolicitud(
                    "conflicto",
                    "Los asientos ofrecidos ya no están disponibles.",
                )

            fila_final = dict(fila)
            fila_final["cantidad_asientos"] = cantidad_propuesta
            fila_final["asientos_ids"] = json.dumps(
                asientos_propuestos, ensure_ascii=False,
            )
            error_aceptacion = casos._validar_aceptacion(fila_final)
            if error_aceptacion:
                raise casos.ErrorSolicitud(
                    "conflicto", error_aceptacion["motivo"],
                )

            hashes_nuevos = reglas._hashes_identidades_pasajeros(
                pasajeros_seleccionados,
            )
            hashes_anteriores = self._repositorio.listar_identidades_activas(
                con, solicitud_id,
            )
            reglas._bloquear_identidades_pasajeros(
                con,
                pasajeros_originales + pasajeros_seleccionados,
                self._bloquear,
                hashes_adicionales=hashes_anteriores,
            )

            pasajeros_json = json.dumps(
                pasajeros_seleccionados, ensure_ascii=False,
            )
            asientos_json = json.dumps(
                asientos_propuestos, ensure_ascii=False,
            )

            con.execute("SAVEPOINT confirmar_propuesta_parcial")
            try:
                # Excluimos temporalmente la propia solicitud para validar
                # que los pasajeros elegidos no tengan otro viaje superpuesto.
                self._repositorio.liberar_identidades_activas(
                    con, solicitud_id,
                )
                reglas._validar_superposicion(
                    con, dict(fila), pasajeros_seleccionados, hashes_nuevos,
                )

                actualizado = con.execute(
                    """UPDATE solicitudes_reserva
                       SET cantidad_asientos = ?,
                           asientos_ids = ?,
                           pasajeros_json = ?,
                           estado = 'aceptada',
                           actualizado = ?,
                           propuesta_cantidad_asientos = NULL,
                           propuesta_asientos_ids = NULL,
                           propuesta_vencimiento = NULL
                       WHERE id = ?
                         AND estado = 'pendiente'
                         AND propuesta_cantidad_asientos = ?""",
                    (
                        cantidad_propuesta,
                        asientos_json,
                        pasajeros_json,
                        instante,
                        solicitud_id,
                        cantidad_propuesta,
                    ),
                )

                if actualizado.rowcount != 1:
                    raise casos.ErrorSolicitud(
                        "conflicto",
                        "La propuesta dejó de estar activa. Actualizá la reserva.",
                    )

                self._repositorio.reemplazar_asientos_activos(
                    con, fila["viaje_id"], solicitud_id, asientos_propuestos,
                )
                self._repositorio.registrar_identidades_activas(
                    con, solicitud_id, hashes_nuevos,
                )
                sincronizar_disponibilidad_viaje(con, fila["viaje_id"])

            except reglas.ErrorSolicitudCreacion as error:
                con.execute("ROLLBACK TO SAVEPOINT confirmar_propuesta_parcial")
                con.execute("RELEASE SAVEPOINT confirmar_propuesta_parcial")
                codigo = {
                    403: "sin_permiso",
                    409: "conflicto",
                    422: "dato_invalido",
                }.get(error.codigo, "dato_invalido")
                raise casos.ErrorSolicitud(codigo, error.mensaje) from error
            except IntegrityError as error:
                con.execute("ROLLBACK TO SAVEPOINT confirmar_propuesta_parcial")
                con.execute("RELEASE SAVEPOINT confirmar_propuesta_parcial")
                raise casos.ErrorSolicitud(
                    "conflicto",
                    "Los asientos o las identidades dejaron de estar disponibles.",
                ) from error
            except BaseException:
                con.execute("ROLLBACK TO SAVEPOINT confirmar_propuesta_parcial")
                con.execute("RELEASE SAVEPOINT confirmar_propuesta_parcial")
                raise

            con.execute("RELEASE SAVEPOINT confirmar_propuesta_parcial")

            fila_final["cantidad_asientos"] = cantidad_propuesta
            fila_final["asientos_ids"] = asientos_json
            fila_final["pasajeros_json"] = pasajeros_json
            fila_final["propuesta_cantidad_asientos"] = None
            fila_final["propuesta_asientos_ids"] = None
            fila_final["propuesta_vencimiento"] = None

            resumen = (
                f"{fila['origen']} → {fila['destino']} · "
                f"{cantidad_propuesta} "
                f"{'asiento' if cantidad_propuesta == 1 else 'asientos'}"
            )
            detalle_conductor = (
                f"El organizador confirmó la propuesta de "
                f"{cantidad_propuesta} "
                f"{'asiento' if cantidad_propuesta == 1 else 'asientos'}."
            )

            self._notificar(
                con,
                fila["conductor_id"],
                "reserva_aceptada",
                "Reserva confirmada",
                detalle_conductor,
                "solicitud",
                solicitud_id,
            )
            self._registrar(
                con,
                uid,
                "reserva_aceptada",
                "Confirmaste la propuesta",
                resumen,
                solicitud_id,
            )
            self._registrar(
                con,
                fila["conductor_id"],
                "reserva_aceptada",
                "El organizador confirmó la reserva",
                resumen,
                solicitud_id,
            )

        return {
            "solicitud_id": solicitud_id,
            "ok": True,
            "estado": "aceptada",
            "cantidad_asientos": cantidad_propuesta,
            "pasajeros": pasajeros_seleccionados,
        }


def expirar_propuestas_parciales() -> int:
    """Cancela las propuestas vencidas desde el proceso worker."""
    instante = ahora_iso()
    limite = normalizar_iso_utc(instante)
    cantidad_expirada = 0

    with conexion() as con:
        candidatas = con.execute(
            """SELECT id FROM solicitudes_reserva
               WHERE estado = 'pendiente'
                 AND propuesta_vencimiento IS NOT NULL
                 AND propuesta_vencimiento <= ?
               ORDER BY propuesta_vencimiento, id""",
            (limite,),
        ).fetchall()

        for candidata in candidatas:
            solicitud_id = str(candidata["id"])
            fila = repositorio.buscar_para_decision(con, solicitud_id)
            if not fila:
                continue

            casos._bloquear_contexto_solicitud(
                con, solicitud_id, fila, fila["conductor_id"], bloquear_recurso,
            )

            fila = repositorio.buscar_para_decision(con, solicitud_id)
            if (
                not fila
                or fila["estado"] != "pendiente"
                or not fila["propuesta_vencimiento"]
            ):
                continue

            if _fecha_utc(fila["propuesta_vencimiento"]) > _fecha_utc(instante):
                continue

            if _cancelar_propuesta_en_con(
                con,
                fila,
                instante,
                "La propuesta parcial venció sin confirmación.",
                None,
                True,
                bloquear=bloquear_recurso,
            ):
                cantidad_expirada += 1

    return cantidad_expirada
