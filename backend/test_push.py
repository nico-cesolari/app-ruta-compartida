# Archivo: backend/test_push.py
"""Pruebas del adaptador síncrono de entregas push de Expo."""
from __future__ import annotations

import pytest

import push


def test_entrega_sin_dispositivos_no_consulta_expo(monkeypatch):
    monkeypatch.setattr(push, "_obtener_tokens", lambda _usuario: [])
    enviados = []
    monkeypatch.setattr(push, "_enviar_lote", lambda *args: enviados.append(args))

    push.enviar_a_usuario_sincrono("usuario-1", "Título", "Cuerpo")

    assert enviados == []


def test_entrega_envia_en_lotes_de_hasta_cien(monkeypatch):
    tokens = [f"token-{indice}" for indice in range(205)]
    lotes = []

    monkeypatch.setattr(push, "_obtener_tokens", lambda _usuario: tokens)
    monkeypatch.setattr(
        push, "_enviar_lote",
        lambda lote, *_args: lotes.append(lote) or [{"status": "ok"} for _ in lote],
    )

    push.enviar_a_usuario_sincrono("usuario-1", "Título", "Cuerpo")

    assert [len(lote) for lote in lotes] == [100, 100, 5]


def test_error_de_proveedor_se_propaga_para_permitir_reintento(monkeypatch):
    monkeypatch.setattr(push, "_obtener_tokens", lambda _usuario: ["token-1"])

    def proveedor_no_disponible(*_args):
        raise TimeoutError("Expo no responde")

    monkeypatch.setattr(push, "_enviar_lote", proveedor_no_disponible)

    with pytest.raises(TimeoutError, match="Expo no responde"):
        push.enviar_a_usuario_sincrono("usuario-1", "Título", "Cuerpo")


def test_token_no_registrado_se_elimina_sin_reintentar_envio(monkeypatch):
    monkeypatch.setattr(push, "_obtener_tokens", lambda _usuario: ["token-muerto"])
    monkeypatch.setattr(
        push, "_enviar_lote",
        lambda *_args: [{
            "status": "error",
            "details": {"error": "DeviceNotRegistered"},
        }],
    )
    eliminados = []
    monkeypatch.setattr(push, "_eliminar_tokens_invalidos", eliminados.extend)

    push.enviar_a_usuario_sincrono("usuario-1", "Título", "Cuerpo")

    assert eliminados == ["token-muerto"]


def test_rechazo_recuperable_de_expo_se_propaga(monkeypatch):
    monkeypatch.setattr(push, "_obtener_tokens", lambda _usuario: ["token-1"])
    monkeypatch.setattr(
        push, "_enviar_lote",
        lambda *_args: [{
            "status": "error",
            "message": "Message rate exceeded",
            "details": {"error": "MessageRateExceeded"},
        }],
    )
    monkeypatch.setattr(push, "_eliminar_tokens_invalidos", lambda _tokens: None)

    with pytest.raises(RuntimeError, match="Expo rechazó"):
        push.enviar_a_usuario_sincrono("usuario-1", "Título", "Cuerpo")


def test_cantidad_de_tickets_incorrecta_falla(monkeypatch):
    monkeypatch.setattr(push, "_obtener_tokens", lambda _usuario: ["token-1", "token-2"])
    monkeypatch.setattr(push, "_enviar_lote", lambda *_args: [{"status": "ok"}])

    with pytest.raises(RuntimeError, match="cantidad inesperada"):
        push.enviar_a_usuario_sincrono("usuario-1", "Título", "Cuerpo")



def test_elimina_tokens_invalidos_con_una_operacion_masiva(monkeypatch):
    from contextlib import contextmanager

    llamadas = []
    conexiones = []

    class ConexionFalsa:
        def executemany(self, consulta, parametros):
            llamadas.append((consulta, list(parametros)))

    @contextmanager
    def conexion_falsa():
        conexiones.append(True)
        yield ConexionFalsa()

    monkeypatch.setattr(push, "conexion", conexion_falsa)

    push._eliminar_tokens_invalidos([
        "token-a", "token-b", "token-a", "token-c",
    ])

    assert len(conexiones) == 1
    assert llamadas == [(
        "DELETE FROM tokens_push WHERE token = ?",
        [("token-a",), ("token-b",), ("token-c",)],
    )]



