# Archivo: backend/modulos/mensajeria/validacion_archivos.py
"""Validación del contenido de adjuntos antes de almacenarlos."""
from __future__ import annotations

import asyncio
import io
import zipfile
import warnings
from pathlib import Path
from typing import Any

from fastapi import HTTPException, UploadFile
from compartido.imagenes import (
    ErrorImagen, inspeccionar_imagen, validar_imagen_abierta,
)
from PIL import Image, ImageOps, UnidentifiedImageError

MAX_ARCHIVO_BYTES = 15 * 1024 * 1024
MAX_ARCHIVOS_LOTE = 10
# Evita bombas de descompresión de imágenes y picos de memoria al decodificarlas.
MAX_PIXELES_IMAGEN = 50_000_000
MAX_DIMENSION_IMAGEN = 16_384
MAX_ENTRADAS_OFFICE = 2_000
MAX_BYTES_DESCOMPRIMIDOS_OFFICE = 100 * 1024 * 1024

EXTENSIONES_PERMITIDAS: dict[str, str] = {
    ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
    ".pdf": "application/pdf",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xls": "application/vnd.ms-excel",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".ppt": "application/vnd.ms-powerpoint",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".zip": "application/zip",
    ".txt": "text/plain", ".csv": "text/csv",
    ".m4a": "audio/mp4", ".mp3": "audio/mpeg", ".wav": "audio/wav",
    ".ogg": "audio/ogg", ".aac": "audio/aac",
}
TIPOS_IMAGEN = {".jpg", ".jpeg", ".png", ".webp"}
_FORMATOS_IMAGEN = {
    ".jpg": {"JPEG"},
    ".jpeg": {"JPEG"},
    ".png": {"PNG"},
    ".webp": {"WEBP"},
}
TIPOS_AUDIO = {".m4a", ".mp3", ".wav", ".ogg", ".aac"}
TIPOS_OFFICE = {".docx", ".xlsx", ".pptx"}
MARCADORES_OFFICE = {
    ".docx": "word/document.xml",
    ".xlsx": "xl/workbook.xml",
    ".pptx": "ppt/presentation.xml",
}
EXTENSIONES_PROHIBIDAS = {
    ".exe", ".apk", ".aab", ".bat", ".cmd", ".com", ".msi", ".sh", ".bash", ".zsh",
    ".js", ".jsx", ".ts", ".tsx", ".py", ".pyc", ".jar", ".class", ".dll", ".so", ".dylib",
    ".app", ".dmg", ".pkg", ".ps1", ".vbs", ".scr", ".hta", ".wasm",
}


_ALIAS_MIME = {
    ".jpg": {"image/pjpeg"},
    ".jpeg": {"image/pjpeg"},
    ".csv": {"application/csv", "text/comma-separated-values", "application/vnd.ms-excel"},
    ".txt": {"text/plain"},
    ".m4a": {"audio/x-m4a", "audio/mp4"},
    ".mp3": {"audio/mp3", "audio/mpeg"},
    ".wav": {"audio/x-wav", "audio/wav"},
    ".ogg": {"application/ogg", "audio/ogg"},
    ".aac": {"audio/x-aac", "audio/aac"},
    ".zip": {"application/x-zip-compressed"},
}
_FIRMAS_AUDIO = {
    ".m4a": lambda datos: len(datos) >= 12 and datos[4:8] == b"ftyp",
    ".mp3": lambda datos: datos.startswith(b"ID3") or (
        len(datos) >= 2 and datos[0] == 0xFF and (datos[1] & 0xE0) == 0xE0
    ),
    ".wav": lambda datos: datos.startswith(b"RIFF") and datos[8:12] == b"WAVE",
    ".ogg": lambda datos: datos.startswith(b"OggS"),
    ".aac": lambda datos: len(datos) >= 2 and datos[0] == 0xFF and (datos[1] & 0xF6) == 0xF0,
}


async def leer_y_validar_archivo(archivo: UploadFile) -> tuple[bytes, dict[str, Any]]:
    """Lee el adjunto acotando tamaño y validando MIME y firma de contenido."""
    nombre, extension = _nombre_y_extension(archivo)
    mime = _validar_extension(extension)
    _validar_mime_declarado(archivo, extension, mime)
    contenido, total = await _leer_contenido(archivo)
    # Pillow, ZIP y comprobaciones de firmas pueden consumir CPU: no bloquear
    # el event loop durante la inspección del contenido.
    await asyncio.to_thread(_validar_firma, contenido, extension)
    return contenido, _crear_informacion_archivo(nombre, extension, mime, total)


def _nombre_y_extension(archivo: UploadFile) -> tuple[str, str]:
    nombre = Path((archivo.filename or "archivo").replace("\\", "/")).name
    return nombre, Path(nombre).suffix.lower()


