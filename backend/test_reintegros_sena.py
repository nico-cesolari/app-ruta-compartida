# Archivo: backend/test_reintegros_sena.py
"""Pruebas del flujo administrativo e idempotente de reintegros."""
from __future__ import annotations

import pytest

from modulos.pagos.casos_uso.reintegros import GestorReintegros
from modulos.pagos.errores import ErrorServicioPago


class RepositorioFalso:
    def __init__(self, estado="pendiente"):
        self.reintegro = {
            "id": "reintegro-1",
            "pago_id": "pay-123",
            "paquete_id": "paquete-1",
            "importe_centavos": 100000,
            "moneda_codigo": "ARS",
            "estado": estado,
            "clave_idempotencia": "uuid-estable-1",
            "lease_token_operacion": "lease-1",
        }
        self.resultados = []
        self.errores = []

    def reservar_solicitud(self, reintegro_id, actor_id, ahora, duracion):
        assert reintegro_id == "reintegro-1"
        assert actor_id == "admin-1"
        return dict(self.reintegro)

    def registrar_resultado(
        self, reintegro_id, lease, actor, estado, proveedor, referencia, detalle,
    ):
        self.resultados.append(
            (reintegro_id, lease, actor, estado, proveedor, referencia, detalle)
        )
        return True

    def registrar_error(self, reintegro_id, lease, actor, detalle, requiere_revision=False):
        self.errores.append(
            (reintegro_id, lease, actor, detalle, requiere_revision)
        )
        return True


def _pago_aprobado():
    return {
        "id": "pay-123",
        "external_reference": "paquete-1",
        "status": "approved",
        "currency_id": "ARS",
        "transaction_amount": 1000,
    }


@pytest.mark.parametrize(
    "clave",
    ["", "x" * 129, "clave con espacios", "clave\ninyectada", "\u00e9" * 12],
)
def test_reintegro_rechaza_clave_idempotencia_invalida_antes_de_contactar_proveedor(clave):
    repo = RepositorioFalso()
    repo.reintegro["clave_idempotencia"] = clave
    llamadas = []

    with pytest.raises(ErrorServicioPago) as error:
        GestorReintegros(
            repo,
            lambda *args, **kwargs: llamadas.append(args),
        ).solicitar("reintegro-1", "admin-1")

    assert error.value.codigo == 409
    assert llamadas == []
    assert repo.errores[0][4] is True
    assert repo.resultados == []


@pytest.mark.parametrize(
    "importe",
    ["100000.5", "NaN", "Infinity", True, False, 0, -1, None],
)
def test_reintegro_rechaza_centavos_corruptos_antes_de_contactar_proveedor(importe):
    repo = RepositorioFalso()
    repo.reintegro["importe_centavos"] = importe
    llamadas = []

    with pytest.raises(ErrorServicioPago) as error:
        GestorReintegros(
            repo,
            lambda *args, **kwargs: llamadas.append(args),
        ).solicitar("reintegro-1", "admin-1")

    assert error.value.codigo == 409
    assert llamadas == []
    assert repo.errores[0][4] is True
    assert repo.resultados == []


def test_reintegro_rechaza_moneda_sin_adaptador_antes_de_contactar_proveedor():
    repo = RepositorioFalso()
    repo.reintegro["moneda_codigo"] = "ZZZ"
    llamadas = []

    with pytest.raises(ErrorServicioPago) as error:
        GestorReintegros(
            repo,
            lambda *args, **kwargs: llamadas.append(args),
        ).solicitar("reintegro-1", "admin-1")

    assert error.value.codigo == 409
    assert llamadas == []
    assert repo.errores[0][4] is True


def test_reintegro_solicita_monto_historico_con_clave_idempotente():
    repo = RepositorioFalso()
    llamadas = []

    def solicitar(metodo, ruta, payload=None, *, headers_adicionales=None):
        llamadas.append((metodo, ruta, payload, headers_adicionales))
        if metodo == "GET" and ruta == "/v1/payments/pay-123":
            return _pago_aprobado()
        if metodo == "GET" and ruta == "/v1/payments/pay-123/refunds":
            return []
        assert metodo == "POST"
        return {
            "id": "refund-900",
            "payment_id": "pay-123",
            "amount": 1000,
            "status": "approved",
        }

    gestor = GestorReintegros(
        repositorio_reintegros=repo,
        solicitar_pago=solicitar,
        reloj_epoch=lambda: 1_800_000_000,
    )

    resultado = gestor.solicitar("reintegro-1", "admin-1")

    assert resultado == {
        "reintegro_id": "reintegro-1",
        "pago_id": "pay-123",
        "importe_centavos": 100000,
        "moneda_codigo": "ARS",
        "estado": "reintegrado",
        "estado_proveedor": "approved",
        "referencia_reintegro": "refund-900",
        "ya_reintegrado": False,
    }
    assert llamadas[0][0:2] == ("GET", "/v1/payments/pay-123")
    assert llamadas[1][0:2] == ("GET", "/v1/payments/pay-123/refunds")
    assert llamadas[2] == (
        "POST", "/v1/payments/pay-123/refunds",
        None,
        {"X-Idempotency-Key": "uuid-estable-1"},
    )
    assert repo.resultados[0][3:6] == ("reintegrado", "approved", "refund-900")
    assert repo.errores == []


