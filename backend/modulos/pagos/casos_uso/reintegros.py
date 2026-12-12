# Archivo: backend/modulos/pagos/casos_uso/reintegros.py
"""Solicitud y conciliación de reintegros de señas con Mercado Pago."""
from __future__ import annotations

import time
from decimal import Decimal, InvalidOperation
from typing import Any
from urllib.parse import quote

from compartido.dinero import a_centavos
from compartido.moneda import obtener_adaptador
from modulos.pagos.errores import ErrorServicioPago
from modulos.pagos.persistencia import reintegros as repositorio
from modulos.pagos.servicios import mercadopago_request


class GestorReintegros:
    """Orquesta reintegros con idempotencia, lease y confirmación del proveedor."""

    def __init__(
        self, repositorio_reintegros=None, solicitar_pago=None,
        reloj_epoch=None, lease_segundos: int = 90,
    ) -> None:
        self._repositorio = repositorio_reintegros or repositorio
        self._solicitar_pago = solicitar_pago or mercadopago_request
        self._reloj = reloj_epoch or time.time
        self._lease_segundos = max(30, int(lease_segundos))

    def solicitar(self, reintegro_id: str, actor_id: str) -> dict[str, Any]:
        """Verifica el pago, consulta devoluciones existentes y solicita la devolución."""
        reservado = self._repositorio.reservar_solicitud(
            reintegro_id, actor_id, int(self._reloj()), self._lease_segundos,
        )
        if reservado is None:
            raise ErrorServicioPago(404, "No se encontró el reintegro solicitado.")
        if reservado.get("ya_reintegrado"):
            return _presentar_resultado(reservado, ya_reintegrado=True)
        if reservado.get("ocupado"):
            raise ErrorServicioPago(
                409, "Otro operador ya está procesando este reintegro. Actualizá su estado.",
            )
        if reservado.get("estado_no_operable"):
            raise ErrorServicioPago(
                409, "El reintegro no se encuentra en un estado que permita operar.",
            )

        lease = reservado["lease_token_operacion"]
        try:
            resultado = self._procesar(reservado)
            guardado = self._repositorio.registrar_resultado(
                reintegro_id, lease, actor_id,
                resultado["estado"], resultado.get("estado_proveedor"),
                resultado.get("referencia_reintegro"), resultado.get("detalle"),
            )
            if not guardado:
                raise ErrorServicioPago(
                    409, "La reserva de operación venció. Consultá el historial antes de reintentar.",
                )
            return _presentar_resultado({**reservado, **resultado})
        except ErrorServicioPago as error:
            requiere_revision = error.codigo not in (502, 503)
            self._repositorio.registrar_error(
                reintegro_id, lease, actor_id,
                error.mensaje, requiere_revision=requiere_revision,
            )
            raise
        except Exception as error:
            self._repositorio.registrar_error(
                reintegro_id, lease, actor_id,
                "No se pudo confirmar la respuesta de Mercado Pago.",
                requiere_revision=False,
            )
            raise ErrorServicioPago(
                503, "No se pudo confirmar el resultado del reintegro. "
                "La operación conserva su clave para un reintento seguro.",
            ) from error

    def _procesar(self, reintegro: dict[str, Any]) -> dict[str, Any]:
        pago_id = str(reintegro.get("pago_id") or "").strip()
        moneda = str(reintegro.get("moneda_codigo") or "").strip().upper()
        clave = str(reintegro.get("clave_idempotencia") or "").strip()
        if (
            not clave or len(clave) > 128 or not clave.isascii()
            or any(ord(caracter) < 33 or ord(caracter) > 126 for caracter in clave)
        ):
            raise ErrorServicioPago(
                409, "El reintegro no tiene una clave de idempotencia válida.",
            )
        try:
            importe_original = reintegro.get("importe_centavos")
            if isinstance(importe_original, bool):
                raise ValueError("Los centavos no pueden ser booleanos.")
            importe_decimal = Decimal(str(importe_original))
            if (
                not importe_decimal.is_finite()
                or importe_decimal != importe_decimal.to_integral_value()
                or importe_decimal <= 0
                or not pago_id
            ):
                raise ValueError("Datos monetarios incompletos.")
            importe = int(importe_decimal)
            obtener_adaptador(moneda)
        except (InvalidOperation, TypeError, ValueError) as error:
            raise ErrorServicioPago(
                409, "El reintegro no tiene un pago, importe entero en centavos o moneda válidos.",
            ) from error

        ruta_pago = "/v1/payments/" + quote(pago_id, safe="")
        pago = self._solicitar_pago("GET", ruta_pago)
        _validar_pago_original(
            pago, pago_id, str(reintegro.get("paquete_id") or ""),
            moneda, importe,
        )

        reembolsos = self._solicitar_pago("GET", ruta_pago + "/refunds")
        existente = _buscar_reembolso(reembolsos, pago_id, importe, moneda)
        if existente:
            return existente
        if str(pago.get("status") or "").lower() == "refunded":
            return {
                "estado": "requiere_revision",
                "estado_proveedor": "refunded",
                "detalle": "El pago figura devuelto, pero no se pudo vincular un reintegro por el importe esperado.",
            }

        respuesta = self._solicitar_pago(
            # Sin campo amount, Mercado Pago interpreta la operación como
            # reintegro total. El importe del pago se verificó antes contra la cola.
            "POST", ruta_pago + "/refunds",
            None,
            headers_adicionales={"X-Idempotency-Key": clave},
        )
        return _validar_respuesta_reembolso(
            respuesta, pago_id, importe, moneda,
        )


