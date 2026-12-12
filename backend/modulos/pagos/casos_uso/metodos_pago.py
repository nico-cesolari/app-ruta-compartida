# Archivo: backend/modulos/pagos/casos_uso/metodos_pago.py
"""Casos de uso para configurar métodos de pago y cobro."""
from __future__ import annotations

import re
import time
import uuid
from typing import Any

from compartido.fechas import epoch_a_iso_utc
from modulos.identidad.api import conductor_habilitado, obtener_roles
from modulos.pagos.persistencia import metodos_pago as repositorio
from modulos.pagos.modelos import MetodoPagoBody
from modulos.pagos.politicas_enlaces import es_enlace_mercado_pago_seguro


class ErrorMetodoPago(Exception):
    """Error de permisos, entrada o existencia de un método de pago."""

    def __init__(self, codigo: int, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje


class GestorMetodosPago:
    """Controlador del agregado de métodos de pago y cobro."""

    def __init__(
        self, repositorio_metodos=None, consultar_roles=None,
        validar_conductor=None, crear_id=None, reloj=None,
    ):
        self._repositorio = repositorio_metodos or repositorio
        self._consultar_roles = consultar_roles or obtener_roles
        self._conductor_habilitado = validar_conductor or conductor_habilitado
        self._crear_id = crear_id or (lambda: uuid.uuid4().hex)
        self._reloj = reloj or time.time

    def _exigir_finalidad(self, usuario, finalidad):
        _exigir_finalidad(usuario, finalidad, self._consultar_roles, self._conductor_habilitado)

    def listar(self, usuario: dict[str, Any], finalidad: str) -> list[dict[str, Any]]:
        # RN-073: Cada método debe declararse con una finalidad permitida: pago o cobro.
        if finalidad not in ("pago", "cobro"):
            raise ErrorMetodoPago(422, "La finalidad debe ser pago o cobro.")
        self._exigir_finalidad(usuario, finalidad)
        return self._repositorio.listar_metodos_pago(usuario["google_id"], finalidad)

    def agregar(self, body: MetodoPagoBody, usuario: dict[str, Any]) -> list[dict[str, Any]]:
        self._exigir_finalidad(usuario, body.finalidad)
        # RN-073: Las tarjetas se admiten como medio de pago, pero no como medio para recibir cobros.
        if body.finalidad == "cobro" and body.tipo == "tarjeta":
            raise ErrorMetodoPago(422, "Para cobrar usá Mercado Pago, transferencia o efectivo.")
        try:
            datos = _datos_metodo(body, usuario, self._crear_id, self._reloj)
        except ValueError as error:
            raise ErrorMetodoPago(422, str(error)) from error
        self._repositorio.agregar_metodo_pago(datos)
        return self._repositorio.listar_metodos_pago(usuario["google_id"], body.finalidad)

    def marcar_principal(self, metodo_id: str, finalidad: str, usuario: dict[str, Any]):
        self._exigir_finalidad(usuario, finalidad)
        uid = usuario["google_id"]
        if not self._repositorio.marcar_metodo_principal(uid, metodo_id, finalidad):
            raise ErrorMetodoPago(404, "Método no encontrado.")
        return self._repositorio.listar_metodos_pago(uid, finalidad)

    def eliminar(self, metodo_id: str, finalidad: str, usuario: dict[str, Any]):
        self._exigir_finalidad(usuario, finalidad)
        uid = usuario["google_id"]
        if not self._repositorio.eliminar_metodo_pago(uid, metodo_id, finalidad):
            raise ErrorMetodoPago(404, "Método no encontrado.")
        return self._repositorio.listar_metodos_pago(uid, finalidad)


def listar_metodos(usuario: dict[str, Any], finalidad: str) -> list[dict[str, Any]]:
    """Fachada compatible del caso de uso de consulta."""
    return GestorMetodosPago().listar(usuario, finalidad)


def agregar_metodo(body: MetodoPagoBody, usuario: dict[str, Any]) -> list[dict[str, Any]]:
    """Fachada compatible del caso de uso de alta."""
    return GestorMetodosPago().agregar(body, usuario)


def _validar_referencia_mercadopago(referencia: str) -> str:
    """Solo acepta enlaces HTTPS oficiales que puede abrir el QR de cobro."""
    valor = referencia.strip()
    if not es_enlace_mercado_pago_seguro(valor):
        raise ValueError("Ingresá un enlace HTTPS válido de Mercado Pago.")
    return valor


def _datos_metodo(
    body: MetodoPagoBody, usuario: dict[str, Any], crear_id=None, reloj=None
) -> dict[str, Any]:
    identificador = crear_id or (lambda: uuid.uuid4().hex)
    obtener_tiempo = reloj or time.time
    titular = body.titular.strip()
    referencia = (body.referencia or "").strip() or None

    # Compatibilidad: versiones anteriores enviaban el link MP dentro de titular.
    if body.finalidad == "cobro" and body.tipo == "mercadopago":
        referencia = _validar_referencia_mercadopago(referencia or titular)
        titular = "Mercado Pago"

    if body.finalidad == "cobro" and body.tipo == "transferencia":
        identificador = "".join(titular.split()) if titular.replace(" ", "").isdigit() else titular
        alias_valido = re.fullmatch(r"[A-Za-z0-9.-]{6,20}", identificador) is not None
        clave_numerica_valida = re.fullmatch(r"\d{22}", identificador) is not None
        if not (alias_valido or clave_numerica_valida):
            raise ValueError(
                "Ingresá un alias de 6 a 20 caracteres o un CBU/CVU de 22 dígitos."
            )
        titular = identificador

    if not titular:
        raise ValueError("Ingresá el titular o nombre del método.")

    creado = int(obtener_tiempo())
    return {
        "id": identificador(), "usuario_id": usuario["google_id"],
        "tipo": body.tipo, "titular": titular,
        "ultimos4": body.ultimos4, "marca": body.marca,
        "creado": creado, "creado_iso": epoch_a_iso_utc(creado),
        "finalidad": body.finalidad, "referencia": referencia,
    }


def marcar_principal(
    metodo_id: str, finalidad: str, usuario: dict[str, Any]
) -> list[dict[str, Any]]:
    """Fachada compatible del caso de uso de selección principal."""
    return GestorMetodosPago().marcar_principal(metodo_id, finalidad, usuario)


def eliminar_metodo(
    metodo_id: str, finalidad: str, usuario: dict[str, Any]
) -> list[dict[str, Any]]:
    """Fachada compatible del caso de uso de eliminación."""
    return GestorMetodosPago().eliminar(metodo_id, finalidad, usuario)


def _exigir_finalidad(
    usuario: dict[str, Any], finalidad: str, consultar_roles=None, validar_conductor=None
) -> None:
    obtener_roles_usuario = obtener_roles if consultar_roles is None else consultar_roles
    habilitado = conductor_habilitado if validar_conductor is None else validar_conductor
    usuario_id = usuario["google_id"]
    roles = obtener_roles_usuario(usuario_id)
    # RN-003: Para configurar medios de cobro, la cuenta debe tener el rol conductor habilitado y su licencia vigente.
    if finalidad == "cobro" and (
        "conductor" not in roles or not habilitado(usuario_id)
    ):
        raise ErrorMetodoPago(
            403, "Necesitás tener una licencia vigente y el rol conductor para configurar cobros."
        )
    # RN-003: Para configurar medios de pago, la cuenta debe tener habilitado el rol pasajero.
    if finalidad == "pago" and "pasajero" not in roles:
        raise ErrorMetodoPago(403, "Necesitás el rol pasajero para configurar pagos.")
