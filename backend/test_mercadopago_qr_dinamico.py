# Archivo: backend/test_mercadopago_qr_dinamico.py
"""Contratos de seguridad para las órdenes QR dinámicas de Mercado Pago."""
from __future__ import annotations

from contextlib import contextmanager
from decimal import Decimal
import sqlite3

import pytest

import modulos.pagos.casos_uso.mercadopago_qr as casos_qr
from modulos.pagos.casos_uso.mercadopago_qr import GestorMercadoPagoQr

from modulos.pagos.proveedores.mercadopago_qr import (
    construir_payload_orden_qr,
    extraer_id_orden_notificada,
    verificar_firma_webhook,
    validar_orden_creada,
    validar_orden_pagada,
    normalizar_estado_orden,
)


def test_payload_crea_un_qr_dinamico_unico_y_con_importe_exacto():
    payload = construir_payload_orden_qr(
        referencia_externa="rc-cobro-123",
        importe=Decimal("1250.50"),
        descripcion="Pago de viaje compartido",
    )

    assert payload["type"] == "qr"
    assert payload["external_reference"] == "rc-cobro-123"
    assert payload["total_amount"] == "1250.50"
    assert payload["expiration_time"] == "PT15M"
    assert payload["config"]["qr"]["mode"] == "dynamic"
    assert payload["transactions"]["payments"] == [{"amount": "1250.50"}]
    assert payload["items"][0]["unit_price"] == "1250.50"
    assert payload["items"][0]["quantity"] == 1
    assert payload["items"][0]["unit_measure"] == "unit"


@pytest.mark.parametrize("importe", [0, -1, "nan", "inf", "no-es-un-importe"])
def test_payload_rechaza_importes_no_cobrables(importe):
    with pytest.raises(ValueError):
        construir_payload_orden_qr(
            referencia_externa="rc-cobro-123",
            importe=importe,
            descripcion="Pago de viaje compartido",
        )


def test_payload_rechaza_referencias_con_datos_personales_o_formato_invalido():
    with pytest.raises(ValueError):
        construir_payload_orden_qr(
            referencia_externa="pasajero@mail.com",
            importe=100,
            descripcion="Pago de viaje compartido",
        )


def test_creacion_exige_id_referencia_y_trama_qr_devuelta_por_proveedor():
    respuesta = {
        "id": "ORD123",
        "type": "qr",
        "external_reference": "rc-cobro-123",
        "status": "created",
        "type_response": {"qr_data": "000201010212..."},
    }

    orden = validar_orden_creada(respuesta, "rc-cobro-123")

    assert orden["id"] == "ORD123"
    assert orden["qr_data"] == "000201010212..."


@pytest.mark.parametrize(
    "respuesta",
    [
        {},
        {"id": "ORD123", "external_reference": "otra", "type_response": {"qr_data": "qr"}},
        {"id": "ORD123", "external_reference": "rc-cobro-123", "type_response": {}},
        {"id": "ORD123", "type": "payment", "external_reference": "rc-cobro-123",
         "type_response": {"qr_data": "qr"}},
    ],
)
def test_creacion_no_acepta_respuestas_incompletas_o_de_otra_operacion(respuesta):
    with pytest.raises(ValueError):
        validar_orden_creada(respuesta, "rc-cobro-123")


def test_orden_pagada_solo_coincide_con_referencia_importe_moneda_y_vendedor():
    orden = {
        "id": "ORD123",
        "type": "qr",
        "status": "processed",
        "status_detail": "accredited",
        "external_reference": "rc-cobro-123",
        "user_id": "987654",
        "currency": "ARS",
        "total_amount": "1250.50",
        "total_paid_amount": "1250.50",
    }

    assert validar_orden_pagada(
        orden,
        referencia_externa="rc-cobro-123",
        importe_esperado=Decimal("1250.50"),
        moneda_esperada="ARS",
        vendedor_esperado="987654",
    )


@pytest.mark.parametrize(
    "cambio",
    [
        {"status": "created"},
        {"external_reference": "otra"},
        {"total_amount": "1250.49"},
        {"currency": "USD"},
        {"user_id": "111"},
    ],
)
def test_orden_no_se_confirma_si_no_coincide_cualquier_dato_financiero(cambio):
    orden = {
        "id": "ORD123",
        "type": "qr",
        "status": "processed",
        "status_detail": "accredited",
        "external_reference": "rc-cobro-123",
        "user_id": "987654",
        "currency": "ARS",
        "total_amount": "1250.50",
        "total_paid_amount": "1250.50",
        **cambio,
    }

    assert not validar_orden_pagada(
        orden,
        referencia_externa="rc-cobro-123",
        importe_esperado=Decimal("1250.50"),
        moneda_esperada="ARS",
        vendedor_esperado="987654",
    )


@pytest.mark.parametrize(
    ("estado", "esperado"),
    [
        ("created", "pendiente"),
        ("processed", "pagado"),
        ("canceled", "cancelado"),
        ("refunded", "reintegrado"),
        ("expired", "vencido"),
        ("otro_estado", "requiere_revision"),
    ],
)
def test_estado_de_orden_se_normaliza_sin_inferir_pagos(estado, esperado):
    assert normalizar_estado_orden(estado) == esperado


