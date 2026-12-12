# Archivo: backend/test_modelos_modulares.py
"""Contratos de propiedad de modelos HTTP entre módulos de dominio."""

from __future__ import annotations

import ast
from pathlib import Path


RAIZ = Path(__file__).resolve().parent


def _clases_definidas(ruta: str) -> set[str]:
    arbol = ast.parse((RAIZ / ruta).read_text(encoding="utf-8"))
    return {
        nodo.name
        for nodo in ast.walk(arbol)
        if isinstance(nodo, ast.ClassDef)
    }


def test_cuerpos_de_mensajes_y_reportes_son_propiedad_de_mensajeria():
    propietario = _clases_definidas("modulos/mensajeria/modelos.py")
    duplicados = _clases_definidas("modulos/viajes/modelos.py")

    assert {"MensajeBody", "ReporteAdjuntoBody"} <= propietario
    assert not {"MensajeBody", "ReporteAdjuntoBody"} & duplicados


def test_roles_body_es_propiedad_de_identidad():
    propietario = _clases_definidas("modulos/identidad/modelos.py")
    duplicados = _clases_definidas("modulos/viajes/modelos.py")

    assert "RolesBody" in propietario
    assert "RolesBody" not in duplicados
