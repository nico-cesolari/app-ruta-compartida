# Archivo: backend/test_trabajador_ubicaciones.py
"""Pruebas del ciclo de vida del trabajador de ubicaciones."""

from __future__ import annotations

from threading import Event

from modulos.mensajeria import trabajador_limpieza_ubicaciones as trabajador


def test_iniciar_arranca_y_detener_cierra_el_trabajador(monkeypatch) -> None:
    """Verifica que el trabajador limpia sesiones y se detiene correctamente."""
    limpieza_ejecutada = Event()
    monkeypatch.setattr(
        trabajador,
        "expirar_sesiones",
        lambda: limpieza_ejecutada.set(),
    )

    trabajador.detener_limpieza_ubicaciones()
    trabajador.iniciar_limpieza_ubicaciones()
    try:
        assert limpieza_ejecutada.wait(timeout=1)
    finally:
        trabajador.detener_limpieza_ubicaciones()

    assert trabajador._hilo is None


def test_limpieza_adquiere_lock_distribuido_antes_de_expirar_y_purgar(monkeypatch):
    from contextlib import contextmanager
    from datetime import datetime, timezone

    from modulos.mensajeria.casos_uso import ubicaciones

    eventos = []

    @contextmanager
    def abrir_conexion():
        eventos.append("abrir")
        yield object()
        eventos.append("cerrar")

    def bloquear(con, recurso):
        eventos.append(("lock", recurso))

    class Repositorio:
        @staticmethod
        def listar_sesiones_vencidas(_con, ahora_texto):
            eventos.append(("listar_vencidas", ahora_texto))
            return []

        @staticmethod
        def marcar_vencidas(_con, ahora_texto):
            eventos.append(("marcar_vencidas", ahora_texto))

        @staticmethod
        def listar_sesiones_a_purgar(_con, limite):
            eventos.append(("listar_purgar", limite))
            return []

        @staticmethod
        def purgar_coordenadas(_con, limite):
            eventos.append(("purgar", limite))

    actual = datetime(2026, 11, 29, 12, 0, tzinfo=timezone.utc)
    monkeypatch.setattr(ubicaciones, "bloquear_recurso", bloquear)
    gestor = ubicaciones.GestorUbicacionesChat(
        abrir_conexion=abrir_conexion,
        repositorio_ubicaciones=Repositorio(),
        reloj=lambda: actual,
    )

    gestor.expirar_sesiones()

    assert eventos[0] == "abrir"
    assert eventos[1] == ("lock", "worker:limpieza_ubicaciones_chat")
    assert [evento[0] for evento in eventos[2:6]] == [
        "listar_vencidas", "marcar_vencidas", "listar_purgar", "purgar",
    ]
    assert eventos[-1] == "cerrar"

