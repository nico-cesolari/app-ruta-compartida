# Archivo: backend/modulos/pagos/casos_uso/paquetes.py
"""Casos de uso del ciclo operativo de paquetes y envíos."""
from __future__ import annotations

import time
import uuid
from typing import Any

from compartido.dinero import a_centavos, desde_centavos
from compartido.moneda import obtener_adaptador
from compartido.fechas import epoch_a_iso_utc
from compartido.persistencia import bloquear_recurso, conexion
from modulos.identidad.api import obtener_roles
from modulos.notificaciones.api import notificar
from modulos.pagos.persistencia import paquetes as repositorio
from modulos.pagos.paginacion_paquetes import (
    CursorPaquetesInvalido, LimitePaginaInvalido,
)
from modulos.pagos import politicas_paquetes
from modulos.pagos.modelos import PaqueteBody, PaqueteEstadoBody
from modulos.pagos.servicios import SENA_PAQUETE_SEGURIDAD
from modulos.viajes.api import (
    obtener_viaje_para_envio, exigir_sin_bloqueo, ErrorReglaViaje,
)


class ErrorPaquete(Exception):
    """Error de autorización, elegibilidad o transición de un paquete."""

    def __init__(self, codigo: int, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje


class GestorPaquetes:
    """Controlador del ciclo de solicitud, gestión y cancelación de paquetes."""

    def __init__(
        self, abrir_conexion=None, bloquear=None, repositorio_paquetes=None,
        consultar_roles=None, consultar_viaje=None, notificar_usuario=None,
        crear_id=None, reloj=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._bloquear = bloquear or bloquear_recurso
        self._repositorio = repositorio_paquetes or repositorio
        self._consultar_roles = consultar_roles or obtener_roles
        self._consultar_viaje = consultar_viaje or obtener_viaje_para_envio
        self._notificar = notificar_usuario or notificar
        self._crear_id = crear_id or (lambda: uuid.uuid4().hex)
        self._reloj = reloj or time.time

    def configuracion(self) -> dict[str, Any]:
        from modulos.pagos.modelos import MAX_PESO_PAQUETE_KG
        return {
            "sena_seguridad": SENA_PAQUETE_SEGURIDAD,
            "moneda": obtener_adaptador().codigo,
            "moneda_codigo": obtener_adaptador().codigo,
            "moneda_simbolo": obtener_adaptador().simbolo,
            "moneda_decimales": obtener_adaptador().decimales,
            "requiere_pago_previo": True,
            "peso_maximo_kg": MAX_PESO_PAQUETE_KG,
        }

    def solicitar(self, body: PaqueteBody, usuario: dict[str, Any]) -> dict[str, Any]:
        uid = usuario["google_id"]
        _exigir_rol(uid, "pasajero", self._consultar_roles)
        datos = _construir_paquete(body, uid, self._crear_id, self._reloj)
        with self._abrir_conexion() as con:
            # La cancelación del viaje usa el mismo bloqueo. Así una solicitud
            # concurrente no puede insertarse después de cancelar sus paquetes.
            self._bloquear(con, f"viaje:{body.viaje_id}")
            viaje = self._consultar_viaje(con, body.viaje_id)
            _validar_viaje_para_envio(viaje, uid)
            try:
                exigir_sin_bloqueo(con, uid, viaje["conductor_id"])
            except ErrorReglaViaje as error:
                raise ErrorPaquete(403, error.mensaje) from error
            self._repositorio.insertar_paquete(con, datos)
            paquete = self._repositorio.obtener_paquete_presentado(
                con, uid, datos["id"],
            )
            if paquete is None:
                raise RuntimeError(
                    "El paquete se insertó, pero no pudo recuperarse en la misma transacción."
                )
        return paquete

    def listar_mios(self, usuario: dict[str, Any]) -> list[dict[str, Any]]:
        return self._repositorio.listar_paquetes(usuario["google_id"])

    def listar_recibidos(self, usuario: dict[str, Any]) -> list[dict[str, Any]]:
        uid = usuario["google_id"]
        _exigir_rol(uid, "conductor", self._consultar_roles)
        return self._repositorio.listar_paquetes_recibidos_del_conductor(uid)


    def listar_mios_pagina(
        self, usuario: dict[str, Any], cursor: str | None = None,
        limite: int = 30,
    ) -> dict[str, Any]:
        """Devuelve una página acotada sin cargar el historial completo."""
        try:
            with self._abrir_conexion() as con:
                return self._repositorio.listar_paquetes_pagina(
                    con, usuario["google_id"], cursor, limite,
                )
        except (CursorPaquetesInvalido, LimitePaginaInvalido) as error:
            raise ErrorPaquete(422, str(error)) from error

    def listar_recibidos_pagina(
        self, usuario: dict[str, Any], cursor: str | None = None,
        limite: int = 30,
    ) -> dict[str, Any]:
        """Devuelve una página de envíos recibidos tras comprobar el rol."""
        uid = usuario["google_id"]
        _exigir_rol(uid, "conductor", self._consultar_roles)
        try:
            with self._abrir_conexion() as con:
                return self._repositorio.listar_paquetes_recibidos_pagina(
                    con, uid, cursor, limite,
                )
        except (CursorPaquetesInvalido, LimitePaginaInvalido) as error:
            raise ErrorPaquete(422, str(error)) from error

    def cambiar_estado(
        self, paquete_id: str, body: PaqueteEstadoBody, usuario: dict[str, Any]
    ) -> list[dict[str, Any]]:
        """Mantiene la respuesta histórica con la bandeja completa."""
        return self._cambiar_estado(
            paquete_id, body, usuario, devolver_bandeja=True,
        )

    def cambiar_estado_individual(
        self, paquete_id: str, body: PaqueteEstadoBody,
        usuario: dict[str, Any],
    ) -> dict[str, Any]:
        """Devuelve solo el envío actualizado para clientes con listas paginadas."""
        return self._cambiar_estado(
            paquete_id, body, usuario, devolver_bandeja=False,
        )

    def _cambiar_estado(
        self, paquete_id: str, body: PaqueteEstadoBody,
        usuario: dict[str, Any], *, devolver_bandeja: bool,
    ):
        uid = usuario["google_id"]
        _exigir_rol(uid, "conductor", self._consultar_roles)
        with self._abrir_conexion() as con:
            candidato = self._repositorio.obtener_paquete_para_conductor(con, paquete_id)
            if not candidato:
                raise ErrorPaquete(404, "No se encontró un envío de tus viajes.")
            # Se respeta el mismo orden de bloqueo que la cancelación del viaje:
            # primero el viaje y luego el paquete.
            self._bloquear(con, f"viaje:{candidato['viaje_id']}")
            self._bloquear(con, f"paquete:{paquete_id}")
            paquete = self._repositorio.obtener_paquete_para_conductor(con, paquete_id)
            _validar_paquete_para_transicion(paquete, uid)
            _validar_transicion(paquete, body.estado)
            self._persistir_transicion(con, paquete, paquete_id, uid, body.estado)
            if devolver_bandeja:
                return self._repositorio.listar_paquetes_recibidos(con, uid)
            actualizado = self._repositorio.obtener_paquete_recibido_presentado(
                con, uid, paquete_id,
            )
            if actualizado is None:
                raise RuntimeError(
                    "El envío se actualizó, pero no pudo recuperarse dentro de la transacción."
                )
            return actualizado

    def _persistir_transicion(self, con, paquete, paquete_id, uid, estado):
        actualizado = self._repositorio.actualizar_estado(
            con, paquete_id, estado, paquete["estado"]
        )
        if not actualizado:
            raise ErrorPaquete(
                409, "El estado del envío cambió mientras lo gestionabas. "
                "Actualizá la lista e intentá nuevamente.",
            )
        _notificar_transicion(con, paquete, paquete_id, estado, self._notificar)

    def cancelar(self, paquete_id: str, usuario: dict[str, Any]) -> list[dict[str, Any]]:
        uid = usuario["google_id"]
        if not self._repositorio.cancelar_paquete(uid, paquete_id):
            raise ErrorPaquete(404, "No se encontró un paquete pendiente.")
        return self._repositorio.listar_paquetes(uid)

    def cancelar_individual(
        self, paquete_id: str, usuario: dict[str, Any],
    ) -> dict[str, Any]:
        """Cancela y presenta un solo envío dentro de la misma transacción."""
        uid = usuario["google_id"]
        with self._abrir_conexion() as con:
            self._bloquear(con, f"paquete:{paquete_id}")
            cancelado = self._repositorio.cancelar_paquete_en_transaccion(
                con, uid, paquete_id,
            )
            if not cancelado:
                raise ErrorPaquete(404, "No se encontró un paquete pendiente.")
            actualizado = self._repositorio.obtener_paquete_presentado(
                con, uid, paquete_id,
            )
            if actualizado is None:
                raise RuntimeError(
                    "El envío se canceló, pero no pudo recuperarse dentro de la transacción."
                )
        return actualizado


def configuracion_paquetes() -> dict[str, Any]:
    """Fachada compatible de configuración."""
    return GestorPaquetes().configuracion()


def solicitar_paquete(body: PaqueteBody, usuario: dict[str, Any]) -> dict[str, Any]:
    """Fachada compatible de la solicitud."""
    return GestorPaquetes().solicitar(body, usuario)


def _construir_paquete(
    body: PaqueteBody, uid: str, crear_id=None, reloj=None
) -> dict[str, Any]:
    identificador = crear_id or (lambda: uuid.uuid4().hex)
    ahora = reloj or time.time
    creado = int(ahora())
    return {
        **body.model_dump(), "id": identificador(), "usuario_id": uid,
        "creado": creado, "creado_iso": epoch_a_iso_utc(creado),
        "sena_seguridad": desde_centavos(a_centavos(SENA_PAQUETE_SEGURIDAD)),
        "sena_seguridad_centavos": a_centavos(SENA_PAQUETE_SEGURIDAD),
        "moneda_sena_codigo": obtener_adaptador().codigo,
    }


def _validar_viaje_para_envio(viaje, usuario_id: str) -> None:
    motivo = politicas_paquetes.motivo_viaje_no_apto(viaje, usuario_id)
    if motivo:
        codigo, mensaje = motivo
        raise ErrorPaquete(codigo, mensaje)


def listar_mis_paquetes(usuario: dict[str, Any]) -> list[dict[str, Any]]:
    """Fachada compatible del listado propio."""
    return GestorPaquetes().listar_mios(usuario)


def listar_paquetes_recibidos(usuario: dict[str, Any]) -> list[dict[str, Any]]:
    """Fachada compatible del listado recibido por el conductor."""
    return GestorPaquetes().listar_recibidos(usuario)


def cambiar_estado_paquete(
    paquete_id: str, body: PaqueteEstadoBody, usuario: dict[str, Any]
) -> list[dict[str, Any]]:
    """Fachada compatible de la transición de estado."""
    return GestorPaquetes().cambiar_estado(paquete_id, body, usuario)


def _validar_paquete_para_transicion(paquete, conductor_id: str) -> None:
    # RN-066: Solo el conductor propietario del viaje puede gestionar el paquete recibido.
    if not paquete or paquete["conductor_id"] != conductor_id:
        raise ErrorPaquete(404, "No se encontró un envío de tus viajes.")
    # RN-066: Un paquete cancelado no puede volver a aceptar transiciones operativas.
    if paquete["estado"] == "cancelado":
        raise ErrorPaquete(409, "El envío está cancelado.")
    if paquete["estado_viaje"] == "cancelado":
        raise ErrorPaquete(409, "El viaje fue cancelado y no admite nuevas operaciones sobre el envío.")
    # RN-066: El paquete no puede trasladarse hasta que la seña esté abonada y verificada.
    if paquete["estado_pago_sena"] != "pagada":
        raise ErrorPaquete(
            409, "La seña debe estar abonada y verificada antes de trasladar el paquete."
        )


def _validar_transicion(paquete, estado_nuevo: str) -> None:
    detalle = politicas_paquetes.motivo_transicion_invalida(
        paquete["estado"], estado_nuevo
    )
    # RN-066: La transición debe respetar la secuencia operativa permitida para el paquete.
    if detalle:
        raise ErrorPaquete(409, detalle)


def _notificar_transicion(
    con, paquete, paquete_id: str, estado: str, notificar_usuario=None
) -> None:
    enviar = notificar if notificar_usuario is None else notificar_usuario
    titulo = "Envío aceptado" if estado == "aceptado" else "Paquete entregado"
    cuerpo = _mensaje_transicion(paquete, estado)
    enviar(
        con, paquete["usuario_id"], f"paquete_{estado}", titulo, cuerpo,
        "paquete", paquete_id, enviar_push=False,
    )


def _mensaje_transicion(paquete, estado: str) -> str:
    if estado == "aceptado":
        return "El conductor aceptó llevar tu paquete."
    return f"El conductor indicó que el paquete fue entregado a {paquete['destinatario']}."


def cancelar_mi_paquete(
    paquete_id: str, usuario: dict[str, Any]
) -> list[dict[str, Any]]:
    """Fachada compatible de la cancelación por el propietario."""
    return GestorPaquetes().cancelar(paquete_id, usuario)


def _exigir_rol(usuario_id: str, rol: str, consultar_roles=None) -> None:
    obtener = obtener_roles if consultar_roles is None else consultar_roles
    # RN-003: La operación de paquetes requiere que el usuario tenga habilitado el rol correspondiente.
    if rol not in obtener(usuario_id):
        texto = (
            "Necesitás el rol pasajero para solicitar el envío de un paquete."
            if rol == "pasajero"
            else "Necesitás el rol conductor para gestionar envíos."
        )
        raise ErrorPaquete(403, texto)
