# Archivo: backend/test_checkout_paquetes_modular.py
"""Pruebas de checkout, webhook y conciliación de señas de paquetes."""
from __future__ import annotations

import hashlib
import hmac
import time
import pytest
from fastapi import APIRouter
from compartido.moneda import registrar_adaptador

from modulos.pagos import servicio_checkout_paquetes as servicio
from modulos.pagos.router_checkout_paquetes import registrar_rutas_de_cobro

PAQUETE = {
    "id": "paquete-1", "usuario_id": "pasajero-1", "descripcion": "Libros",
    "estado": "pendiente_pago", "estado_pago_sena": "pendiente",
    "sena_seguridad": 1000, "metodo_pago_sena": "mercadopago",
    "preferencia_pago_sena": "pref-1", "sena_pagada_en": None,
}


@pytest.fixture(autouse=True)
def _preferencias_emitidas_en_pruebas(monkeypatch):
    preferencias = {"pref-1", "pref-tst", "pref-previa", "pref-anterior"}
    monkeypatch.setattr(
        servicio.repositorio,
        "preferencia_sena_pertenece_a_paquete",
        lambda paquete_id, preferencia_id: preferencia_id in preferencias,
    )


def test_checkout_construye_preferencia_y_guarda_su_id(monkeypatch) -> None:
    guardadas, solicitudes, reservas, liberaciones = [], [], [], []
    monkeypatch.setattr(servicio.repositorio, "obtener_paquete", lambda uid, pid: PAQUETE)
    monkeypatch.setattr(
        servicio.repositorio, "reservar_checkout_sena",
        lambda pid, token, ahora, lease: reservas.append((pid, token, ahora, lease)) or True,
    )
    monkeypatch.setattr(
        servicio.repositorio, "guardar_preferencia_sena",
        lambda pid, pref, token: guardadas.append((pid, pref, token)) or True,
    )
    monkeypatch.setattr(
        servicio.repositorio, "liberar_checkout_sena",
        lambda pid, token: liberaciones.append((pid, token)) or True,
    )
    monkeypatch.setattr(servicio, "mercadopago_request", lambda metodo, ruta, body: _respuesta_checkout(solicitudes, body))
    monkeypatch.setenv("MERCADOPAGO_SUCCESS_URL", "https://ruta.test/ok")

    resultado = servicio.crear_checkout_sena("paquete-1", {"google_id": "pasajero-1"})

    assert resultado["preference_id"] == "pref-1"
    assert resultado["init_point"] == "https://mp.test/checkout"
    assert len(reservas) == 1
    assert reservas[0][0] == "paquete-1"
    assert reservas[0][3] > reservas[0][2]
    assert guardadas == [("paquete-1", "pref-1", reservas[0][1])]
    assert liberaciones == []
    assert resultado["moneda_codigo"] == "ARS"
    assert resultado["moneda_simbolo"] == "$"
    assert solicitudes[0]["external_reference"] == "paquete-1"
    assert solicitudes[0]["back_urls"]["success"] == "https://ruta.test/ok"


def _respuesta_checkout(solicitudes: list, preferencia: dict) -> dict:
    solicitudes.append(preferencia)
    return {"id": "pref-1", "init_point": "https://mp.test/checkout"}


def test_checkout_reutiliza_preferencia_activa_sin_crear_otra(monkeypatch) -> None:
    paquete = {**PAQUETE, "preferencia_pago_sena": "pref-previa"}
    monkeypatch.setattr(
        servicio.repositorio, "obtener_paquete",
        lambda uid, pid: paquete,
    )
    llamadas = []

    def solicitar_pago(metodo, ruta, payload=None):
        llamadas.append((metodo, ruta, payload))
        assert metodo == "GET"
        return {
            "id": "pref-previa",
            "external_reference": "paquete-1",
            "init_point": "https://mp.test/preferencia-previa",
            "preference_expired": False,
            "items": [{
                "id": "sena-paquete-1", "currency_id": "ARS",
                "unit_price": 1000,
            }],
        }

    monkeypatch.setattr(servicio, "mercadopago_request", solicitar_pago)

    resultado = servicio.crear_checkout_sena(
        "paquete-1", {"google_id": "pasajero-1"},
    )

    assert resultado["preference_id"] == "pref-previa"
    assert resultado["init_point"] == "https://mp.test/preferencia-previa"
    assert len(llamadas) == 1
    assert llamadas[0][1] == "/checkout/preferences/pref-previa"


class AdaptadorPruebaSinDecimales:
    codigo = "TST"
    nombre = "Moneda de prueba"
    simbolo = "T$"
    decimales = 0

    def a_unidades_menores(self, importe, *, permitir_negativo=False):
        from decimal import Decimal, ROUND_HALF_UP
        valor = Decimal(str(importe))
        if valor < 0 and not permitir_negativo:
            raise ValueError("El importe no puede ser negativo.")
        return int(valor.quantize(Decimal("1"), rounding=ROUND_HALF_UP))

    def desde_unidades_menores(self, importe):
        from decimal import Decimal
        return Decimal(str(importe))

    def formatear(self, importe, *, incluir_codigo=False):
        prefijo = self.codigo if incluir_codigo else self.simbolo
        return f"{prefijo} {importe}"