def _validar_extension(extension: str) -> str:
    if extension in EXTENSIONES_PROHIBIDAS or extension not in EXTENSIONES_PERMITIDAS:
        raise HTTPException(
            status_code=415,
            detail=f"El tipo de archivo {extension or 'desconocido'} no está permitido.",
        )
    return EXTENSIONES_PERMITIDAS[extension]


def _validar_mime_declarado(archivo: UploadFile, extension: str, mime: str) -> None:
    declarado = (archivo.content_type or "").split(";", 1)[0].strip().lower()
    aceptados = {mime, "application/octet-stream", "binary/octet-stream"}
    if declarado and declarado not in aceptados | _ALIAS_MIME.get(extension, set()):
        raise HTTPException(
            status_code=415,
            detail="El tipo MIME no coincide con la extensión del archivo.",
        )


async def _leer_contenido(archivo: UploadFile) -> tuple[bytes, int]:
    pedazos: list[bytes] = []
    total = 0
    while True:
        bloque = await archivo.read(1024 * 1024)
        if not bloque:
            break
        total += len(bloque)
        _exigir_tamano_permitido(total)
        pedazos.append(bloque)
    contenido = b"".join(pedazos)
    if not contenido:
        raise HTTPException(status_code=422, detail="El archivo está vacío.")
    return contenido, total


def _exigir_tamano_permitido(total: int) -> None:
    if total > MAX_ARCHIVO_BYTES:
        raise HTTPException(status_code=413, detail="El archivo supera los 15 MB.")


def _validar_firma(contenido: bytes, extension: str) -> None:
    if extension in TIPOS_IMAGEN:
        _validar_imagen(contenido, extension)
    elif extension in TIPOS_AUDIO:
        _validar_audio(contenido, extension)
    else:
        _validar_documento(contenido, extension)


def _validar_imagen(contenido: bytes, extension: str | None = None) -> None:
    """Aplica la inspección compartida con los límites específicos del chat."""
    try:
        inspeccionar_imagen(
            contenido,
            formatos_esperados=_FORMATOS_IMAGEN.get(extension or ""),
            max_pixeles=MAX_PIXELES_IMAGEN,
            max_dimension=MAX_DIMENSION_IMAGEN,
        )
    except ErrorImagen as error:
        detalle = (
            "El formato real de la imagen no coincide con la extensión del archivo."
            if "formato declarado" in str(error)
            else "La imagen no es válida o supera la resolución permitida."
        )
        raise HTTPException(status_code=415, detail=detalle) from error


def _exigir_imagen_admisible(imagen: Image.Image, extension: str | None = None) -> None:
    """Adapta la inspección común a los errores HTTP del chat."""
    try:
        validar_imagen_abierta(
            imagen,
            formatos_esperados=_FORMATOS_IMAGEN.get(extension or ""),
            max_pixeles=MAX_PIXELES_IMAGEN,
            max_dimension=MAX_DIMENSION_IMAGEN,
        )
    except ErrorImagen as error:
        raise HTTPException(
            status_code=415,
            detail="La imagen no es válida o supera la resolución permitida.",
        ) from error


def _validar_audio(contenido: bytes, extension: str) -> None:
    validar = _FIRMAS_AUDIO[extension]
    if not validar(contenido):
        raise HTTPException(status_code=415, detail="El contenido no coincide con un audio válido.")


def _validar_documento(contenido: bytes, extension: str) -> None:
    _validar_zip(contenido, extension)
    _validar_pdf(contenido, extension)
    _validar_office(contenido, extension)
    _validar_office_antiguo(contenido, extension)
    _validar_texto(contenido, extension)


def _validar_zip(contenido: bytes, extension: str) -> None:
    """Verifica la estructura y limita la expansión declarada sin extraer el archivo."""
    if extension != ".zip":
        return
    try:
        with zipfile.ZipFile(io.BytesIO(contenido)) as paquete:
            entradas = paquete.infolist()
    except (zipfile.BadZipFile, OSError, ValueError, EOFError) as error:
        raise HTTPException(
            status_code=415,
            detail="El archivo ZIP está dañado o no es válido.",
        ) from error

    if not entradas:
        raise HTTPException(status_code=415, detail="El archivo ZIP está vacío.")

    if len(entradas) > MAX_ENTRADAS_OFFICE:
        raise HTTPException(
            status_code=415,
            detail="El archivo ZIP contiene demasiados elementos.",
        )

    bytes_descomprimidos = 0
    for entrada in entradas:
        tamano = int(entrada.file_size)
        comprimido = int(entrada.compress_size)
        if tamano < 0 or comprimido < 0 or (tamano > 0 and comprimido == 0):
            raise HTTPException(
                status_code=415,
                detail="El archivo ZIP contiene elementos inválidos.",
            )
        bytes_descomprimidos += tamano
        if bytes_descomprimidos > MAX_BYTES_DESCOMPRIMIDOS_OFFICE:
            raise HTTPException(
                status_code=415,
                detail="El contenido descomprimido del ZIP supera los 100 MB permitidos.",
            )