def test_reintegro_reconoce_devolucion_en_proceso_sin_crear_otra():
    repo = RepositorioFalso()
    llamadas = []

    def solicitar(metodo, ruta, payload=None, *, headers_adicionales=None):
        llamadas.append((metodo, ruta))
        if ruta == "/v1/payments/pay-123":
            return _pago_aprobado()
        return [{
            "id": "refund-in-process",
            "payment_id": "pay-123",
            "amount": 1000,
            "status": "processing",
        }]

    resultado = GestorReintegros(repo, solicitar).solicitar(
        "reintegro-1", "admin-1",
    )

    assert resultado["estado"] == "en_proceso"
    assert resultado["referencia_reintegro"] == "refund-in-process"
    assert llamadas == [
        ("GET", "/v1/payments/pay-123"),
        ("GET", "/v1/payments/pay-123/refunds"),
    ]
    assert repo.resultados[0][3:5] == ("en_proceso", "processing")


def test_reintegro_no_solicita_devolucion_si_no_coincide_el_pago_original():
    repo = RepositorioFalso()
    llamadas = []

    def solicitar(metodo, ruta, payload=None, *, headers_adicionales=None):
        llamadas.append((metodo, ruta))
        return {
            **_pago_aprobado(),
            "transaction_amount": 999,
        }

    gestor = GestorReintegros(repo, solicitar)
    with pytest.raises(ErrorServicioPago) as error:
        gestor.solicitar("reintegro-1", "admin-1")

    assert error.value.codigo == 409
    assert len(llamadas) == 1
    assert repo.errores[0][4] is True
    assert repo.resultados == []


def test_pago_original_debe_pertenecer_al_paquete_del_reintegro():
    repo = RepositorioFalso()
    llamadas = []

    def solicitar(metodo, ruta, payload=None, *, headers_adicionales=None):
        llamadas.append((metodo, ruta))
        return {**_pago_aprobado(), "external_reference": "otro-paquete"}

    with pytest.raises(ErrorServicioPago) as error:
        GestorReintegros(repo, solicitar).solicitar("reintegro-1", "admin-1")

    assert error.value.codigo == 409
    assert llamadas == [("GET", "/v1/payments/pay-123")]
    assert repo.errores[0][4] is True
    assert repo.resultados == []


def test_reintegros_parciales_aprobados_se_suman_antes_de_marcar_completo():
    repo = RepositorioFalso()
    llamadas = []

    def solicitar(metodo, ruta, payload=None, *, headers_adicionales=None):
        llamadas.append((metodo, ruta))
        if ruta == "/v1/payments/pay-123":
            return _pago_aprobado()
        return [
            {"id": "refund-a", "payment_id": "pay-123", "amount": 400, "status": "approved"},
            {"id": "refund-b", "payment_id": "pay-123", "amount": 600, "status": "approved"},
        ]

    resultado = GestorReintegros(repo, solicitar).solicitar(
        "reintegro-1", "admin-1",
    )

    assert resultado["estado"] == "reintegrado"
    assert resultado["referencia_reintegro"] == "refund-a,refund-b"
    assert llamadas == [
        ("GET", "/v1/payments/pay-123"),
        ("GET", "/v1/payments/pay-123/refunds"),
    ]
    assert repo.resultados[0][3] == "reintegrado"


def test_reintegro_duplicado_o_por_importe_excesivo_exige_revision():
    repo = RepositorioFalso()
    llamadas = []

    def solicitar(metodo, ruta, payload=None, *, headers_adicionales=None):
        llamadas.append((metodo, ruta))
        if ruta == "/v1/payments/pay-123":
            return _pago_aprobado()
        return [
            {"id": "refund-a", "payment_id": "pay-123", "amount": 1000, "status": "approved"},
            {"id": "refund-b", "payment_id": "pay-123", "amount": 1000, "status": "approved"},
        ]

    resultado = GestorReintegros(repo, solicitar).solicitar(
        "reintegro-1", "admin-1",
    )

    assert resultado["estado"] == "requiere_revision"
    assert resultado["estado_proveedor"] == "refund_total_exceeds_payment"
    assert llamadas == [
        ("GET", "/v1/payments/pay-123"),
        ("GET", "/v1/payments/pay-123/refunds"),
    ]
    assert repo.resultados[0][3] == "requiere_revision"