def test_checkout_y_conciliacion_respetan_moneda_historica_aunque_cambie_la_activa(monkeypatch) -> None:
    registrar_adaptador(AdaptadorPruebaSinDecimales())
    monkeypatch.setenv("MONEDA_CODIGO_ACTIVA", "ARS")
    paquete = {
        **PAQUETE, "moneda_sena_codigo": "TST", "preferencia_pago_sena": "pref-tst",
        "sena_seguridad_centavos": 1000,
    }

    item = servicio._item_preferencia(paquete)
    assert item["currency_id"] == "TST"
    assert item["unit_price"] == 1000.0

    checkout = servicio._presentar_checkout(
        paquete, {"id": "pref-tst", "init_point": "https://mp.test/tst"},
    )
    assert checkout["moneda_codigo"] == "TST"
    assert checkout["moneda_simbolo"] == "T$"
    assert checkout["moneda_decimales"] == 0
    assert checkout["sena_seguridad"] == 1000.0

    pago = {
        "id": "pay-tst", "external_reference": "paquete-1",
        "status": "approved", "currency_id": "TST",
        "transaction_amount": 1000, "order": {"id": "order-tst", "type": "mercadopago"},
    }
    assert servicio._pago_aprobado_para_paquete(pago, paquete) is True
    monkeypatch.setattr(
        servicio.repositorio, "obtener_paquete_por_id",
        lambda paquete_id: paquete if paquete_id == "paquete-1" else None,
    )
    def solicitar_pago_tst(metodo, ruta, payload=None):
        assert ruta == "/merchant_orders/order-tst"
        return {
            "id": "order-tst", "external_reference": "paquete-1",
            "preference_id": "pref-tst",
            "payments": [{
                "id": "pay-tst", "status": "approved",
                "currency_id": "TST", "transaction_amount": 1000,
            }],
        }

    assert servicio._paquete_para_confirmar(
        pago, solicitar_pago=solicitar_pago_tst,
    ) == paquete
    estado = servicio._presentar_estado_sena("paquete-1", {
        **paquete, "estado": "pendiente", "estado_pago_sena": "pagada",
    })
    assert estado["moneda_codigo"] == "TST"
    assert estado["sena_seguridad"] == 1000.0

def test_checkout_rechaza_paquete_cancelado_o_ya_pagado(monkeypatch) -> None:
    for estado, pago in (("cancelado", "pendiente"), ("pendiente", "pagada")):
        monkeypatch.setattr(
            servicio.repositorio, "obtener_paquete",
            lambda uid, pid, estado=estado, pago=pago: {
                **PAQUETE, "estado": estado, "estado_pago_sena": pago,
            },
        )
        _esperar_error_checkout()


def _esperar_error_checkout() -> None:
    try:
        servicio.crear_checkout_sena("paquete-1", {"google_id": "pasajero-1"})
        raise AssertionError("No debía crear un checkout para ese estado.")
    except servicio.ErrorCheckoutPaquete as error:
        assert error.codigo == 409


def _firma_valida(secreto: str, data_id: str, request_id: str, timestamp: str) -> str:
    manifiesto = f"id:{data_id};request-id:{request_id};ts:{timestamp};"
    digest = hmac.new(secreto.encode(), manifiesto.encode(), hashlib.sha256).hexdigest()
    return f"ts={timestamp},v1={digest}"


def test_webhook_rechaza_firma_invalida_sin_consultar_proveedor(monkeypatch) -> None:
    monkeypatch.setenv("MERCADOPAGO_WEBHOOK_SECRET", "secreto")
    monkeypatch.setattr(
        servicio, "mercadopago_request",
        lambda *args: (_ for _ in ()).throw(AssertionError("No debe llamar a MP")),
    )
    try:
        servicio.procesar_webhook("ts=123,v1=invalida", "req-1", "pay-1", {"type": "payment"})
        raise AssertionError("Debía rechazar la firma.")
    except servicio.ErrorCheckoutPaquete as error:
        assert error.codigo == 401


def test_webhook_codifica_id_y_rechaza_respuesta_de_otro_pago(monkeypatch) -> None:
    secreto, data_id, request_id, timestamp = "secreto", "pay/1", "req-1", str(int(time.time()))
    monkeypatch.setenv("MERCADOPAGO_WEBHOOK_SECRET", secreto)
    solicitudes = []
    monkeypatch.setattr(
        servicio, "mercadopago_request",
        lambda metodo, ruta, *args: solicitudes.append((metodo, ruta)) or {
            **_pago_aprobado(), "id": "pay-2",
        },
    )
    confirmados = []
    monkeypatch.setattr(
        servicio.repositorio, "confirmar_sena_paquete",
        lambda *args: confirmados.append(args) or True,
    )

    resultado = servicio.procesar_webhook(
        _firma_valida(secreto, data_id, request_id, timestamp),
        request_id, data_id, {"type": "payment"},
    )

    assert solicitudes == [("GET", "/v1/payments/pay%2F1")]
    assert resultado == {"ok": True, "confirmado": False}
    assert confirmados == []


