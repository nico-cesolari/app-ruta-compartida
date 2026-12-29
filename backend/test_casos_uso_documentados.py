# Archivo: backend/test_casos_uso_documentados.py
"""Verifica la trazabilidad unívoca entre casos de uso y métodos de aplicación."""
from __future__ import annotations

import re
from collections import Counter
from pathlib import Path

RAIZ = Path(__file__).parent
PATRON_CATALOGO = re.compile(r"^###\s+(CU-\d{3})\b", re.MULTILINE)
PATRON_ANOTACION = re.compile(r"^(\s*)#\s*(CU-\d{3}):\s+(.+?)\s*$")
PATRON_METODO = re.compile(r"^(\s*)(?:async\s+)?def\s+[A-Za-z_]\w*\s*\(")


def _leer_catalogo() -> list[str]:
    documento = (
        RAIZ.parent / "docs" / "producto" / "especificacion-funcional-y-tecnica.md"
    ).read_text(encoding="utf-8")
    return PATRON_CATALOGO.findall(documento)


def _leer_anotaciones() -> list[dict[str, str | int]]:
    anotaciones = []
    for ruta in (RAIZ / "modulos").rglob("*.py"):
        lineas = ruta.read_text(encoding="utf-8").splitlines()
        relativa = ruta.relative_to(RAIZ.parent)
        for indice, linea in enumerate(lineas):
            if not linea.lstrip().startswith("#") or "CU-" not in linea:
                continue
            coincidencia = PATRON_ANOTACION.match(linea)
            assert coincidencia, (
                f"Anotación CU con formato inválido en "
                f"{relativa}:{indice + 1}: {linea.strip()}"
            )
            assert indice + 1 < len(lineas), (
                f"La anotación quedó al final de {relativa}:{indice + 1}."
            )
            metodo = PATRON_METODO.match(lineas[indice + 1])
            assert metodo, (
                f"El comentario CU debe estar inmediatamente encima de un método: "
                f"{relativa}:{indice + 1}."
            )
            assert coincidencia.group(1) == metodo.group(1), (
                f"La anotación CU debe tener la misma indentación que el método: "
                f"{relativa}:{indice + 1}."
            )
            anotaciones.append({
                "id": coincidencia.group(2),
                "ruta": str(relativa),
                "linea": indice + 1,
                "metodo": lineas[indice + 1].strip(),
            })
    return anotaciones


def test_cada_caso_de_uso_tiene_un_unico_metodo_principal_anotado() -> None:
    catalogo = _leer_catalogo()
    assert catalogo, "No se encontraron casos de uso CU-XXX en la especificación."
    duplicados_catalogo = sorted(
        identificador
        for identificador, cantidad in Counter(catalogo).items()
        if cantidad != 1
    )
    assert not duplicados_catalogo, (
        "Hay identificadores de CU duplicados en la especificación: "
        + ", ".join(duplicados_catalogo)
    )

    anotaciones = _leer_anotaciones()
    ids_codigo = [anotacion["id"] for anotacion in anotaciones]
    cantidades = Counter(ids_codigo)
    duplicados_codigo = sorted(
        identificador
        for identificador, cantidad in cantidades.items()
        if cantidad != 1
    )
    assert not duplicados_codigo, (
        "Cada CU debe anotarse en un solo método; hay duplicados: "
        + ", ".join(duplicados_codigo)
    )

    faltantes = sorted(set(catalogo) - set(ids_codigo))
    desconocidos = sorted(set(ids_codigo) - set(catalogo))
    assert not faltantes, (
        "Casos de uso sin método principal anotado: " + ", ".join(faltantes)
    )
    assert not desconocidos, (
        "El código referencia casos de uso que no existen en el catálogo: "
        + ", ".join(desconocidos)
    )


def test_los_comentarios_cu_estan_inmediatamente_encima_de_un_metodo() -> None:
    anotaciones = _leer_anotaciones()
    assert anotaciones, "No se encontraron anotaciones CU en los módulos."
