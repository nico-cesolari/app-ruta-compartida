# Archivo: backend/test_historial_capas_compatibilidad.py
"""Verifica el contrato público y las fachadas históricas de Historial."""

from modulos.historial import api
from modulos.historial import router as compatibilidad_router
from modulos.historial.casos_uso import limpiar
from modulos.historial.rutas import router


def test_api_publica_de_historial_expone_el_caso_de_uso_canonico() -> None:
    assert api.limpiar_historial is limpiar.limpiar_historial


def test_router_historico_delega_en_la_ruta_canonica() -> None:
    assert compatibilidad_router.crear_router is router.crear_router


def test_ruta_de_limpieza_conserva_path_y_metodo() -> None:
    rutas = router.crear_router(lambda: {"google_id": "usuario-1"})
    contratos = {
        (ruta.path, metodo)
        for ruta in rutas.routes
        for metodo in getattr(ruta, "methods", set())
    }
    assert ("/me/limpiar-historial", "POST") in contratos