def test_webhook_confirma_solo_pago_compatible_y_aprobado(monkeypatch) -> None:
    secreto, data_id, request_id, timestamp = "secreto", "pay-1", "req-1", str(int(time.time()))
    monkeypatch.setenv("MERCADOPAGO_WEBHOOK_SECRET", secreto)
    monkeypatch.setattr(servicio, "mercadopago_request", _solicitar_mercado_pago)
    monkeypatch.setattr(servicio.repositorio, "obtener_paquete_por_id", lambda pid: PAQUETE)
    confirmados = []
    monkeypatch.setattr(servicio.repositorio, "confirmar_sena_paquete", lambda pid, pago: confirmados.append((pid, pago)))

    resultado = servicio.procesar_webhook(
        _firma_valida(secreto, data_id, request_id, timestamp),
        request_id, data_id, {"type": "payment"},
    )

    assert resultado == {"ok": True, "confirmado": True}
    assert confirmados == [("paquete-1", "pay-1")]


def _pago_aprobado() -> dict:
    return {
        "id": "pay-1", "external_reference": "paquete-1",
        "status": "approved", "currency_id": "ARS",
        "transaction_amount": 1000, "order": {"id": "order-1", "type": "mercadopago"},
    }


def _orden_comercial() -> dict:
    return {
        "id": "order-1", "external_reference": "paquete-1",
        "preference_id": "pref-1",
        "payments": [
            {
                "id": pago_id, "status": "approved",
                "currency_id": "ARS", "transaction_amount": 1000,
            }
            for pago_id in ("pay-1", "pay-duplicado")
        ],
    }


def _solicitar_mercado_pago(metodo, ruta, payload=None):
    if ruta.startswith("/merchant_orders/"):
        return _orden_comercial()
    if ruta.startswith("/v1/payments/search?"):
        return {"results": [_pago_aprobado()]}
    return _pago_aprobado()


def test_webhook_rechaza_pago_si_la_orden_pertenece_a_otra_preferencia(monkeypatch) -> None:
    secreto, data_id, request_id, timestamp = "secreto", "pay-1", "req-pref", str(int(time.time()))
    monkeypatch.setenv("MERCADOPAGO_WEBHOOK_SECRET", secreto)

    def solicitar_pago(metodo, ruta, payload=None):
        if ruta.startswith("/merchant_orders/"):
            return {**_orden_comercial(), "preference_id": "pref-ajena"}
        return _pago_aprobado()

    monkeypatch.setattr(servicio, "mercadopago_request", solicitar_pago)
    monkeypatch.setattr(servicio.repositorio, "obtener_paquete_por_id", lambda pid: PAQUETE)
    confirmados = []
    monkeypatch.setattr(
        servicio.repositorio, "confirmar_sena_paquete",
        lambda *args: confirmados.append(args) or True,
    )

    resultado = servicio.procesar_webhook(
        _firma_valida(secreto, data_id, request_id, timestamp),
        request_id, data_id, {"type": "payment"},
    )

    assert resultado == {"ok": True, "confirmado": False}
    assert confirmados == []


def test_webhook_acepta_pago_tardio_de_una_preferencia_anterior_del_mismo_paquete(monkeypatch) -> None:
    secreto, data_id, request_id, timestamp = "secreto", "pay-1", "req-antigua", str(int(time.time()))
    paquete = {**PAQUETE, "preferencia_pago_sena": "pref-actual"}
    orden = {
        "id": "order-1", "external_reference": "paquete-1",
        "preference_id": "pref-anterior",
        "payments": [{
            "id": "pay-1", "status": "approved",
            "currency_id": "ARS", "transaction_amount": 1000,
        }],
    }
    monkeypatch.setenv("MERCADOPAGO_WEBHOOK_SECRET", secreto)
    monkeypatch.setattr(
        servicio, "mercadopago_request",
        lambda metodo, ruta, payload=None: orden if ruta.startswith("/merchant_orders/") else _pago_aprobado(),
    )
    monkeypatch.setattr(
        servicio.repositorio, "obtener_paquete_por_id",
        lambda pid: paquete if pid == "paquete-1" else None,
    )
    confirmados = []
    monkeypatch.setattr(
        servicio.repositorio, "confirmar_sena_paquete",
        lambda pid, pago: confirmados.append((pid, pago)) or True,
    )

    resultado = servicio.procesar_webhook(
        _firma_valida(secreto, data_id, request_id, timestamp),
        request_id, data_id, {"type": "payment"},
    )

    assert resultado == {"ok": True, "confirmado": True}
    assert confirmados == [("paquete-1", "pay-1")]


