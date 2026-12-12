# Archivo: backend/test_solicitudes_dependencias.py
"""Pruebas de inyección explícita en el flujo de decisiones de reservas."""
from __future__ import annotations

from modulos.viajes.casos_uso import solicitudes


class ConexionFalsa:
    def __init__(self):
        self.comandos = []

    def execute(self, sql):
        self.comandos.append(sql)


class RepositorioFalso:
    def __init__(self):
        self.busquedas = []
        self.actualizaciones = []

    def buscar_para_decision(self, con, solicitud_id):
        self.busquedas.append(solicitud_id)
        return {"id": solicitud_id}

    def actualizar_estado(self, con, solicitud_id, estado, actualizado):
        self.actualizaciones.append((solicitud_id, estado, actualizado))
        return False


def test_decidir_una_usa_repositorio_y_reloj_inyectados(monkeypatch):
    con = ConexionFalsa()
    repo = RepositorioFalso()
    instante = "2026-11-24T15:30:00+00:00"

    # Aísla esta prueba de las reglas de dominio: el foco es comprobar
    # qué dependencias utiliza el coordinador al ejecutar la decisión.
    monkeypatch.setattr(solicitudes, "_validar_decision", lambda *args: None)

    resultado = solicitudes._decidir_una(
        con,
        "reserva-1",
        "aceptar",
        {"google_id": "conductor-1"},
        repositorio_solicitudes=repo,
        reloj=lambda: instante,
        notificar_usuario=lambda *args: None,
        registrar=lambda *args: None,
    )

    assert repo.busquedas == ["reserva-1"]
    assert repo.actualizaciones == [
        ("reserva-1", "aceptada", instante),
    ]
    assert resultado == {
        "solicitud_id": "reserva-1",
        "ok": False,
        "motivo": "La solicitud ya fue resuelta.",
    }
    assert con.comandos == [
        "SAVEPOINT decision_reserva",
        "ROLLBACK TO SAVEPOINT decision_reserva",
        "RELEASE SAVEPOINT decision_reserva",
    ]
