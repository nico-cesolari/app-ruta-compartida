"""Guarda del monolito modular: la persistencia de un módulo es privada."""
import ast
from pathlib import Path

RAIZ = Path(__file__).parent / "modulos"

# Deuda existente. Esta lista solo puede achicarse.
PERMITIDAS: set[tuple[str, str]] = {
    ("viajes/casos_uso/publicacion.py", "modulos.identidad.persistencia.vehiculos"),
    ("viajes/casos_uso/roles.py", "modulos.identidad.persistencia.roles"),
    (
        "viajes/repositorio_solicitudes_creacion.py",
        "modulos.mensajeria.persistencia.conversaciones",
    ),
}


def _dependencias_privadas() -> set[tuple[str, str]]:
    halladas = set()
    for archivo in RAIZ.rglob("*.py"):
        propio = archivo.relative_to(RAIZ).parts[0]
        for nodo in ast.walk(ast.parse(archivo.read_text(encoding="utf-8"))):
            if isinstance(nodo, ast.ImportFrom) and nodo.level == 0 and nodo.module:
                nombres = [f"{nodo.module}.{alias.name}" for alias in nodo.names]
            elif isinstance(nodo, ast.Import):
                nombres = [alias.name for alias in nodo.names]
            else:
                continue
            for nombre in nombres:
                partes = nombre.split(".")
                if (
                    len(partes) > 2
                    and partes[0] == "modulos"
                    and partes[1] != propio
                    and (partes[2] == "persistencia" or partes[2].startswith("repositorio"))
                ):
                    origen = archivo.relative_to(RAIZ).as_posix()
                    halladas.add((origen, ".".join(partes[:4])))
    return halladas


def test_ningun_modulo_importa_persistencia_ajena():
    assert _dependencias_privadas() - PERMITIDAS == set()