def test_webhook_rechaza_pago_sin_orden_comercial_verificable(monkeypatch) -> None:
    secreto, data_id, request_id, timestamp = "secreto", "pay-1", "req-sin-orden", str(int(time.time()))
    monkeypatch.setenv("MERCADOPAGO_WEBHOOK_SECRET", secreto)
    monkeypatch.setattr(
        servicio, "mercadopago_request",
        lambda metodo, ruta, payload=None: (
            {**_pago_aprobado(), "merchant_order_id": None, "order": None}
            if ruta.startswith("/v1/payments/")
            else _orden_comercial()
        ),
    )
    monkeypatch.setattr(servicio.repositorio, "obtener_paquete_por_id", lambda pid: PAQUETE)
    confirmados = []
    monkeypatch.setattr(
        servicio.repositorio, "confirmar_sena_paquete",
        lambda *args: confirmados.append(args) or True,
    )

    resultado = servicio.procesar_webhook(
        _firma_valida(secreto, data_id, request_id, timestamp),
        request_id, data_id, {"type": "payment"},
    )

    assert resultado == {"ok": True, "confirmado": False}
    assert confirmados == []


def test_webhook_registra_pago_aprobado_aunque_el_paquete_este_cancelado(monkeypatch) -> None:
    secreto, data_id, request_id, timestamp = "secreto", "pay-1", "req-1", str(int(time.time()))
    paquete_cancelado = {**PAQUETE, "estado": "cancelado"}
    monkeypatch.setenv("MERCADOPAGO_WEBHOOK_SECRET", secreto)
    monkeypatch.setattr(servicio, "mercadopago_request", _solicitar_mercado_pago)
    monkeypatch.setattr(
        servicio.repositorio, "obtener_paquete_por_id",
        lambda pid: paquete_cancelado,
    )
    confirmados = []
    monkeypatch.setattr(
        servicio.repositorio, "confirmar_sena_paquete",
        lambda pid, pago: confirmados.append((pid, pago)) or True,
    )

    resultado = servicio.procesar_webhook(
        _firma_valida(secreto, data_id, request_id, timestamp),
        request_id, data_id, {"type": "payment"},
    )

    assert resultado == {"ok": True, "confirmado": True}
    assert confirmados == [("paquete-1", "pay-1")]


def test_webhook_registra_pago_aprobado_excedente_para_reintegro(monkeypatch) -> None:
    secreto, data_id, request_id, timestamp = "secreto", "pay-1", "req-1", str(int(time.time()))
    paquete_pagado = {
        **PAQUETE, "estado": "cancelado", "estado_pago_sena": "pagada",
        "pago_sena_id": "pay-principal",
    }
    monkeypatch.setenv("MERCADOPAGO_WEBHOOK_SECRET", secreto)
    monkeypatch.setattr(servicio, "mercadopago_request", _solicitar_mercado_pago)
    monkeypatch.setattr(
        servicio.repositorio, "obtener_paquete_por_id",
        lambda pid: paquete_pagado,
    )
    monkeypatch.setattr(servicio.repositorio, "confirmar_sena_paquete", lambda *args: False)
    excedentes = []
    monkeypatch.setattr(
        servicio.repositorio, "registrar_pago_sena_excedente",
        lambda *args: excedentes.append(args) or True,
    )

    resultado = servicio.procesar_webhook(
        _firma_valida(secreto, data_id, request_id, timestamp),
        request_id, data_id, {"type": "payment"},
    )

    assert resultado == {
        "ok": True, "confirmado": True, "requiere_conciliacion": True,
    }
    assert excedentes == [("paquete-1", "pay-1", 100000, "ARS")]


def test_webhook_ignora_eventos_que_no_son_pagos(monkeypatch) -> None:
    monkeypatch.setenv("MERCADOPAGO_WEBHOOK_SECRET", "secreto")
    monkeypatch.setattr(
        servicio, "mercadopago_request",
        lambda *args: (_ for _ in ()).throw(AssertionError("Evento ignorado")),
    )
    firma = _firma_valida("secreto", "pay-1", "req-1", str(int(time.time())))
    assert servicio.procesar_webhook(firma, "req-1", "pay-1", {"type": "merchant_order"}) == {
        "ok": True, "ignorado": True
    }


def test_consulta_estado_sena_concilia_pago_de_paquete_cancelado(monkeypatch) -> None:
    cancelado = {**PAQUETE, "estado": "cancelado"}
    pagado = {
        **cancelado, "estado_pago_sena": "pagada",
        "pago_sena_id": "pay-1", "sena_pagada_en": "2026-11-22",
    }
    paquetes = [cancelado, pagado]
    confirmaciones = []
    monkeypatch.setattr(
        servicio.repositorio, "obtener_paquete",
        lambda uid, pid: paquetes.pop(0),
    )
    monkeypatch.setattr(servicio, "mercadopago_request", _solicitar_mercado_pago)
    monkeypatch.setattr(
        servicio.repositorio, "confirmar_sena_paquete",
        lambda pid, pago: confirmaciones.append((pid, pago)) or True,
    )

    resultado = servicio.consultar_estado_sena(
        "paquete-1", {"google_id": "pasajero-1"},
    )

    assert resultado["estado"] == "cancelado"
    assert resultado["estado_pago_sena"] == "pagada"
    assert resultado["sena_pagada_en"] == "2026-11-22"
    assert confirmaciones == [("paquete-1", "pay-1")]


