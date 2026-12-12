# Archivo: backend/compartido/imagenes.py
"""Inspección compartida y segura de imágenes rasterizadas."""
from __future__ import annotations

import io
import warnings
from collections.abc import Collection
from typing import Any

from PIL import Image, UnidentifiedImageError


class ErrorImagen(ValueError):
    """El contenido no es una imagen válida o excede sus límites."""


def validar_imagen_abierta(
    imagen: Image.Image,
    *,
    formatos_esperados: Collection[str] | None = None,
    max_pixeles: int = 50_000_000,
    max_dimension: int = 16_384,
    permitir_animadas: bool = True,
) -> dict[str, Any]:
    """Valida una imagen ya abierta sin decodificar todos sus píxeles."""
    try:
        ancho, alto = imagen.size
        formato = str(imagen.format or "").upper()
        fotogramas = int(getattr(imagen, "n_frames", 1))
    except (AttributeError, OSError, TypeError, ValueError) as error:
        raise ErrorImagen("La estructura de la imagen no es válida.") from error

    if (
        ancho <= 0 or alto <= 0
        or ancho > max_dimension or alto > max_dimension
        or ancho * alto > max_pixeles
    ):
        raise ErrorImagen("La resolución de la imagen supera el límite permitido.")
    if formatos_esperados and formato not in formatos_esperados:
        raise ErrorImagen("El contenido no coincide con el formato declarado.")
    if not permitir_animadas and fotogramas != 1:
        raise ErrorImagen("No se admiten imágenes animadas.")

    return {
        "formato": formato,
        "ancho": ancho,
        "alto": alto,
        "fotogramas": fotogramas,
    }


def inspeccionar_imagen(
    contenido: bytes,
    *,
    formatos_esperados: Collection[str] | None = None,
    max_pixeles: int = 50_000_000,
    max_dimension: int = 16_384,
    permitir_animadas: bool = True,
) -> dict[str, Any]:
    """Verifica firma, estructura, resolución y formato declarado."""
    if not isinstance(contenido, bytes) or not contenido:
        raise ErrorImagen("La imagen está vacía.")

    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(contenido)) as imagen:
                datos = validar_imagen_abierta(
                    imagen,
                    formatos_esperados=formatos_esperados,
                    max_pixeles=max_pixeles,
                    max_dimension=max_dimension,
                    permitir_animadas=permitir_animadas,
                )
                imagen.verify()
        return datos
    except ErrorImagen:
        raise
    except (
        UnidentifiedImageError,
        Image.DecompressionBombError,
        Image.DecompressionBombWarning,
        OSError,
        ValueError,
    ) as error:
        raise ErrorImagen("La imagen está dañada o no es válida.") from error