def test_reintegro_parcial_aprobado_y_parcial_pendiente_no_dispara_otra_devolucion():
    repo = RepositorioFalso()
    llamadas = []

    def solicitar(metodo, ruta, payload=None, *, headers_adicionales=None):
        llamadas.append((metodo, ruta))
        if ruta == "/v1/payments/pay-123":
            return _pago_aprobado()
        return [
            {"id": "refund-a", "payment_id": "pay-123", "amount": 400, "status": "approved"},
            {"id": "refund-b", "payment_id": "pay-123", "amount": 600, "status": "processing"},
        ]

    resultado = GestorReintegros(repo, solicitar).solicitar(
        "reintegro-1", "admin-1",
    )

    assert resultado["estado"] == "en_proceso"
    assert resultado["referencia_reintegro"] == "refund-a,refund-b"
    assert len(llamadas) == 2
    assert repo.resultados[0][3] == "en_proceso"


def test_reintegro_rechaza_respuesta_mixta_del_listado_del_proveedor():
    repo = RepositorioFalso()

    def solicitar(metodo, ruta, payload=None, *, headers_adicionales=None):
        if ruta == "/v1/payments/pay-123":
            return _pago_aprobado()
        return [{"payment_id": "pay-ajeno", "amount": 1000, "status": "approved"}]

    with pytest.raises(ErrorServicioPago) as error:
        GestorReintegros(repo, solicitar).solicitar("reintegro-1", "admin-1")

    assert error.value.codigo == 502
    assert repo.errores[0][4] is False
    assert repo.resultados == []

def test_respuesta_en_proceso_sin_referencia_exige_revision():
    repo = RepositorioFalso()

    def solicitar(metodo, ruta, payload=None, *, headers_adicionales=None):
        if ruta == "/v1/payments/pay-123":
            return _pago_aprobado()
        if ruta.endswith("/refunds") and metodo == "GET":
            return []
        return {"payment_id": "pay-123", "amount": 1000, "status": "processing"}

    with pytest.raises(ErrorServicioPago) as error:
        GestorReintegros(repo, solicitar).solicitar("reintegro-1", "admin-1")

    assert error.value.codigo == 409
    assert repo.errores[0][4] is True
    assert repo.resultados == []

def test_reintegro_mantiene_reintento_seguro_si_mp_no_responde():
    repo = RepositorioFalso()

    def solicitar(*args, **kwargs):
        if args[0] == "GET" and args[1] == "/v1/payments/pay-123":
            return _pago_aprobado()
        if args[0] == "GET":
            return []
        raise ErrorServicioPago(503, "Mercado Pago no responde.")

    with pytest.raises(ErrorServicioPago) as error:
        GestorReintegros(repo, solicitar).solicitar("reintegro-1", "admin-1")

    assert error.value.codigo == 503
    assert repo.errores[0][4] is False
    assert "uuid-estable-1" in repo.reintegro["clave_idempotencia"]


def test_reintegro_aprobado_es_idempotente_y_no_repite_llamadas():
    repo = RepositorioFalso(estado="reintegrado")
    repo.reintegro["ya_reintegrado"] = True
    llamadas = []

    resultado = GestorReintegros(
        repo, lambda *args, **kwargs: llamadas.append(args),
    ).solicitar("reintegro-1", "admin-1")

    assert resultado["estado"] == "reintegrado"
    assert resultado["ya_reintegrado"] is True
    assert llamadas == []


def test_respuesta_aprobada_sin_referencia_exige_revision():
    repo = RepositorioFalso()

    def solicitar(metodo, ruta, payload=None, *, headers_adicionales=None):
        if ruta == "/v1/payments/pay-123":
            return _pago_aprobado()
        if ruta.endswith("/refunds") and metodo == "GET":
            return []
        return {"payment_id": "pay-123", "amount": 1000, "status": "approved"}

    with pytest.raises(ErrorServicioPago) as error:
        GestorReintegros(repo, solicitar).solicitar("reintegro-1", "admin-1")

    assert error.value.codigo == 409
    assert repo.errores[0][4] is True