def test_consulta_estado_sena_registra_segundo_pago_aprobado_y_cachea_orden(monkeypatch) -> None:
    paquete_pagado = {
        **PAQUETE, "estado_pago_sena": "pagada", "pago_sena_id": "pay-1",
    }
    excedentes, consultas_orden, consultas_preferencia = [], [], []

    monkeypatch.setattr(
        servicio.repositorio,
        "preferencia_sena_pertenece_a_paquete",
        lambda paquete_id, preferencia_id: (
            consultas_preferencia.append((paquete_id, preferencia_id)) or
            preferencia_id in {"pref-1"}
        ),
    )

    def solicitar_pago(metodo, ruta, payload=None):
        if ruta.startswith("/v1/payments/search?"):
            return {
                "results": [
                    _pago_aprobado(),
                    {**_pago_aprobado(), "id": "pay-duplicado"},
                ],
            }
        if ruta.startswith("/merchant_orders/"):
            consultas_orden.append(ruta)
            return _orden_comercial()
        return _pago_aprobado()

    monkeypatch.setattr(
        servicio.repositorio, "obtener_paquete",
        lambda uid, pid: paquete_pagado,
    )
    monkeypatch.setattr(servicio, "mercadopago_request", solicitar_pago)
    monkeypatch.setattr(
        servicio.repositorio, "registrar_pago_sena_excedente",
        lambda *args: excedentes.append(args) or True,
    )

    resultado = servicio.consultar_estado_sena(
        "paquete-1", {"google_id": "pasajero-1"},
    )

    assert resultado["estado_pago_sena"] == "pagada"
    assert excedentes == [("paquete-1", "pay-duplicado", 100000, "ARS")]
    assert consultas_orden == ["/merchant_orders/order-1"]
    assert consultas_preferencia == [("paquete-1", "pref-1")]


def test_consulta_estado_sena_pagina_todos_los_pagos_y_detecta_excedentes(monkeypatch) -> None:
    paquete_pagado = {
        **PAQUETE, "estado_pago_sena": "pagada", "pago_sena_id": "pay-principal",
    }
    # La primera página contiene el máximo de pagos aprobados pero ninguno está
    # asociado a una orden verificable. El pago válido aparece en la segunda.
    primera_pagina = [
        {
            "id": f"pago-sin-orden-{i}", "external_reference": "paquete-1",
            "status": "approved", "currency_id": "ARS", "transaction_amount": 1000,
        }
        for i in range(50)
    ]
    pago_tardio = {**_pago_aprobado(), "id": "pay-mas-alla-del-limite-inicial"}
    ordenes = []
    busquedas = []
    excedentes = []

    def solicitar_pago(metodo, ruta, payload=None):
        if ruta.startswith("/v1/payments/search?"):
            busquedas.append(ruta)
            if "offset=0" in ruta:
                return {
                    "results": primera_pagina,
                    "paging": {"total": 51, "limit": 50, "offset": 0},
                }
            assert "offset=50" in ruta
            return {
                "results": [pago_tardio],
                "paging": {"total": 51, "limit": 50, "offset": 50},
            }
        if ruta == "/merchant_orders/order-1":
            ordenes.append(ruta)
            return {
                "id": "order-1", "external_reference": "paquete-1",
                "preference_id": "pref-1",
                "payments": [{
                    "id": pago_tardio["id"], "status": "approved",
                    "currency_id": "ARS", "transaction_amount": 1000,
                }],
            }
        raise AssertionError(f"Solicitud inesperada: {ruta}")

    monkeypatch.setattr(
        servicio.repositorio, "obtener_paquete",
        lambda uid, pid: paquete_pagado,
    )
    monkeypatch.setattr(servicio, "mercadopago_request", solicitar_pago)
    monkeypatch.setattr(
        servicio.repositorio, "registrar_pago_sena_excedente",
        lambda *args: excedentes.append(args) or True,
    )

    resultado = servicio.consultar_estado_sena(
        "paquete-1", {"google_id": "pasajero-1"},
    )

    assert resultado["estado_pago_sena"] == "pagada"
    assert len(busquedas) == 2
    assert all("status=approved" in ruta and "limit=50" in ruta for ruta in busquedas)
    assert ordenes == ["/merchant_orders/order-1"]
    assert excedentes == [(
        "paquete-1", "pay-mas-alla-del-limite-inicial", 100000, "ARS",
    )]


def test_consulta_estado_sena_falla_cerrado_si_supera_presupuesto_de_paginas(monkeypatch) -> None:
    monkeypatch.setattr(
        servicio.repositorio, "obtener_paquete",
        lambda uid, pid: PAQUETE,
    )
    monkeypatch.setattr(
        servicio, "mercadopago_request",
        lambda *args: {
            "results": [], "paging": {"total": 501, "limit": 50, "offset": 0},
        },
    )

    with pytest.raises(servicio.ErrorCheckoutPaquete) as error:
        servicio.consultar_estado_sena(
            "paquete-1", {"google_id": "pasajero-1"},
        )

    assert error.value.codigo == 503