def test_webhook_solo_extrae_id_de_orden_y_no_confirma_por_el_body():
    body = {"type": "order", "data": {"id": "ORD123"}, "status": "processed"}

    assert extraer_id_orden_notificada("ORD123", body) == "ORD123"
    assert extraer_id_orden_notificada("", body) == "ORD123"
    assert extraer_id_orden_notificada("", {"status": "processed"}) is None


def test_validar_orden_exige_acreditacion_y_total_pagado():
    base = {
        "id": "ORD123",
        "type": "qr",
        "status": "processed",
        "status_detail": "accredited",
        "external_reference": "rc-cobro-123",
        "user_id": "987654",
        "currency": "ARS",
        "total_amount": "1250.50",
        "total_paid_amount": "1250.50",
    }
    argumentos = {
        "referencia_externa": "rc-cobro-123",
        "importe_esperado": Decimal("1250.50"),
        "moneda_esperada": "ARS",
        "vendedor_esperado": "987654",
    }
    assert validar_orden_pagada(base, **argumentos)
    assert not validar_orden_pagada({**base, "status_detail": "pending_waiting_payment"}, **argumentos)
    assert not validar_orden_pagada({**base, "total_paid_amount": "1200.00"}, **argumentos)


def test_firma_webhook_hmac_es_valida_y_no_acepta_cambios():
    import hashlib
    import hmac

    secreto = "secreto-de-prueba"
    request_id = "req-123"
    data_id = "ORD123"
    timestamp = "1730000000000"
    manifest = f"id:{data_id.lower()};request-id:{request_id};ts:{timestamp};"
    digest = hmac.new(secreto.encode(), manifest.encode(), hashlib.sha256).hexdigest()
    firma = f"ts={timestamp},v1={digest}"
    instante_firma = 1_730_000_000_000
    assert verificar_firma_webhook(firma, request_id, data_id, secreto, ahora_ms=instante_firma)
    assert not verificar_firma_webhook(firma, request_id, data_id, secreto, ahora_ms=instante_firma + 300_001)
    assert not verificar_firma_webhook(firma, "req-otra", data_id, secreto, ahora_ms=instante_firma)
    assert not verificar_firma_webhook(firma, request_id, "ORD-OTRA", secreto, ahora_ms=instante_firma)
    assert not verificar_firma_webhook("", request_id, data_id, secreto, ahora_ms=instante_firma)



def test_comprobante_se_consulta_por_id_y_solo_por_sus_participantes(monkeypatch):
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE viajes (id TEXT PRIMARY KEY, origen TEXT, destino TEXT);
        CREATE TABLE confirmaciones_cobro (
            id TEXT PRIMARY KEY, viaje_id TEXT, solicitud_id TEXT,
            pasajero_id TEXT, conductor_id TEXT, asiento_numero INTEGER,
            importe_centavos INTEGER, importe REAL, moneda_codigo TEXT,
            confirmado_en TEXT, metodo_confirmacion TEXT,
            referencia_proveedor TEXT, solicitud_pago_qr_id TEXT,
            estado_pago TEXT
        );
        CREATE TABLE pagos_qr_viaje (
            id TEXT PRIMARY KEY, confirmacion_id TEXT, orden_id TEXT, estado TEXT
        );
        INSERT INTO viajes VALUES ('viaje-1', 'Leones', 'Villa María');
        INSERT INTO confirmaciones_cobro VALUES (
            'recibo-123', 'viaje-1', 'solicitud-1', 'pasajero-1',
            'conductor-1', 2, 125050, 1250.50, 'ARS',
            '2026-12-03T12:00:00Z', 'mercadopago_qr', 'ORDEN-MP-1',
            'pago-qr-1', 'pagado'
        );
        INSERT INTO pagos_qr_viaje VALUES (
            'pago-qr-1', 'recibo-123', 'ORDEN-MP-1', 'pagado'
        );
        """
    )

    @contextmanager
    def abrir_conexion():
        yield con

    monkeypatch.setattr(casos_qr.db, "conexion", abrir_conexion)
    gestor = object.__new__(GestorMercadoPagoQr)

    comprobante = gestor.obtener_comprobante_pago(
        "recibo-123", {"google_id": "pasajero-1"},
    )

    assert comprobante["comprobante_id"] == "recibo-123"
    assert comprobante["pago_id"] == "pago-qr-1"
    assert comprobante["estado"] == "pagado"
    assert comprobante["importe"] == 1250.5
    assert comprobante["origen"] == "Leones"
    assert comprobante["destino"] == "Villa María"
    assert comprobante["confirmado_por_proveedor"] is True
    assert comprobante["orden_mercadopago_id"] == "ORDEN-MP-1"

    with pytest.raises(casos_qr.ErrorMercadoPagoQr) as error:
        gestor.obtener_comprobante_pago(
            "recibo-123", {"google_id": "usuario-ajeno"},
        )
    assert error.value.codigo == 404

    with pytest.raises(casos_qr.ErrorMercadoPagoQr) as error_sesion:
        gestor.obtener_comprobante_pago("recibo-123", {})
    assert error_sesion.value.codigo == 401
    con.close()
