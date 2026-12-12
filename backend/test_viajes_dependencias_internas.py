# Archivo: backend/test_viajes_dependencias_internas.py
"""Guardas de dependencias internas del dominio Viajes."""

from __future__ import annotations

import ast
from pathlib import Path


RAIZ_MODULO = Path(__file__).parent / "modulos" / "viajes"


def _modulos_importados(archivo: Path) -> list[tuple[str, int]]:
    """Extrae módulos importados con su línea para auditar límites internos."""
    arbol = ast.parse(archivo.read_text(encoding="utf-8"), filename=str(archivo))
    encontrados = []
    for nodo in ast.walk(arbol):
        if isinstance(nodo, ast.ImportFrom) and nodo.module:
            encontrados.append((nodo.module, nodo.lineno))
        elif isinstance(nodo, ast.Import):
            encontrados.extend((alias.name, nodo.lineno) for alias in nodo.names)
    return encontrados


def _es_dependencia_legacy(nombre: str) -> bool:
    """Detecta imports de fachadas de servicios, repositorios y routers antiguos."""
    if nombre in {"modulos.viajes.api", "modulos.viajes.servicios", "modulos.viajes.politicas_roles"}:
        return True
    prefijos = (
        "modulos.viajes.servicio_",
        "modulos.viajes.repositorio_",
        "modulos.viajes.router_",
    )
    return nombre.startswith(prefijos)


def test_casos_de_uso_no_importan_su_api_ni_fachadas_legacy() -> None:
    """Los casos de uso dependen de políticas y colaboradores concretos."""
    carpeta = RAIZ_MODULO / "casos_uso"
    incumplimientos = []
    for archivo in sorted(carpeta.rglob("*.py")):
        for nombre, linea in _modulos_importados(archivo):
            if _es_dependencia_legacy(nombre):
                incumplimientos.append(f"{archivo}:{linea} -> {nombre}")

    assert not incumplimientos, (
        "Los casos de uso no deben importar su API ni fachadas legacy: "
        + ", ".join(incumplimientos)
    )


def test_rutas_no_importan_servicios_repositorios_ni_routers_legacy() -> None:
    """Los adaptadores HTTP/WebSocket delegan en casos de uso canónicos."""
    carpeta = RAIZ_MODULO / "rutas"
    prefijos_prohibidos = (
        "modulos.viajes.servicio_",
        "modulos.viajes.repositorio_",
        "modulos.viajes.router_",
    )
    incumplimientos = []
    for archivo in sorted(carpeta.rglob("*.py")):
        for nombre, linea in _modulos_importados(archivo):
            if nombre.startswith(prefijos_prohibidos):
                incumplimientos.append(f"{archivo}:{linea} -> {nombre}")

    assert not incumplimientos, (
        "Las rutas deben delegar en casos de uso y composición canónica: "
        + ", ".join(incumplimientos)
    )


def test_casos_de_uso_no_importan_frameworks_http() -> None:
    """Las reglas y gestores de Viajes no dependen del transporte."""
    carpeta = RAIZ_MODULO / "casos_uso"
    incumplimientos = []
    for archivo in sorted(carpeta.rglob("*.py")):
        for nombre, linea in _modulos_importados(archivo):
            if nombre.split(".")[0] in {"fastapi", "starlette"}:
                incumplimientos.append(f"{archivo}:{linea} -> {nombre}")
    assert not incumplimientos, (
        "Los casos de uso deben ser independientes de HTTP: "
        + ", ".join(incumplimientos)
    )