def test_consulta_estado_sena_exige_busqueda_completa_antes_de_conciliar(monkeypatch) -> None:
    monkeypatch.setattr(
        servicio.repositorio, "obtener_paquete",
        lambda uid, pid: PAQUETE,
    )
    monkeypatch.setattr(
        servicio, "mercadopago_request",
        lambda *args: {"results": None},
    )

    with pytest.raises(servicio.ErrorCheckoutPaquete) as error:
        servicio.consultar_estado_sena(
            "paquete-1", {"google_id": "pasajero-1"},
        )

    assert error.value.codigo == 503


def test_consulta_estado_sena_concilia_pago_encontrado(monkeypatch) -> None:
    paquetes = [dict(PAQUETE), {**PAQUETE, "estado_pago_sena": "pagada", "sena_pagada_en": "2026-11-01"}]
    monkeypatch.setattr(servicio.repositorio, "obtener_paquete", lambda uid, pid: paquetes.pop(0))
    monkeypatch.setattr(servicio, "mercadopago_request", _solicitar_mercado_pago)
    monkeypatch.setattr(servicio.repositorio, "confirmar_sena_paquete", lambda *args: True)

    resultado = servicio.consultar_estado_sena("paquete-1", {"google_id": "pasajero-1"})

    assert resultado["estado_pago_sena"] == "pagada"
    assert resultado["sena_pagada_en"] == "2026-11-01"


def test_router_checkout_conserva_rutas_y_opcion_de_webhook() -> None:
    router = APIRouter()
    registrar_rutas_de_cobro(router)
    contratos = {(r.path, m, r.name) for r in router.routes for m in getattr(r, "methods", set())}
    assert ("/paquetes/{paquete_id}/checkout", "POST", "crear_checkout_sena_paquete") in contratos
    assert ("/webhooks/mercadopago", "POST", "webhook_mercadopago") in contratos
    assert ("/paquetes/{paquete_id}/estado-sena", "GET", "consultar_estado_sena_paquete") in contratos
    router_sin_webhook = APIRouter()
    registrar_rutas_de_cobro(router_sin_webhook, incluir_webhook=False)
    assert "/webhooks/mercadopago" not in {r.path for r in router_sin_webhook.routes}

def test_webhook_no_informa_confirmacion_si_persistencia_la_rechaza(monkeypatch) -> None:
    secreto, data_id, request_id, timestamp = "secreto", "pay-1", "req-1", str(int(time.time()))
    monkeypatch.setenv("MERCADOPAGO_WEBHOOK_SECRET", secreto)
    monkeypatch.setattr(servicio, "mercadopago_request", _solicitar_mercado_pago)
    monkeypatch.setattr(servicio.repositorio, "obtener_paquete_por_id", lambda pid: PAQUETE)
    monkeypatch.setattr(servicio.repositorio, "confirmar_sena_paquete", lambda *args: False)

    resultado = servicio.procesar_webhook(
        _firma_valida(secreto, data_id, request_id, timestamp),
        request_id, data_id, {"type": "payment"},
    )

    assert resultado == {"ok": True, "confirmado": False}


def test_webhook_repetido_reconoce_el_mismo_pago_ya_persistido(monkeypatch) -> None:
    secreto, data_id, request_id, timestamp = "secreto", "pay-1", "req-1", str(int(time.time()))
    monkeypatch.setenv("MERCADOPAGO_WEBHOOK_SECRET", secreto)
    monkeypatch.setattr(servicio, "mercadopago_request", _solicitar_mercado_pago)
    monkeypatch.setattr(servicio.repositorio, "obtener_paquete_por_id", lambda pid: {
        **PAQUETE, "estado_pago_sena": "pagada", "pago_sena_id": "pay-1",
    })
    monkeypatch.setattr(servicio.repositorio, "confirmar_sena_paquete", lambda *args: False)

    resultado = servicio.procesar_webhook(
        _firma_valida(secreto, data_id, request_id, timestamp),
        request_id, data_id, {"type": "payment"},
    )

    assert resultado == {"ok": True, "confirmado": True}


def test_transicion_paquete_no_notifica_si_el_estado_cambio_en_paralelo(monkeypatch) -> None:
    from contextlib import nullcontext
    from modulos.pagos import servicio_paquetes

    paquete = {
        "id": "paquete-1", "usuario_id": "pasajero-1",
        "conductor_id": "conductor-1", "estado": "pendiente",
        "estado_pago_sena": "pagada", "destinatario": "Ana",
    }
    notificaciones = []
    monkeypatch.setattr(servicio_paquetes, "conexion", lambda: nullcontext(object()))
    monkeypatch.setattr(servicio_paquetes, "bloquear_recurso", lambda *args: None)
    monkeypatch.setattr(servicio_paquetes, "_exigir_rol", lambda *args: None)
    monkeypatch.setattr(
        servicio_paquetes.repositorio, "obtener_paquete_para_conductor",
        lambda *args: paquete,
    )
    monkeypatch.setattr(
        servicio_paquetes.repositorio, "actualizar_estado",
        lambda *args: False,
    )
    monkeypatch.setattr(
        servicio_paquetes, "_notificar_transicion",
        lambda *args: notificaciones.append(args),
    )

    try:
        servicio_paquetes.cambiar_estado_paquete(
            "paquete-1", servicio_paquetes.PaqueteEstadoBody(estado="aceptado"),
            {"google_id": "conductor-1"},
        )
        raise AssertionError("Debía rechazar una transición concurrente.")
    except servicio_paquetes.ErrorPaquete as error:
        assert error.codigo == 409

    assert notificaciones == []


