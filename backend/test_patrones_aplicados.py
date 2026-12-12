# Archivo: backend/test_patrones_aplicados.py
"""Pruebas de los patrones State, Observer e Iterator."""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor

import pytest

from compartido.eventos import BusEventos, EventoDominio
from modulos.viajes.estados_viaje import EstadoViaje


def test_state_finaliza_viaje_publicado_y_completo() -> None:
    assert EstadoViaje.desde("publicado").al_finalizar().valor == "finalizado"
    assert EstadoViaje.desde("completo").al_finalizar().valor == "finalizado"


def test_state_reabre_viaje_completo_al_liberar_asientos() -> None:
    actual = EstadoViaje.desde("completo")
    assert actual.ajustar_disponibilidad(1).valor == "publicado"
    assert actual.ajustar_disponibilidad(0).valor == "completo"


def test_state_cierra_viaje_al_ocupar_el_ultimo_asiento() -> None:
    assert EstadoViaje.desde("publicado").ajustar_disponibilidad(0).valor == "completo"
    assert EstadoViaje.desde("publicado").ajustar_disponibilidad(2).valor == "publicado"


def test_observer_notifica_a_todos_los_suscriptores_en_orden() -> None:
    bus = BusEventos()
    recibidos: list[str] = []
    bus.suscribir("viaje.publicado", lambda con, evento: recibidos.append("auditoria"))
    bus.suscribir("viaje.publicado", lambda con, evento: recibidos.append("notificaciones"))
    bus.publicar(None, EventoDominio("viaje.publicado", {"viaje_id": "v1"}))
    assert recibidos == ["auditoria", "notificaciones"]


def test_suscripciones_repetidas_en_paralelo_registran_un_solo_observador() -> None:
    bus = BusEventos()
    recibidos = []
    observador = lambda con, evento: recibidos.append(evento.datos["id"])
    with ThreadPoolExecutor(max_workers=8) as ejecutor:
        futuros = [
            ejecutor.submit(bus.suscribir, "viaje.publicado", observador)
            for _ in range(40)
        ]
        for futuro in futuros:
            futuro.result()
    bus.publicar(None, EventoDominio("viaje.publicado", {"id": "v1"}))
    assert recibidos == ["v1"]


def test_evento_copia_y_congela_su_payload() -> None:
    datos = {"viaje_id": "v1"}
    evento = EventoDominio("viaje.publicado", datos)
    datos["viaje_id"] = "v2"
    assert evento.datos["viaje_id"] == "v1"
    with pytest.raises(TypeError):
        evento.datos["viaje_id"] = "v3"


def test_nueva_suscripcion_durante_publicacion_aplica_al_siguiente_evento() -> None:
    bus = BusEventos()
    recibidos = []

    def segundo(con, evento):
        recibidos.append("segundo")

    def primero(con, evento):
        recibidos.append("primero")
        bus.suscribir("viaje.publicado", segundo)

    bus.suscribir("viaje.publicado", primero)
    evento = EventoDominio("viaje.publicado", {"viaje_id": "v1"})
    bus.publicar(None, evento)
    assert recibidos == ["primero"]
    bus.publicar(None, evento)
    assert recibidos == ["primero", "primero", "segundo"]


def test_error_de_observador_se_propaga_para_permitir_rollback() -> None:
    bus = BusEventos()
    recibidos = []

    def persistir(con, evento):
        recibidos.append("persistencia")

    def fallar(con, evento):
        raise RuntimeError("No se pudo persistir el evento.")

    bus.suscribir("viaje.publicado", persistir)
    bus.suscribir("viaje.publicado", fallar)
    with pytest.raises(RuntimeError, match="No se pudo persistir"):
        bus.publicar(None, EventoDominio("viaje.publicado", {"viaje_id": "v1"}))
    assert recibidos == ["persistencia"]