def _validar_pdf(contenido: bytes, extension: str) -> None:
    if extension == ".pdf" and not contenido.startswith(b"%PDF-"):
        raise HTTPException(status_code=415, detail="El contenido no coincide con un PDF válido.")


def _validar_office(contenido: bytes, extension: str) -> None:
    if extension not in TIPOS_OFFICE:
        return
    try:
        with zipfile.ZipFile(io.BytesIO(contenido)) as paquete:
            entradas = paquete.infolist()
            _validar_limites_office(entradas)
            if MARCADORES_OFFICE[extension] not in {
                entrada.filename for entrada in entradas
            }:
                _error_office_invalido()
    except zipfile.BadZipFile:
        raise HTTPException(status_code=415, detail="El documento Office está dañado o no es válido.")


def _validar_limites_office(entradas: list[zipfile.ZipInfo]) -> None:
    """Limita el trabajo y la expansión potencial de documentos OOXML comprimidos."""
    if len(entradas) > MAX_ENTRADAS_OFFICE:
        raise HTTPException(
            status_code=415,
            detail="El documento Office contiene demasiados componentes.",
        )

    bytes_descomprimidos = 0
    for entrada in entradas:
        tamano = int(entrada.file_size)
        comprimido = int(entrada.compress_size)
        if tamano < 0 or comprimido < 0 or (tamano > 0 and comprimido == 0):
            raise HTTPException(
                status_code=415,
                detail="El documento Office contiene componentes inválidos.",
            )
        bytes_descomprimidos += tamano
        if bytes_descomprimidos > MAX_BYTES_DESCOMPRIMIDOS_OFFICE:
            raise HTTPException(
                status_code=415,
                detail="El documento Office supera el tamaño descomprimido permitido.",
            )
        # Los documentos OOXML legítimos no requieren cifrado ZIP externo.
        if entrada.flag_bits & 0x1:
            raise HTTPException(
                status_code=415,
                detail="No se admiten documentos Office cifrados.",
            )


def _error_office_invalido() -> None:
    raise HTTPException(status_code=415, detail="El contenido no coincide con un documento Office válido.")



def _validar_office_antiguo(contenido: bytes, extension: str) -> None:
    if extension in {".doc", ".xls", ".ppt"} and not contenido.startswith(bytes.fromhex("D0CF11E0A1B11AE1")):
        _error_office_invalido()


def _validar_texto(contenido: bytes, extension: str) -> None:
    if extension in {".txt", ".csv"} and b"\x00" in contenido:
        raise HTTPException(status_code=415, detail="El archivo de texto contiene datos binarios no válidos.")


def _crear_informacion_archivo(
    nombre: str, extension: str, mime: str, total: int
) -> dict[str, Any]:
    tipo = "image" if extension in TIPOS_IMAGEN else "audio" if extension in TIPOS_AUDIO else "file"
    return {
        "nombre": nombre,
        "extension": extension,
        "mime": mime,
        "bytes": total,
        "tipo": tipo,
    }


def procesar_imagen(contenido: bytes) -> tuple[bytes, bytes, int, int]:
    """Corrige EXIF, comprime a JPEG y prepara una miniatura."""
    try:
        imagen = _abrir_imagen_orientada(contenido)
        principal, ancho, alto = _comprimir_imagen(imagen)
        miniatura = _crear_miniatura(imagen)
    except (Image.DecompressionBombError, UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(status_code=415, detail="No se pudo procesar la imagen seleccionada.")
    return principal, miniatura, ancho, alto


def _abrir_imagen_orientada(contenido: bytes) -> Image.Image:
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(contenido)) as fuente:
                _exigir_imagen_admisible(fuente)
                return ImageOps.exif_transpose(fuente).convert("RGB")
    except (
        Image.DecompressionBombError, Image.DecompressionBombWarning,
        UnidentifiedImageError, OSError, ValueError,
    ):
        raise HTTPException(
            status_code=415,
            detail="No se pudo procesar la imagen o supera la resolución permitida.",
        )


def _comprimir_imagen(imagen: Image.Image) -> tuple[bytes, int, int]:
    imagen.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
    ancho, alto = imagen.size
    salida = io.BytesIO()
    imagen.save(salida, format="JPEG", quality=70, optimize=True, progressive=True)
    return salida.getvalue(), ancho, alto


def _crear_miniatura(imagen: Image.Image) -> bytes:
    miniatura = imagen.copy()
    miniatura.thumbnail((400, 400), Image.Resampling.LANCZOS)
    salida = io.BytesIO()
    miniatura.save(salida, format="JPEG", quality=68, optimize=True)
    return salida.getvalue()