def _validar_pago_original(
    pago: dict, pago_id: str, paquete_id: str,
    moneda: str, importe_centavos: int,
) -> None:
    if not isinstance(pago, dict) or str(pago.get("id") or "") != pago_id:
        raise ErrorServicioPago(
            409, "Mercado Pago no devolvió el pago original esperado. El reintegro requiere revisión.",
        )
    if not paquete_id or str(pago.get("external_reference") or "") != paquete_id:
        raise ErrorServicioPago(
            409, "El pago original no pertenece al paquete asociado al reintegro. Se requiere conciliación manual.",
        )
    if str(pago.get("currency_id") or "").upper() != moneda:
        raise ErrorServicioPago(
            409, "La moneda del pago original no coincide con el reintegro registrado.",
        )
    estado = str(pago.get("status") or "").lower()
    if estado not in ("approved", "refunded"):
        raise ErrorServicioPago(
            409, "El pago original no está aprobado o ya no admite un reintegro automático.",
        )
    try:
        importe_original = a_centavos(pago.get("transaction_amount"), codigo=moneda)
    except (TypeError, ValueError) as error:
        raise ErrorServicioPago(
            409, "No se pudo verificar el importe original en Mercado Pago.",
        ) from error
    if importe_original != importe_centavos:
        raise ErrorServicioPago(
            409, "El importe original no coincide con la cola de reintegros. Se requiere conciliación manual.",
        )


def _normalizar_lista_reembolsos(respuesta: Any) -> list[dict]:
    filas = None
    if isinstance(respuesta, list):
        filas = respuesta
    elif isinstance(respuesta, dict):
        for clave in ("results", "refunds", "data"):
            candidato = respuesta.get(clave)
            if isinstance(candidato, list):
                filas = candidato
                break
        if filas is None and respuesta.get("id") is not None:
            filas = [respuesta]

    if filas is None or any(not isinstance(fila, dict) for fila in filas):
        raise ErrorServicioPago(
            502, "Mercado Pago devolvió un formato inesperado al consultar reintegros.",
        )
    return filas


