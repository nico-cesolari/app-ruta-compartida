# Archivo: backend/test_iteradores.py
"""Regresiones del iterador paginado compartido."""
from __future__ import annotations

import pytest

from compartido.iteradores import IteradorPaginado


def test_iterador_paginado_recupera_todas_las_paginas_en_orden() -> None:
    registros = [{"id": indice} for indice in range(1, 6)]
    consultas: list[tuple[int | None, int]] = []

    def obtener_pagina(cursor: int | None, limite: int) -> list[dict[str, int]]:
        consultas.append((cursor, limite))
        siguientes = [
            fila for fila in registros
            if cursor is None or fila["id"] > cursor
        ]
        return siguientes[:limite]

    iterador = IteradorPaginado(
        obtener_pagina,
        lambda fila: fila["id"],
        tamano_pagina=2,
    )

    assert [fila["id"] for fila in iterador] == [1, 2, 3, 4, 5]
    assert consultas == [(None, 2), (2, 2), (4, 2)]


def test_iterador_paginado_no_consulta_una_pagina_vacia_extra() -> None:
    consultas = 0

    def obtener_pagina(cursor: str | None, _limite: int) -> list[str]:
        nonlocal consultas
        consultas += 1
        return ["único"] if cursor is None else []

    iterador = IteradorPaginado(
        obtener_pagina,
        lambda fila: fila,
        tamano_pagina=50,
    )

    assert list(iterador) == ["único"]
    assert consultas == 1


@pytest.mark.parametrize("tamano", [0, -1, True, 1.5])
def test_iterador_paginado_rechaza_tamanos_invalidos(tamano: object) -> None:
    with pytest.raises(ValueError, match="entero positivo"):
        IteradorPaginado(
            lambda _cursor, _limite: [],
            lambda fila: fila,
            tamano,  # type: ignore[arg-type]
        )


def test_iterador_paginado_detecta_un_cursor_que_no_avanza() -> None:
    paginas = iter([[{"id": 1}], [{"id": 1}]])

    iterador = IteradorPaginado(
        lambda _cursor, _limite: next(paginas),
        lambda fila: fila["id"],
        tamano_pagina=1,
    )

    assert next(iterador) == {"id": 1}
    with pytest.raises(RuntimeError, match="no avanzó"):
        next(iterador)
