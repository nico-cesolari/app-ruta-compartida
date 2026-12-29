# Archivo: backend/modulos/pagos/casos_uso/checkout_paquetes.py
"""Casos de uso de checkout, confirmación y consulta de señas de paquetes."""
from __future__ import annotations

import hashlib
import hmac
import os
import time
import uuid
from typing import Any
from urllib.parse import quote, urlencode

from compartido.dinero import a_centavos, centavos_o_legacy, desde_centavos
from compartido.moneda import obtener_adaptador
from modulos.pagos.persistencia import paquetes as repositorio
from modulos.pagos.servicios import log, mercadopago_request


class ErrorCheckoutPaquete(Exception):
    """Error de existencia, estado o validación del checkout de un paquete."""

    def __init__(self, codigo: int, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje


class GestorCheckoutPaquetes:
    """Coordina preferencias, webhooks firmados y conciliación de señas."""

    def __init__(
        self, repositorio_checkout=None, solicitar_pago=None, registrar_log=None,
        obtener_entorno=None, reloj_epoch=None, crear_token=None,
        duracion_lease_segundos: int = 120,
    ):
        self._repositorio = repositorio_checkout or repositorio
        self._solicitar_pago = solicitar_pago or mercadopago_request
        self._log = registrar_log or log
        self._entorno = obtener_entorno or os.getenv
        self._reloj_epoch = reloj_epoch or time.time
        self._crear_token = crear_token or (lambda: uuid.uuid4().hex)
        self._duracion_lease_segundos = max(30, int(duracion_lease_segundos))

    def crear_checkout(self, paquete_id: str, usuario: dict[str, Any]) -> dict[str, Any]:
        paquete = self._repositorio.obtener_paquete(usuario["google_id"], paquete_id)
        _validar_checkout(paquete)

        # Una preferencia vigente se recupera desde Mercado Pago: no se crea un
        # segundo enlace para una seña que ya tiene un checkout activo.
        preferencia_id = paquete.get("preferencia_pago_sena")
        if preferencia_id:
            preferencia_existente = self._solicitar_pago(
                "GET", f"/checkout/preferences/{quote(str(preferencia_id), safe='')}",
            )
            _validar_preferencia_existente(paquete, preferencia_id, preferencia_existente)
            if preferencia_existente.get("preference_expired") is not True:
                return _presentar_checkout(paquete, preferencia_existente)

            # Antes de reemplazar una preferencia vencida, se consulta si el
            # proveedor ya aprobó un pago cuyo webhook todavía no llegó.
            paquete = _revisar_pagos_aprobados(
                paquete, self._repositorio, self._solicitar_pago,
            )
            _validar_checkout(paquete)

        # Un lease transaccional evita generar preferencias concurrentes para la misma seña.
        token = self._crear_token()
        ahora = int(self._reloj_epoch())
        lease_hasta = ahora + self._duracion_lease_segundos
        reservado = self._repositorio.reservar_checkout_sena(
            paquete_id, token, ahora, lease_hasta,
        )
        if not reservado:
            raise ErrorCheckoutPaquete(
                409,
                "Ya se está preparando un pago para este envío. Esperá un momento y actualizá su estado.",
            )

        respuesta_proveedor_recibida = False
        try:
            preferencia = _construir_preferencia(paquete, usuario)
            creada = self._solicitar_pago(
                "POST", "/checkout/preferences", preferencia,
            )
            respuesta_proveedor_recibida = True
            return _guardar_checkout(
                paquete, creada, self._repositorio, self._log, token=token,
            )
        except Exception as error:
            # Un timeout/503 es ambiguo: el proveedor pudo crear la preferencia sin que llegara la respuesta.
            # Se conserva el lease hasta su vencimiento para evitar una segunda preferencia concurrente.
            respuesta_ambigua = (
                not respuesta_proveedor_recibida
                and getattr(error, "codigo", None) == 503
            )
            if not respuesta_ambigua:
                self._repositorio.liberar_checkout_sena(paquete_id, token)
            raise

    def procesar_webhook(self, firma: str, request_id: str, data_id: str, body: dict[str, Any]):
        secreto = self._entorno("MERCADOPAGO_WEBHOOK_SECRET")
        if not secreto:
            raise ErrorCheckoutPaquete(503, "El webhook de Mercado Pago no está configurado.")
        _validar_firma_webhook(secreto, firma, request_id, data_id)
        return self._confirmar_evento(data_id, body)

    def _confirmar_evento(self, data_id, body):
        if not _es_evento_pago(body):
            return {"ok": True, "ignorado": True}
        # El identificador proviene de un webhook firmado, pero igualmente se
        # codifica como un único segmento de ruta y se contrasta con la respuesta
        # del proveedor antes de tocar cualquier registro financiero.
        identificador = str(data_id or "").strip().lower()
        consulta_ledger = getattr(
            self._repositorio, "pago_sena_ya_registrado", None,
        )
        if identificador and callable(consulta_ledger):
            # Un mismo ID de Mercado Pago solo puede figurar una vez en el
            # ledger global. Los reintentos ya contabilizados no necesitan
            # repetir GET del pago ni GET de la orden comercial.
            if consulta_ledger(str(data_id or "").strip()):
                return {"ok": True, "confirmado": False}
        pago = self._solicitar_pago(
            "GET", f"/v1/payments/{quote(identificador, safe='')}",
        )
        if not isinstance(pago, dict) or str(pago.get("id") or "").lower() != identificador:
            return {"ok": True, "confirmado": False}
        paquete = _paquete_para_confirmar(
            pago, self._repositorio, self._solicitar_pago,
        )
        if not paquete:
            return {"ok": True, "confirmado": False}
        return self._guardar_confirmacion_webhook(paquete, pago, data_id)

    def _guardar_confirmacion_webhook(self, paquete, pago, data_id):
        pago_id = str(pago.get("id") or data_id.lower())
        confirmado = self._repositorio.confirmar_sena_paquete(paquete["id"], pago_id)
        # RN-033: La repetición del webhook no debe volver a ejecutar efectos para un pago ya confirmado.
        if confirmado:
            return {"ok": True, "confirmado": True}
        actualizado = self._repositorio.obtener_paquete_por_id(paquete["id"])
        # RN-033: Si el proveedor reenvía un webhook, se reconoce el mismo identificador de pago sin duplicar la confirmación.
        ya_confirmado = bool(
            actualizado and actualizado.get("estado_pago_sena") == "pagada"
            and str(actualizado.get("pago_sena_id") or "") == pago_id
        )
        if (
            actualizado and actualizado.get("estado_pago_sena") == "pagada"
            and str(actualizado.get("pago_sena_id") or "") != pago_id
        ):
            excedente = self._repositorio.registrar_pago_sena_excedente(
                paquete["id"], pago_id,
                a_centavos(
                    pago.get("transaction_amount"),
                    codigo=_codigo_moneda_paquete(paquete),
                ),
                str(pago.get("currency_id") or ""),
            )
            return {
                "ok": True, "confirmado": bool(excedente),
                "requiere_conciliacion": bool(excedente),
            }
        return {"ok": True, "confirmado": ya_confirmado}

    def consultar_estado(self, paquete_id: str, usuario: dict[str, Any]) -> dict[str, Any]:
        paquete = self._repositorio.obtener_paquete(usuario["google_id"], paquete_id)
        if not paquete:
            raise ErrorCheckoutPaquete(404, "No se encontró el envío.")
        revisado = _revisar_pagos_aprobados(paquete, self._repositorio, self._solicitar_pago)
        return _presentar_estado_sena(paquete_id, revisado)


def crear_checkout_sena(
    paquete_id: str, usuario: dict[str, Any]
) -> dict[str, Any]:
    """Fachada compatible del caso de uso de creación del checkout."""
    return GestorCheckoutPaquetes().crear_checkout(paquete_id, usuario)


def _codigo_moneda_paquete(paquete: dict[str, Any]) -> str:
    # Los paquetes históricos se crearon en ARS. La moneda activa solo aplica
    # a paquetes nuevos y nunca debe reinterpretar un registro sin snapshot.
    return str(paquete.get("moneda_sena_codigo") or "ARS").strip().upper()


def _adaptador_moneda_paquete(paquete: dict[str, Any]):
    codigo = _codigo_moneda_paquete(paquete)
    try:
        return obtener_adaptador(codigo)
    except ValueError as error:
        raise ErrorCheckoutPaquete(
            409,
            f"No está disponible el adaptador de la moneda histórica {codigo} del envío. Contactá a soporte.",
        ) from error

def _validar_checkout(paquete) -> None:
    if not paquete:
        raise ErrorCheckoutPaquete(404, "No se encontró el envío.")
    # RN-066: Solo los envíos pendientes admiten iniciar o reintentar el checkout.
    if paquete["estado"] not in ("pendiente_pago", "pendiente"):
        raise ErrorCheckoutPaquete(
            409, "El envío ya avanzó de estado y no admite un nuevo cobro de seña.",
        )
    # RN-066: Una seña ya abonada no puede volver a cobrarse.
    if paquete["estado_pago_sena"] == "pagada":
        raise ErrorCheckoutPaquete(409, "La seña de seguridad ya está abonada.")
    # RN-066: El checkout de señas y su conciliación automática requieren que el método del paquete sea Mercado Pago.
    if paquete.get("metodo_pago_sena") != "mercadopago":
        raise ErrorCheckoutPaquete(
            409, "Elegí Mercado Pago como método para poder verificar el pago automáticamente."
        )
    _adaptador_moneda_paquete(paquete)


def _construir_preferencia(paquete, usuario: dict[str, Any]) -> dict[str, Any]:
    preferencia = {
        "items": [_item_preferencia(paquete)],
        "external_reference": paquete["id"],
        "metadata": {
            "tipo": "sena_seguridad_paquete", "paquete_id": paquete["id"],
            "usuario_id": usuario["google_id"],
        },
        "statement_descriptor": "RUTA COMPARTIDA",
    }
    _agregar_urls_retorno(preferencia)
    return preferencia


def _item_preferencia(paquete) -> dict[str, Any]:
    adaptador = _adaptador_moneda_paquete(paquete)
    moneda_codigo = adaptador.codigo
    importe_centavos = centavos_o_legacy(
        paquete.get("sena_seguridad_centavos"),
        paquete["sena_seguridad"],
        codigo=moneda_codigo,
    )
    return {
        "id": "sena-" + paquete["id"],
        "title": "Seña de seguridad de envío · Ruta Compartida",
        "description": paquete["descripcion"][:250],
        "quantity": 1, "currency_id": moneda_codigo,
        "unit_price": desde_centavos(importe_centavos, codigo=moneda_codigo),
    }


def _agregar_urls_retorno(preferencia: dict[str, Any]) -> None:
    webhook = os.getenv("MERCADOPAGO_WEBHOOK_URL")
    if webhook and os.getenv("MERCADOPAGO_WEBHOOK_SECRET"):
        preferencia["notification_url"] = webhook
    urls = {
        clave: os.getenv(variable)
        for clave, variable in (
            ("success", "MERCADOPAGO_SUCCESS_URL"),
            ("failure", "MERCADOPAGO_FAILURE_URL"),
            ("pending", "MERCADOPAGO_PENDING_URL"),
        )
        if os.getenv(variable)
    }
    if urls:
        preferencia["back_urls"] = urls
        if "success" in urls:
            preferencia["auto_return"] = "approved"


def _guardar_checkout(
    paquete, creada: dict[str, Any], repositorio_checkout=None, registrar_log=None,
    token: str | None = None,
) -> dict[str, Any]:
    destino = repositorio if repositorio_checkout is None else repositorio_checkout
    registrar = log if registrar_log is None else registrar_log
    preferencia_id, init_point = _validar_preferencia_creada(paquete, creada, registrar)
    _persistir_preferencia(destino, paquete["id"], preferencia_id, token=token)
    return _presentar_checkout(paquete, creada)


def _presentar_checkout(paquete, preferencia: dict[str, Any]) -> dict[str, Any]:
    adaptador = _adaptador_moneda_paquete(paquete)
    moneda_codigo = adaptador.codigo
    importe_centavos = centavos_o_legacy(
        paquete.get("sena_seguridad_centavos"),
        paquete.get("sena_seguridad", 0),
        codigo=moneda_codigo,
    )
    return {
        "preference_id": str(preferencia["id"]),
        "init_point": preferencia["init_point"],
        "sandbox_init_point": preferencia.get("sandbox_init_point"),
        "sena_seguridad": desde_centavos(importe_centavos, codigo=moneda_codigo),
        "moneda": moneda_codigo,
        "moneda_codigo": moneda_codigo,
        "moneda_simbolo": adaptador.simbolo,
        "moneda_decimales": adaptador.decimales,
    }


def _validar_preferencia_existente(paquete, preferencia_id, preferencia) -> None:
    if (
        not isinstance(preferencia, dict)
        or str(preferencia.get("id") or "") != str(preferencia_id)
        or str(preferencia.get("external_reference") or "") != str(paquete["id"])
        or not preferencia.get("init_point")
    ):
        raise ErrorCheckoutPaquete(
            502, "No se pudo verificar el checkout existente. Contactá a soporte antes de iniciar otro pago.",
        )

    moneda_codigo = _adaptador_moneda_paquete(paquete).codigo
    importe_esperado = centavos_o_legacy(
        paquete.get("sena_seguridad_centavos"),
        paquete.get("sena_seguridad", 0),
        codigo=moneda_codigo,
    )
    items = preferencia.get("items")
    if not isinstance(items, list):
        raise ErrorCheckoutPaquete(
            502, "El checkout guardado no contiene el detalle del cobro. Contactá a soporte.",
        )
    item_valido = any(
        str(item.get("id") or "") == "sena-" + str(paquete["id"])
        and str(item.get("currency_id") or "") == moneda_codigo
        and _importe_item_preferencia_coincide(item, importe_esperado, moneda_codigo)
        for item in items
        if isinstance(item, dict)
    )
    if not item_valido:
        raise ErrorCheckoutPaquete(
            502, "El checkout guardado no coincide con el importe de la seña. Contactá a soporte.",
        )


def _importe_item_preferencia_coincide(
    item, esperado_centavos: int, moneda_codigo: str,
) -> bool:
    try:
        return a_centavos(item.get("unit_price"), codigo=moneda_codigo) == esperado_centavos
    except (TypeError, ValueError):
        return False


def _validar_preferencia_creada(paquete, creada, registrar):
    preferencia_id, init_point = creada.get("id"), creada.get("init_point")
    if not preferencia_id or not init_point:
        registrar.error("Mercado Pago no devolvió un checkout usable para el envío %s.", paquete["id"])
        raise ErrorCheckoutPaquete(502, "Mercado Pago no devolvió un enlace de pago válido.")
    return preferencia_id, init_point


def _persistir_preferencia(
    destino, paquete_id: str, preferencia_id: str, token: str | None = None,
) -> None:
    if token is None:
        guardada = destino.guardar_preferencia_sena(paquete_id, str(preferencia_id))
    else:
        guardada = destino.guardar_preferencia_sena(
            paquete_id, str(preferencia_id), token,
        )
    if not guardada:
        raise ErrorCheckoutPaquete(
            409,
            "El estado del envío cambió mientras se preparaba el pago. Actualizá el envío antes de intentar nuevamente.",
        )


def procesar_webhook(
    firma: str, request_id: str, data_id: str, body: dict[str, Any]
) -> dict[str, bool]:
    """Fachada compatible del caso de uso del webhook."""
    return GestorCheckoutPaquetes().procesar_webhook(firma, request_id, data_id, body)


def _validar_firma_webhook(
    secreto: str, firma: str, request_id: str, data_id: str
) -> None:
    componentes = _componentes_firma(firma)
    timestamp, recibida = componentes.get("ts"), componentes.get("v1")
    # RN-075: Solo se procesan notificaciones de pago que incluyan los datos necesarios para verificar su firma.
    if not (timestamp and recibida and request_id and data_id):
        raise ErrorCheckoutPaquete(401, "Firma de webhook incompleta.")
    manifiesto = f"id:{data_id.lower()};request-id:{request_id};ts:{timestamp};"
    esperada = hmac.new(secreto.encode(), manifiesto.encode(), hashlib.sha256).hexdigest()
    # RN-075: La confirmación del pago requiere una firma de webhook válida del proveedor.
    if not hmac.compare_digest(esperada, recibida):
        raise ErrorCheckoutPaquete(401, "La firma del webhook no es válida.")
    try:
        int(timestamp)
    except (TypeError, ValueError) as error:
        raise ErrorCheckoutPaquete(401, "La marca temporal del webhook no es válida.") from error
    # No se impone una antigüedad máxima: el proveedor reintenta webhooks durante períodos prolongados.
    # La protección frente a repeticiones corresponde a la confirmación idempotente por ID de pago.


def _componentes_firma(firma: str) -> dict[str, str]:
    componentes = {}
    for componente in firma.split(","):
        if "=" in componente:
            clave, valor = componente.strip().split("=", 1)
            componentes[clave] = valor
    return componentes


def _es_evento_pago(body: dict[str, Any]) -> bool:
    tipo = str(body.get("type") or body.get("topic") or "")
    accion = body.get("action")
    return tipo in ("payment", "payments") or accion in ("payment.created", "payment.updated")


def _paquete_para_confirmar(
    pago: dict[str, Any], repositorio_checkout=None, solicitar_pago=None,
):
    destino = repositorio if repositorio_checkout is None else repositorio_checkout
    consultar_pago = mercadopago_request if solicitar_pago is None else solicitar_pago
    referencia = str(pago.get("external_reference") or "")
    if not referencia or pago.get("status") != "approved":
        return None
    paquete = destino.obtener_paquete_por_id(referencia)
    if not paquete:
        return None
    try:
        moneda_codigo = _codigo_moneda_paquete(paquete)
        obtener_adaptador(moneda_codigo)
    except (ErrorCheckoutPaquete, ValueError):
        return None
    if str(pago.get("currency_id") or "").upper() != moneda_codigo:
        return None
    if not _importe_coincide(pago, paquete):
        return None
    # La referencia externa y el importe no demuestran por sí solos que el
    # pago nació del checkout que emitió Ruta Compartida. Se valida la orden
    # comercial y su preferencia antes de registrar cualquier movimiento.
    return (
        paquete
        if _pago_pertenece_a_preferencia(
            pago, paquete, consultar_pago, destino,
        )
        else None
    )


def _pago_pertenece_a_preferencia(
    pago: dict[str, Any], paquete: dict[str, Any], consultar_pago,
    repositorio_checkout=None, cache_ordenes: dict[str, Any] | None = None,
    cache_preferencias: dict[tuple[str, str], bool] | None = None,
) -> bool:
    destino = repositorio if repositorio_checkout is None else repositorio_checkout
    orden_pago = pago.get("order")
    identificador_orden = (
        orden_pago.get("id") if isinstance(orden_pago, dict) else None
    )
    orden_id = str(
        pago.get("merchant_order_id") or identificador_orden or ""
    ).strip()
    pago_id = str(pago.get("id") or "").strip()
    if not orden_id or not pago_id:
        return False

    if cache_ordenes is not None and orden_id in cache_ordenes:
        orden = cache_ordenes[orden_id]
    else:
        orden = consultar_pago(
            "GET", f"/merchant_orders/{quote(orden_id, safe='')}",
        )
        if cache_ordenes is not None:
            cache_ordenes[orden_id] = orden
    if (
        not isinstance(orden, dict)
        or str(orden.get("id") or "") != orden_id
        or str(orden.get("external_reference") or "") != str(paquete["id"])
    ):
        return False
    preferencia_orden = str(orden.get("preference_id") or "").strip()
    if not preferencia_orden:
        return False

    clave_preferencia = (str(paquete["id"]), preferencia_orden)
    if cache_preferencias is not None and clave_preferencia in cache_preferencias:
        preferencia_registrada = cache_preferencias[clave_preferencia]
    else:
        preferencia_registrada = destino.preferencia_sena_pertenece_a_paquete(
            paquete["id"], preferencia_orden,
        )
        if cache_preferencias is not None:
            cache_preferencias[clave_preferencia] = preferencia_registrada
    if not preferencia_registrada:
        return False

    pagos = orden.get("payments")
    if not isinstance(pagos, list):
        return False
    moneda = _codigo_moneda_paquete(paquete)
    try:
        importe_esperado = a_centavos(
            pago.get("transaction_amount"), codigo=moneda,
        )
    except (TypeError, ValueError):
        return False

    for pago_orden in pagos:
        if not isinstance(pago_orden, dict) or str(pago_orden.get("id") or "") != pago_id:
            continue
        try:
            importe_orden = a_centavos(
                pago_orden.get("transaction_amount"), codigo=moneda,
            )
        except (TypeError, ValueError):
            return False
        return (
            pago_orden.get("status") == "approved"
            and str(pago_orden.get("currency_id") or "").upper() == moneda
            and importe_orden == importe_esperado
        )
    return False


def _importe_coincide(pago: dict[str, Any], paquete: dict[str, Any]) -> bool:
    try:
        moneda_codigo = _codigo_moneda_paquete(paquete)
        importe_centavos = a_centavos(
            pago.get("transaction_amount"), codigo=moneda_codigo,
        )
        esperado_centavos = centavos_o_legacy(
            paquete.get("sena_seguridad_centavos"),
            paquete["sena_seguridad"],
            codigo=moneda_codigo,
        )
    except (TypeError, ValueError, ErrorCheckoutPaquete):
        return False
    return (
        # RN-075: La comparación se realiza en centavos enteros para evitar errores binarios.
        importe_centavos == esperado_centavos
        and paquete.get("metodo_pago_sena") == "mercadopago"
    )


def consultar_estado_sena(
    paquete_id: str, usuario: dict[str, Any]
) -> dict[str, Any]:
    """Fachada compatible del caso de uso de consulta de seña."""
    return GestorCheckoutPaquetes().consultar_estado(paquete_id, usuario)


_LIMITE_PAGOS_POR_PAGINA = 50
_MAX_PAGINAS_PAGOS = 10


def _revisar_pagos_aprobados(
    paquete: dict[str, Any], repositorio_checkout=None, solicitar_pago=None
) -> dict[str, Any]:
    destino = repositorio if repositorio_checkout is None else repositorio_checkout
    consultar_pago = mercadopago_request if solicitar_pago is None else solicitar_pago
    # RN-066: La conciliación automática solo consulta paquetes cuya seña se inició con Mercado Pago.
    if paquete.get("metodo_pago_sena") != "mercadopago":
        return paquete

    # Se descargan y validan todas las páginas antes de escribir el ledger. Así,
    # un límite o una respuesta incompleta nunca deja una conciliación parcial.
    pagos = _buscar_pagos_aprobados(paquete["id"], consultar_pago)

    actual = paquete
    ordenes_verificadas: dict[str, Any] = {}
    preferencias_verificadas: dict[tuple[str, str], bool] = {}
    for pago in pagos:
        if (
            not _pago_aprobado_para_paquete(pago, paquete)
            or not _pago_pertenece_a_preferencia(
                pago, paquete, consultar_pago, destino,
                ordenes_verificadas, preferencias_verificadas,
            )
        ):
            continue
        pago_id = str(pago["id"])

        # La primera aprobación válida confirma la seña principal. Las siguientes
        # se conservan como excedentes, sin alterar ni sobrescribir ese pago.
        if actual.get("estado_pago_sena") == "pagada":
            if str(actual.get("pago_sena_id") or "") != pago_id:
                destino.registrar_pago_sena_excedente(
                    paquete["id"], pago_id,
                    a_centavos(
                        pago.get("transaction_amount"),
                        codigo=_codigo_moneda_paquete(paquete),
                    ),
                    str(pago.get("currency_id") or ""),
                )
            continue

        destino.confirmar_sena_paquete(paquete["id"], pago_id)
        actualizado = destino.obtener_paquete(paquete["usuario_id"], paquete["id"]) or actual
        if (
            actualizado.get("estado_pago_sena") == "pagada"
            and str(actualizado.get("pago_sena_id") or "") != pago_id
        ):
            # Otra petición pudo confirmar primero un pago diferente.
            destino.registrar_pago_sena_excedente(
                paquete["id"], pago_id,
                a_centavos(
                    pago.get("transaction_amount"),
                    codigo=_codigo_moneda_paquete(paquete),
                ),
                str(pago.get("currency_id") or ""),
            )
        actual = actualizado
    return actual


def _buscar_pagos_aprobados(paquete_id: str, consultar_pago) -> list[dict[str, Any]]:
    """Recupera pagos aprobados de forma paginada y con un presupuesto acotado."""
    pagos: list[dict[str, Any]] = []
    identificadores: set[str] = set()
    total_informado: int | None = None
    offset = 0

    for pagina in range(_MAX_PAGINAS_PAGOS):
        resultado = consultar_pago(
            "GET", "/v1/payments/search?" + _consulta_pagos(paquete_id, offset=offset),
        )
        if not isinstance(resultado, dict) or not isinstance(resultado.get("results"), list):
            raise ErrorCheckoutPaquete(
                503,
                "Mercado Pago devolvió una búsqueda incompleta. No se modificó el estado del pago; intentá nuevamente.",
            )

        filas = resultado["results"]
        if len(filas) > _LIMITE_PAGOS_POR_PAGINA or any(
            not isinstance(fila, dict) or not str(fila.get("id") or "").strip()
            for fila in filas
        ):
            raise ErrorCheckoutPaquete(
                503,
                "Mercado Pago devolvió resultados de pago inconsistentes. La conciliación quedó sin cambios.",
            )

        paginacion = resultado.get("paging")
        if paginacion is not None and not isinstance(paginacion, dict):
            raise ErrorCheckoutPaquete(
                503, "Mercado Pago devolvió metadatos de paginación inválidos.",
            )
        if isinstance(paginacion, dict) and paginacion.get("total") is not None:
            bruto_total = paginacion["total"]
            if isinstance(bruto_total, bool):
                raise ErrorCheckoutPaquete(503, "Mercado Pago devolvió un total de pagos inválido.")
            if isinstance(bruto_total, int):
                total = bruto_total
            elif isinstance(bruto_total, str) and bruto_total.isdigit():
                total = int(bruto_total)
            else:
                raise ErrorCheckoutPaquete(503, "Mercado Pago devolvió un total de pagos inválido.")
            if total < 0:
                raise ErrorCheckoutPaquete(503, "Mercado Pago devolvió un total de pagos inválido.")
            if total > _LIMITE_PAGOS_POR_PAGINA * _MAX_PAGINAS_PAGOS:
                raise ErrorCheckoutPaquete(
                    503,
                    "El historial de pagos supera el límite seguro de conciliación automática. Se requiere revisión antes de iniciar otro cobro.",
                )
            if total_informado is None:
                total_informado = total

        for fila in filas:
            identificador = str(fila["id"]).strip()
            if identificador not in identificadores:
                identificadores.add(identificador)
                pagos.append(fila)

        offset += len(filas)
        if total_informado is not None:
            if offset >= total_informado:
                return pagos
            if not filas:
                raise ErrorCheckoutPaquete(
                    503, "La búsqueda de pagos terminó antes del total informado por Mercado Pago.",
                )
        elif len(filas) < _LIMITE_PAGOS_POR_PAGINA:
            return pagos

        if pagina + 1 == _MAX_PAGINAS_PAGOS:
            raise ErrorCheckoutPaquete(
                503,
                "La conciliación alcanzó su límite de páginas sin completar el historial. No se inició ningún cobro adicional.",
            )

    return pagos


def _consulta_pagos(
    paquete_id: str, *, offset: int = 0,
) -> str:
    return urlencode({
        "external_reference": paquete_id,
        "status": "approved",
        "sort": "date_created",
        "criteria": "asc",
        "limit": str(_LIMITE_PAGOS_POR_PAGINA),
        "offset": str(offset),
    })


def _pago_aprobado_para_paquete(pago: dict[str, Any], paquete: dict[str, Any]) -> bool:
    try:
        moneda_codigo = _codigo_moneda_paquete(paquete)
        obtener_adaptador(moneda_codigo)
    except (ErrorCheckoutPaquete, ValueError):
        return False
    return bool(
        pago.get("external_reference") == paquete["id"]
        and pago.get("status") == "approved"
        and str(pago.get("currency_id") or "").upper() == moneda_codigo
        and pago.get("id")
        and _importe_coincide(pago, paquete)
    )


def _presentar_estado_sena(paquete_id: str, paquete: dict[str, Any]) -> dict[str, Any]:
    adaptador = _adaptador_moneda_paquete(paquete)
    moneda_codigo = adaptador.codigo
    importe_centavos = centavos_o_legacy(
        paquete.get("sena_seguridad_centavos"),
        paquete.get("sena_seguridad", 0),
        codigo=moneda_codigo,
    )
    return {
        "paquete_id": paquete_id, "estado": paquete["estado"],
        "estado_pago_sena": paquete["estado_pago_sena"],
        "sena_seguridad": desde_centavos(importe_centavos, codigo=moneda_codigo),
        "moneda_codigo": moneda_codigo,
        "moneda_simbolo": adaptador.simbolo,
        "moneda_decimales": adaptador.decimales,
        "metodo_pago_sena": paquete.get("metodo_pago_sena"),
        "sena_pagada_en": paquete.get("sena_pagada_en"),
    }