def test_transicion_paquete_pasa_estado_previo_a_persistencia(monkeypatch) -> None:
    from contextlib import nullcontext
    from modulos.pagos import servicio_paquetes

    paquete = {
        "id": "paquete-1", "usuario_id": "pasajero-1",
        "conductor_id": "conductor-1", "estado": "pendiente",
        "estado_pago_sena": "pagada", "destinatario": "Ana",
    }
    transiciones = []
    monkeypatch.setattr(servicio_paquetes, "conexion", lambda: nullcontext(object()))
    monkeypatch.setattr(servicio_paquetes, "bloquear_recurso", lambda *args: None)
    monkeypatch.setattr(servicio_paquetes, "_exigir_rol", lambda *args: None)
    monkeypatch.setattr(
        servicio_paquetes.repositorio, "obtener_paquete_para_conductor",
        lambda *args: paquete,
    )
    monkeypatch.setattr(
        servicio_paquetes.repositorio, "actualizar_estado",
        lambda con, pid, nuevo, anterior: transiciones.append((pid, nuevo, anterior)) or True,
    )
    monkeypatch.setattr(servicio_paquetes, "_notificar_transicion", lambda *args: None)
    monkeypatch.setattr(
        servicio_paquetes.repositorio, "listar_paquetes_recibidos",
        lambda *args: [],
    )

    resultado = servicio_paquetes.cambiar_estado_paquete(
        "paquete-1", servicio_paquetes.PaqueteEstadoBody(estado="aceptado"),
        {"google_id": "conductor-1"},
    )

    assert resultado == []
    assert transiciones == [("paquete-1", "aceptado", "pendiente")]


def test_repositorio_paquetes_aplica_transicion_condicional() -> None:
    from modulos.pagos.persistencia import paquetes as repositorio_paquetes

    class Cursor:
        rowcount = 0

    class ConexionFalsa:
        consulta = ""
        parametros = ()

        def execute(self, consulta, parametros):
            self.consulta = consulta
            self.parametros = parametros
            return Cursor()

    con = ConexionFalsa()
    resultado = repositorio_paquetes.actualizar_estado(
        con, "paquete-1", "aceptado", "pendiente"
    )

    assert resultado is False
    assert "estado = ?" in con.consulta
    assert "estado_pago_sena = 'pagada'" in con.consulta
    assert "estado != 'cancelado'" in con.consulta
    assert con.parametros == ("aceptado", "paquete-1", "pendiente")



def test_checkout_no_devuelve_enlace_si_no_puede_guardar_preferencia(monkeypatch) -> None:
    solicitudes, liberaciones = [], []
    monkeypatch.setattr(servicio.repositorio, "obtener_paquete", lambda uid, pid: PAQUETE)
    monkeypatch.setattr(
        servicio.repositorio, "reservar_checkout_sena",
        lambda *args: True,
    )
    monkeypatch.setattr(
        servicio.repositorio, "liberar_checkout_sena",
        lambda pid, token: liberaciones.append((pid, token)) or True,
    )
    monkeypatch.setattr(
        servicio, "mercadopago_request",
        lambda metodo, ruta, body: _respuesta_checkout(solicitudes, body),
    )
    monkeypatch.setattr(
        servicio.repositorio, "guardar_preferencia_sena",
        lambda pid, pref, token: False,
    )

    try:
        servicio.crear_checkout_sena(
            "paquete-1", {"google_id": "pasajero-1"}
        )
        raise AssertionError("No debe devolver un checkout que no quedó asociado al paquete.")
    except servicio.ErrorCheckoutPaquete as error:
        assert error.codigo == 409
        assert "estado del envío cambió" in error.mensaje

    assert solicitudes
    assert liberaciones and liberaciones[0][0] == "paquete-1"


