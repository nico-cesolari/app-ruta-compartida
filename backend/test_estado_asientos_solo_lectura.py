# Archivo: backend/test_estado_asientos_solo_lectura.py
"""Comprueba que leer el estado de asientos no persista reparaciones."""
from __future__ import annotations

from modulos.viajes import estado_asientos as modulo_estado


def test_calcular_estado_de_asientos_no_escribe_en_modo_lectura(monkeypatch):
    escrituras = []
    monkeypatch.setattr(modulo_estado, "obtener_metadatos", lambda *_: None)
    monkeypatch.setattr(modulo_estado, "obtener_reservas_activas", lambda *_: [])
    monkeypatch.setattr(modulo_estado, "guardar_layout", lambda *args: escrituras.append(args))
    monkeypatch.setattr(
        modulo_estado, "guardar_asientos_reserva",
        lambda *args: escrituras.append(args),
    )

    estado = modulo_estado.estado_asientos(
        object(), "viaje-lectura", None, 4, None,
        persistir_reparaciones=False,
    )

    assert estado["layout_asientos"]
    assert estado["asientos_disponibles"] >= 0
    assert escrituras == []
