# Archivo: backend/compartido/medios.py
"""Servicios compartidos para imágenes de perfiles, vehículos y documentos.

Los dominios conservan la propiedad de sus permisos y referencias; este módulo
centraliza validación, normalización visual y acceso al Storage privado.
"""
from __future__ import annotations

import base64
import binascii
import io
import hashlib
import re
import uuid
from collections.abc import Callable

from fastapi import HTTPException
from PIL import Image, ImageOps

from compartido.imagenes import inspeccionar_imagen
from compartido.almacenamiento_privado import (
    eliminar_objetos_privados,
    subir_objeto_privado,
    url_firmada_privada,
)

_PATRON_DATA_URI = re.compile(
    r"^data:image/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$"
)
_CATEGORIAS = {
    "perfil": ("perfiles", "avatar"),
    "vehiculo": ("vehiculos", "principal"),
    "licencia": ("licencias", "conducir"),
}
_MAX_BYTES = {"perfil": 1_500_000, "vehiculo": 1_500_000, "licencia": 3_000_000}
_MAX_PIXELES = {"perfil": 20_000_000, "vehiculo": 20_000_000, "licencia": 40_000_000}
_MAX_DIMENSION = 16_384
_MAX_LADO_FOTO = {"perfil": 1024, "vehiculo": 1920}


def guardar_imagen_privada(
    propietario_id: str,
    categoria: str,
    valor: str,
    *,
    subir: Callable[[str, bytes, str], None] | None = None,
) -> str:
    """Valida y guarda una imagen; retorna una clave, nunca sus bytes."""
    if not isinstance(valor, str):
        raise HTTPException(status_code=422, detail="La imagen no es válida.")
    if categoria not in _CATEGORIAS:
        raise HTTPException(status_code=422, detail="La categoría de imagen no es válida.")

    # Limita el texto antes de ejecutar la expresión regular y decodificar Base64.
    # Así evitamos crear otra copia grande en memoria con cargas que ya exceden
    # el máximo binario permitido para su categoría.
    if categoria == "perfil" and valor.startswith("https://"):
        if len(valor) > 2048:
            raise HTTPException(status_code=413, detail="La URL de la imagen supera el tamaño permitido.")
        return valor
    maximo_codificado = 4 * ((_MAX_BYTES[categoria] + 2) // 3)
    prefijo_maximo = len("data:image/jpeg;base64,")
    if len(valor) > prefijo_maximo + maximo_codificado:
        raise HTTPException(status_code=413, detail="La imagen supera el tamaño permitido.")

    coincidencia = _PATRON_DATA_URI.fullmatch(valor)
    if coincidencia is None:
        if valor.startswith("data:image/"):
            raise HTTPException(status_code=422, detail="La imagen debe ser JPEG, PNG o WebP válida.")
        raise HTTPException(status_code=422, detail="Subí una imagen válida para este tipo de archivo.")

    mime = coincidencia.group(1)
    try:
        contenido = base64.b64decode(coincidencia.group(2), validate=True)
    except (ValueError, binascii.Error) as error:
        raise HTTPException(status_code=422, detail="La imagen no es válida.") from error
    if not contenido or len(contenido) > _MAX_BYTES[categoria]:
        raise HTTPException(status_code=413, detail="La imagen supera el tamaño permitido.")

    formato = {"jpeg": "JPEG", "png": "PNG", "webp": "WEBP"}[mime]
    contenido, extension, mime_guardado = _validar_y_normalizar(
        contenido, formato, categoria,
    )

    prefijo, subdirectorio = _CATEGORIAS[categoria]
    propietario = str(propietario_id or "").strip()
    if not propietario:
        raise HTTPException(status_code=422, detail="El propietario de la imagen no es válido.")
    # Evita exponer IDs del proveedor de identidad en rutas, logs o URLs firmadas.
    propietario_opaco = hashlib.sha256(propietario.encode("utf-8")).hexdigest()[:32]
    identificador = uuid.uuid4().hex
    ruta = f"{prefijo}/{propietario_opaco}/{subdirectorio}/{identificador}.{extension}"
    (subir or subir_objeto_privado)(ruta, contenido, mime_guardado)
    return ruta


def _validar_y_normalizar(
    contenido: bytes, formato_esperado: str, categoria: str,
) -> tuple[bytes, str, str]:
    """Verifica el contenido, elimina EXIF de fotos y limita el tamaño final."""
    try:
        inspeccionar_imagen(
            contenido,
            formatos_esperados={formato_esperado},
            max_pixeles=_MAX_PIXELES[categoria],
            max_dimension=_MAX_DIMENSION,
            permitir_animadas=False,
        )

        # Los archivos de identidad se preservan para no perder legibilidad.
        # Las fotos visibles se normalizan, orientan y comprimen en el servidor.
        if categoria == "licencia":
            extension = "jpg" if formato_esperado == "JPEG" else formato_esperado.lower()
            mime = "image/jpeg" if formato_esperado == "JPEG" else f"image/{formato_esperado.lower()}"
            return contenido, extension, mime

        with Image.open(io.BytesIO(contenido)) as fuente:
            orientada = ImageOps.exif_transpose(fuente)
            if "A" in orientada.getbands() or "transparency" in orientada.info:
                rgba = orientada.convert("RGBA")
                fondo = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
                imagen = Image.alpha_composite(fondo, rgba).convert("RGB")
            else:
                imagen = orientada.convert("RGB")
            imagen.thumbnail(
                (_MAX_LADO_FOTO[categoria], _MAX_LADO_FOTO[categoria]),
                Image.Resampling.LANCZOS,
            )
            salida = io.BytesIO()
            imagen.save(
                salida, format="JPEG", quality=82,
                optimize=True, progressive=True,
            )
            resultado = salida.getvalue()
            if len(resultado) > _MAX_BYTES[categoria]:
                raise ValueError("La imagen procesada supera el tamaño permitido.")
            return resultado, "jpg", "image/jpeg"
    except (Image.DecompressionBombError, Image.DecompressionBombWarning, OSError, ValueError) as error:
        raise HTTPException(
            status_code=422,
            detail="La imagen no es válida o supera las dimensiones permitidas.",
        ) from error


def presentar_imagen_privada(
    valor: str | None,
    *,
    firmar: Callable[[str], str] | None = None,
) -> str | None:
    """Firma claves privadas conocidas; mantiene intactas URLs externas."""
    if not valor or not valor.startswith(_prefijos_privados()):
        return valor
    return (firmar or url_firmada_privada)(valor)


def es_clave_imagen_privada(valor: object) -> bool:
    """Identifica claves internas de medios sin aceptar URLs o Base64."""
    return isinstance(valor, str) and valor.startswith(_prefijos_privados())


def eliminar_imagen_privada(
    valor: str | None,
    *,
    eliminar: Callable[[list[str]], object] | None = None,
) -> bool:
    """Elimina una clave privada y devuelve False cuando Storage debe reintentarse."""
    if not es_clave_imagen_privada(valor):
        return True
    resultado = (eliminar or eliminar_objetos_privados)([valor])
    # Los adaptadores productivos devuelven bool; None sigue siendo compatible
    # con mocks y adaptadores heredados que no expresaban el resultado.
    return resultado is not False


def _prefijos_privados() -> tuple[str, ...]:
    """Incluye identidad/ como compatibilidad de objetos ya almacenados."""
    return ("perfiles/", "vehiculos/", "licencias/", "identidad/")