def test_webhook_no_confirma_pago_si_no_cumple_integridad_de_sena(monkeypatch) -> None:
    secreto, data_id, request_id, timestamp = "secreto", "pay-1", "req-1", str(int(time.time()))
    pago_base = _pago_aprobado()
    variantes = [
        ({**pago_base, "status": "pending"}, PAQUETE),
        ({**pago_base, "currency_id": "USD"}, PAQUETE),
        ({**pago_base, "external_reference": "paquete-inexistente"}, PAQUETE),
        ({**pago_base, "external_reference": ""}, PAQUETE),
        ({**pago_base, "transaction_amount": 999}, PAQUETE),
        (pago_base, {**PAQUETE, "metodo_pago_sena": "transferencia"}),
    ]

    for pago, paquete in variantes:
        monkeypatch.setenv("MERCADOPAGO_WEBHOOK_SECRET", secreto)
        monkeypatch.setattr(
            servicio, "mercadopago_request",
            lambda *args, pago=pago: pago,
        )
        monkeypatch.setattr(
            servicio.repositorio, "obtener_paquete_por_id",
            lambda paquete_id, paquete=paquete: (
                paquete if paquete_id == paquete["id"] else None
            ),
        )
        confirmados = []
        monkeypatch.setattr(
            servicio.repositorio, "confirmar_sena_paquete",
            lambda paquete_id, pago_id, confirmados=confirmados: (
                confirmados.append((paquete_id, pago_id))
            ),
        )

        resultado = servicio.procesar_webhook(
            _firma_valida(secreto, data_id, request_id, timestamp),
            request_id, data_id, {"type": "payment"},
        )

        assert resultado == {"ok": True, "confirmado": False}
        assert confirmados == []




def test_webhook_acepta_reintentos_firmados_con_timestamp_antiguo(monkeypatch) -> None:
    secreto, data_id, request_id = "secreto", "pay-1", "req-1"
    timestamp = str(int(time.time()) - 3600)
    monkeypatch.setenv("MERCADOPAGO_WEBHOOK_SECRET", secreto)
    monkeypatch.setattr(servicio, "mercadopago_request", _solicitar_mercado_pago)
    monkeypatch.setattr(servicio.repositorio, "obtener_paquete_por_id", lambda pid: PAQUETE)
    confirmados = []
    monkeypatch.setattr(
        servicio.repositorio, "confirmar_sena_paquete",
        lambda pid, pago: confirmados.append((pid, pago)) or True,
    )

    resultado = servicio.procesar_webhook(
        _firma_valida(secreto, data_id, request_id, timestamp),
        request_id, data_id, {"type": "payment"},
    )

    assert resultado == {"ok": True, "confirmado": True}
    assert confirmados == [("paquete-1", "pay-1")]


def test_webhook_rechaza_timestamp_no_numerico_aunque_la_firma_coincida(monkeypatch) -> None:
    secreto, data_id, request_id, timestamp = "secreto", "pay-1", "req-1", "ayer"
    monkeypatch.setenv("MERCADOPAGO_WEBHOOK_SECRET", secreto)
    firma = _firma_valida(secreto, data_id, request_id, timestamp)

    try:
        servicio.procesar_webhook(
            firma, request_id, data_id, {"type": "payment"},
        )
        raise AssertionError("No debía aceptar una marca temporal inválida.")
    except servicio.ErrorCheckoutPaquete as error:
        assert error.codigo == 401
        assert "marca temporal" in error.mensaje

def test_checkout_conserva_lease_si_el_proveedor_no_confirma_si_creo_la_preferencia(monkeypatch) -> None:
    reservas, liberaciones = [], []

    class ErrorProveedorAmbiguo(Exception):
        codigo = 503

    monkeypatch.setattr(servicio.repositorio, "obtener_paquete", lambda uid, pid: PAQUETE)
    monkeypatch.setattr(
        servicio.repositorio, "reservar_checkout_sena",
        lambda pid, token, ahora, lease: reservas.append((pid, token, ahora, lease)) or True,
    )
    monkeypatch.setattr(
        servicio.repositorio, "liberar_checkout_sena",
        lambda pid, token: liberaciones.append((pid, token)) or True,
    )
    monkeypatch.setattr(
        servicio, "mercadopago_request",
        lambda *args: (_ for _ in ()).throw(ErrorProveedorAmbiguo("timeout")),
    )

    try:
        servicio.crear_checkout_sena("paquete-1", {"google_id": "pasajero-1"})
        raise AssertionError("La operación debe informar que el proveedor no respondió.")
    except ErrorProveedorAmbiguo:
        pass

    assert len(reservas) == 1
    assert reservas[0][3] > reservas[0][2]
    assert liberaciones == []


def test_webhook_repetido_consulta_ledger_sin_volver_a_mercado_pago(monkeypatch) -> None:
    secreto, data_id, request_id, timestamp = (
        "secreto", "pay-ya-registrado", "req-repetido", str(int(time.time())),
    )
    monkeypatch.setenv("MERCADOPAGO_WEBHOOK_SECRET", secreto)
    consultas_ledger = []
    llamadas_proveedor = []

    def pago_ya_registrado(pago_id):
        consultas_ledger.append(pago_id)
        return pago_id == data_id

    def proveedor(*args, **kwargs):
        llamadas_proveedor.append(args)
        raise AssertionError("Un webhook ya registrado no debe consultar Mercado Pago.")

    monkeypatch.setattr(
        servicio.repositorio, "pago_sena_ya_registrado", pago_ya_registrado,
        raising=False,
    )
    monkeypatch.setattr(servicio, "mercadopago_request", proveedor)

    resultado = servicio.procesar_webhook(
        _firma_valida(secreto, data_id, request_id, timestamp),
        request_id, data_id, {"type": "payment"},
    )

    assert resultado == {"ok": True, "confirmado": False}
    assert consultas_ledger == [data_id]
    assert llamadas_proveedor == []