def _buscar_reembolso(
    respuesta: Any, pago_id: str, importe_centavos: int, moneda: str,
) -> dict[str, Any] | None:
    filas = _normalizar_lista_reembolsos(respuesta)
    if not filas:
        return None

    # El GET del proveedor está limitado al pago solicitado. Si el contenido
    # devuelve referencias cruzadas, no se debe suponer que no hay reintegros.
    relacionados = [
        fila for fila in filas
        if str(fila.get("payment_id") or "") == pago_id
    ]
    if len(relacionados) != len(filas):
        raise ErrorServicioPago(
            502, "Mercado Pago devolvió reintegros que no corresponden al pago consultado.",
        )
    if not relacionados:
        raise ErrorServicioPago(
            502, "No se pudo vincular la lista de reintegros con el pago consultado.",
        )

    importe_aprobado = 0
    importe_en_proceso = 0
    referencias_aprobadas = []
    referencias_en_proceso = []
    estados_desconocidos = []

    for fila in relacionados:
        try:
            importe = a_centavos(fila.get("amount"), codigo=moneda)
        except (TypeError, ValueError):
            return {
                "estado": "requiere_revision",
                "estado_proveedor": "invalid_refund_amount",
                "detalle": "Mercado Pago devolvió un reintegro sin un importe verificable.",
            }
        if importe <= 0:
            return {
                "estado": "requiere_revision",
                "estado_proveedor": "invalid_refund_amount",
                "detalle": "Mercado Pago devolvió un reintegro con importe no positivo.",
            }

        estado = str(fila.get("status") or "").lower()
        referencia = str(fila.get("id") or "")
        if estado == "approved":
            if not referencia:
                return {
                    "estado": "requiere_revision",
                    "estado_proveedor": estado,
                    "detalle": "Mercado Pago informó un reintegro aprobado sin identificador verificable.",
                }
            importe_aprobado += importe
            referencias_aprobadas.append(referencia)
        elif estado in ("pending", "processing", "in_process"):
            importe_en_proceso += importe
            if referencia:
                referencias_en_proceso.append(referencia)
        else:
            estados_desconocidos.append(estado or "desconocido")

    importe_total_comprometido = importe_aprobado + importe_en_proceso
    referencias = referencias_aprobadas + referencias_en_proceso
    if importe_aprobado > importe_centavos or importe_total_comprometido > importe_centavos:
        return {
            "estado": "requiere_revision",
            "estado_proveedor": "refund_total_exceeds_payment",
            "referencia_reintegro": ",".join(referencias) or None,
            "detalle": "Los reintegros aprobados o en proceso superan el importe esperado. No se emitió otra devolución.",
        }

    if estados_desconocidos:
        return {
            "estado": "requiere_revision",
            "estado_proveedor": ",".join(estados_desconocidos)[:120],
            "referencia_reintegro": ",".join(referencias) or None,
            "detalle": "Mercado Pago informa un reintegro con estado no reconocido. Se requiere conciliación manual.",
        }

    if importe_aprobado == importe_centavos and importe_en_proceso == 0:
        return {
            "estado": "reintegrado",
            "estado_proveedor": "approved",
            "referencia_reintegro": ",".join(referencias_aprobadas),
        }

    if importe_en_proceso > 0:
        return {
            "estado": "en_proceso",
            "estado_proveedor": "pending",
            "referencia_reintegro": ",".join(referencias) or None,
            "detalle": "Hay reintegros pendientes de resolución. No se inició otra solicitud para evitar duplicaciones.",
        }

    return {
        "estado": "requiere_revision",
        "estado_proveedor": "partial_or_mismatched",
        "referencia_reintegro": ",".join(referencias_aprobadas) or None,
        "detalle": "Los reintegros confirmados no cubren el importe total esperado. Se requiere conciliación manual.",
    }

def _validar_respuesta_reembolso(
    respuesta: dict, pago_id: str, importe_centavos: int, moneda: str,
) -> dict[str, Any]:
    if not isinstance(respuesta, dict):
        raise ErrorServicioPago(
            502, "Mercado Pago no devolvió una respuesta verificable del reintegro.",
        )
    if str(respuesta.get("payment_id") or "") != pago_id:
        raise ErrorServicioPago(
            409, "La respuesta del reintegro no coincide con el pago solicitado.",
        )
    try:
        importe = a_centavos(respuesta.get("amount"), codigo=moneda)
    except (TypeError, ValueError) as error:
        raise ErrorServicioPago(
            409, "No se pudo verificar el importe devuelto por Mercado Pago.",
        ) from error
    if importe != importe_centavos:
        raise ErrorServicioPago(
            409, "Mercado Pago respondió con un importe de reintegro diferente al solicitado.",
        )

    estado = str(respuesta.get("status") or "").lower()
    referencia = str(respuesta.get("id") or "")
    if estado in ("approved", "pending", "processing", "in_process") and not referencia:
        raise ErrorServicioPago(
            409, "Mercado Pago no devolvió un identificador verificable del reintegro.",
        )
    if estado == "approved":
        estado_local = "reintegrado"
        detalle = None
    elif estado in ("pending", "processing", "in_process"):
        estado_local = "en_proceso"
        detalle = "Mercado Pago aceptó la solicitud y todavía la está procesando."
    else:
        estado_local = "requiere_revision"
        detalle = "Mercado Pago no confirmó el reintegro como aprobado."
    return {
        "estado": estado_local,
        "estado_proveedor": estado or "desconocido",
        "referencia_reintegro": referencia or None,
        "detalle": detalle,
    }


def _presentar_resultado(
    reintegro: dict[str, Any], ya_reintegrado: bool = False,
) -> dict[str, Any]:
    return {
        "reintegro_id": reintegro.get("id"),
        "pago_id": reintegro.get("pago_id"),
        "importe_centavos": reintegro.get("importe_centavos"),
        "moneda_codigo": reintegro.get("moneda_codigo"),
        "estado": "reintegrado" if ya_reintegrado else reintegro.get("estado"),
        "estado_proveedor": reintegro.get("estado_proveedor"),
        "referencia_reintegro": reintegro.get("referencia_reintegro"),
        "ya_reintegrado": ya_reintegrado,
    }


def solicitar_reintegro_sena(reintegro_id: str, actor_id: str) -> dict[str, Any]:
    """Fachada pública del caso de uso de reintegros."""
    return GestorReintegros().solicitar(reintegro_id, actor_id)