def test_iterador_push_separa_exitos_rechazos_y_tokens_invalidos(monkeypatch):
    lote = ["token-ok", "token-rate", "token-muerto"]
    monkeypatch.setattr(
        push, "_enviar_lote",
        lambda *_args: [
            {"status": "ok"},
            {"status": "error", "message": "Rate exceeded"},
            {
                "status": "error",
                "details": {"error": "DeviceNotRegistered"},
            },
        ],
    )
    eliminados = []
    monkeypatch.setattr(
        push, "_eliminar_tokens_invalidos", eliminados.extend,
    )

    resultados = list(
        push.iterar_resultados_lotes(lote, "Título", "Cuerpo")
    )

    assert len(resultados) == 1
    assert resultados[0]["enviados"] == ["token-ok"]
    assert resultados[0]["invalidos"] == ["token-muerto"]
    assert resultados[0]["fallos"] == [
        {"token": "token-rate", "mensaje": "Rate exceeded"}
    ]
    assert eliminados == ["token-muerto"]


def test_iterador_push_persiste_resultados_lote_a_lote(monkeypatch):
    lotes = []
    monkeypatch.setattr(
        push, "_enviar_lote",
        lambda tokens, *_args: (
            lotes.append(list(tokens)) or [{"status": "ok"} for _ in tokens]
        ),
    )

    resultados = list(
        push.iterar_resultados_lotes(
            [f"token-{indice}" for indice in range(205)],
            "Título", "Cuerpo",
        )
    )

    assert lotes == [
        [f"token-{indice}" for indice in range(100)],
        [f"token-{indice}" for indice in range(100, 200)],
        [f"token-{indice}" for indice in range(200, 205)],
    ]
    assert [len(resultado["enviados"]) for resultado in resultados] == [
        100, 100, 5,
    ]



def test_iterador_renueva_lease_antes_de_cada_lote(monkeypatch):
    llamadas = []
    renovaciones = []

    def enviar(tokens, *_args):
        llamadas.append(list(tokens))
        return [{"status": "ok"} for _ in tokens]

    monkeypatch.setattr(push, "_enviar_lote", enviar)
    resultados = list(
        push.iterar_resultados_lotes(
            [f"token-{indice}" for indice in range(205)],
            "Título",
            "Cuerpo",
            antes_de_enviar=lambda: renovaciones.append(True),
        )
    )

    assert len(resultados) == 3
    assert len(llamadas) == 3
    assert renovaciones == [True, True, True]


def test_iterador_no_envia_si_no_puede_renovar_lease(monkeypatch):
    llamadas = []
    monkeypatch.setattr(
        push, "_enviar_lote",
        lambda *_args: llamadas.append(True) or [{"status": "ok"}],
    )

    with pytest.raises(RuntimeError, match="lease perdido"):
        list(
            push.iterar_resultados_lotes(
                ["token-1"], "Título", "Cuerpo",
                antes_de_enviar=lambda: (_ for _ in ()).throw(
                    RuntimeError("lease perdido")
                ),
            )
        )

    assert llamadas == []


def test_respuesta_expo_se_lee_con_limite_de_tamano(monkeypatch):
    class RespuestaGrande:
        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return None

        def read(self, limite):
            assert limite == push._MAX_BYTES_RESPUESTA_EXPO + 1
            return b"x" * limite

    monkeypatch.setattr(
        push.urllib.request, "urlopen", lambda *_args, **_kwargs: RespuestaGrande(),
    )

    with pytest.raises(RuntimeError, match="demasiado grande"):
        push._enviar_lote(["token-1"], "Título", "Cuerpo", {})


@pytest.mark.parametrize(
    "cuerpo",
    [
        b"no-json",
        b"[]",
        b'{"data": "no-es-una-lista"}',
    ],
)
def test_respuesta_expo_invalida_se_rechaza_de_forma_controlada(monkeypatch, cuerpo):
    class RespuestaFalsa:
        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return None

        def read(self, _limite):
            return cuerpo

    monkeypatch.setattr(
        push.urllib.request, "urlopen", lambda *_args, **_kwargs: RespuestaFalsa(),
    )

    with pytest.raises(RuntimeError, match="respuesta JSON inválida|formato de respuesta inválido|cantidad inesperada"):
        push._enviar_lote(["token-1"], "Título", "Cuerpo", {})

