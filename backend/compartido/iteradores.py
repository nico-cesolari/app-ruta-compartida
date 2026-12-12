# Archivo: backend/compartido/iteradores.py
"""Iteradores para recorrer consultas SQL en páginas estables."""
from __future__ import annotations

from collections.abc import Callable, Iterator
from typing import Generic, TypeVar

T = TypeVar("T")
Cursor = TypeVar("Cursor")


class IteradorPaginado(Iterator[T], Generic[T, Cursor]):
    """Consume resultados por páginas sin cargar el historial completo."""

    def __init__(
        self,
        obtener_pagina: Callable[[Cursor | None, int], list[T]],
        obtener_cursor: Callable[[T], Cursor],
        tamano_pagina: int = 50,
    ) -> None:
        if (
            not isinstance(tamano_pagina, int)
            or isinstance(tamano_pagina, bool)
            or tamano_pagina < 1
        ):
            raise ValueError("El tamaño de página debe ser un entero positivo.")

        self._obtener_pagina = obtener_pagina
        self._obtener_cursor = obtener_cursor
        self._tamano_pagina = tamano_pagina
        self._cursor: Cursor | None = None
        self._pagina: list[T] = []
        self._indice = 0
        self._finalizado = False

    def __iter__(self) -> Iterator[T]:
        return self

    def __next__(self) -> T:
        if self._indice >= len(self._pagina):
            if self._finalizado:
                raise StopIteration

            pagina = list(self._obtener_pagina(self._cursor, self._tamano_pagina))
            if not pagina:
                self._finalizado = True
                raise StopIteration

            cursor_siguiente = self._obtener_cursor(pagina[-1])
            if self._cursor is not None and cursor_siguiente == self._cursor:
                raise RuntimeError(
                    "La consulta paginada no avanzó respecto del cursor anterior."
                )

            self._pagina = pagina
            self._indice = 0
            self._cursor = cursor_siguiente
            if len(pagina) < self._tamano_pagina:
                self._finalizado = True

        elemento = self._pagina[self._indice]
        self._indice += 1
        return elemento
