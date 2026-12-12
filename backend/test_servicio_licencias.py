# Archivo: backend/test_servicio_licencias.py
"""Pruebas de las reglas de evaluación de licencias de conducir."""
from datetime import date

import pytest

from modulos.identidad.servicio_licencias import evaluar_analisis_licencia

HOY = date(2026, 11, 7)
ANALISIS_VALIDO = {
    "es_licencia_conducir": True,
    "legible": True,
    "fecha_vencimiento": "2027-01-01",
    "nombre_completo": "José María Pérez",
    "confianza": 0.95,
}


def test_licencia_legible_vigente_y_con_nombre_completo_requiere_revision_manual() -> None:
    """La IA extrae datos, pero no certifica autenticidad ni habilita al conductor."""
    resultado = evaluar_analisis_licencia(ANALISIS_VALIDO, HOY)
    assert resultado["estado"] == "pendiente"
    assert resultado["nombre_completo"] == "José María Pérez"
    assert "revisión humana" in resultado["motivo"].lower()


def test_licencia_vencida_no_se_valida() -> None:
    """Marca como vencida una fecha anterior al día de evaluación."""
    analisis = {**ANALISIS_VALIDO, "fecha_vencimiento": "2026-11-06"}
    assert evaluar_analisis_licencia(analisis, HOY)["estado"] == "vencida"


@pytest.mark.parametrize("confianza", [float("nan"), float("inf"), 1.01, -0.1, True, "inválida"])
def test_confianza_fuera_del_rango_no_habilita_conductor(confianza) -> None:
    """Rechaza puntuaciones inválidas que no representan confianza verificable."""
    analisis = {**ANALISIS_VALIDO, "confianza": confianza}
    assert evaluar_analisis_licencia(analisis, HOY)["estado"] == "rechazada"


def test_fecha_malformada_rechaza_la_licencia() -> None:
    """No permite aprobar una licencia sin fecha ISO interpretable."""
    analisis = {**ANALISIS_VALIDO, "fecha_vencimiento": "31/12/2027"}
    assert evaluar_analisis_licencia(analisis, HOY)["estado"] == "rechazada"


def test_nombre_incompleto_rechaza_la_licencia() -> None:
    """Exige al menos dos componentes reconocibles del nombre legal."""
    analisis = {**ANALISIS_VALIDO, "nombre_completo": "José"}
    resultado = evaluar_analisis_licencia(analisis, HOY)
    assert resultado["estado"] == "rechazada"
    assert resultado["nombre_completo"] is None
