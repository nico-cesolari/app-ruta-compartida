# Archivo: backend/compartido/almacenamiento_local.py
"""Adaptador compartido de almacenamiento local para objetos privados."""
from __future__ import annotations

import base64
import hashlib
import hmac
import logging
import mimetypes
import os
import tempfile
import time
from pathlib import Path

from fastapi import HTTPException


def _directorio_local() -> Path:
    """Resuelve y prepara el directorio privado de adjuntos locales."""
    configurado = (os.getenv("PRIVATE_MEDIA_LOCAL_DIR") or os.getenv("CHAT_MEDIA_LOCAL_DIR") or "").strip()
    if configurado:
        raiz = Path(configurado)
    elif Path("/data").is_dir() and os.access("/data", os.W_OK):
        raiz = Path("/data/chat-media")
    else:
        # Los archivos locales viven en backend/data/chat-media, fuera de
        # paquetes importables y del código fuente versionado.
        raiz = Path(__file__).resolve().parents[1] / "data" / "chat-media"
    raiz.mkdir(parents=True, exist_ok=True)
    return raiz.resolve()


def _ruta_local_segura(ruta: str) -> Path:
    """Evita rutas absolutas y escapes del directorio raíz."""
    normalizada = ruta.replace("\\", "/")
    partes = Path(normalizada).parts
    if not normalizada or normalizada.startswith("/") or any(p in ("", ".", "..") for p in partes):
        _error_ruta_invalida()
    raiz = _directorio_local()
    destino = (raiz / normalizada).resolve()
    if raiz != destino and raiz not in destino.parents:
        _error_ruta_invalida()
    return destino


def _error_ruta_invalida() -> None:
    raise HTTPException(status_code=400, detail="La ruta del adjunto no es válida.")


def _secreto_firmado() -> bytes:
    """Usa la clave de enlaces privados K1 y conserva JWT_SECRET para enlaces previos."""
    secreto = (
        (os.getenv("PRIVATE_MEDIA_SIGNING_KEY_K1") or "").strip()
        or (os.getenv("JWT_SECRET") or "").strip()
    )
    if not secreto:
        raise HTTPException(status_code=503, detail="Falta PRIVATE_MEDIA_SIGNING_KEY_K1 para firmar enlaces privados.")
    return secreto.encode("utf-8")


def _firmar_url_local(token: str, expira: int) -> str:
    mensaje = f"{token}:{expira}".encode("utf-8")
    firma = hmac.new(_secreto_firmado(), mensaje, hashlib.sha256).hexdigest()
    return "k1:" + firma if os.getenv("PRIVATE_MEDIA_SIGNING_KEY_K1", "").strip() else firma


def _validar_enlace_local(token: str, expires: int, sig: str) -> None:
    if expires <= int(time.time()):
        raise HTTPException(status_code=403, detail="El enlace del adjunto venció. Volvé a abrir el chat.")
    firma_actual = _firmar_url_local(token, expires)
    valido = hmac.compare_digest(firma_actual, sig)
    if not valido and sig.startswith("k1:") is False:
        # Enlaces con vida útil menor a una hora firmados antes de la rotación.
        secreto_legado = (os.getenv("JWT_SECRET") or "").strip()
        if secreto_legado:
            mensaje = f"{token}:{expires}".encode("utf-8")
            firma_legada = hmac.new(
                secreto_legado.encode("utf-8"), mensaje, hashlib.sha256,
            ).hexdigest()
            valido = hmac.compare_digest(firma_legada, sig)
    if not valido:
        raise HTTPException(status_code=403, detail="El enlace del adjunto no es válido.")


def _decodificar_ruta(token: str) -> str:
    try:
        token_rellenado = token + "=" * (-len(token) % 4)
        return base64.urlsafe_b64decode(token_rellenado.encode("ascii")).decode("utf-8")
    except (ValueError, UnicodeDecodeError):
        raise HTTPException(status_code=400, detail="El enlace del adjunto no es válido.")


def _leer_archivo(ruta: str) -> tuple[bytes, str, str]:
    archivo = _ruta_local_segura(ruta)
    if not archivo.is_file():
        raise HTTPException(status_code=404, detail="El adjunto ya no está disponible.")
    try:
        contenido = archivo.read_bytes()
    except OSError:
        raise HTTPException(status_code=500, detail="No se pudo leer el adjunto.")
    tipo = mimetypes.guess_type(archivo.name)[0] or "application/octet-stream"
    return contenido, tipo, archivo.name


def leer_objeto_local_firmado(token: str, expires: int, sig: str) -> tuple[bytes, str, str]:
    """Valida una URL firmada y lee el archivo dentro del directorio privado."""
    _validar_enlace_local(token, expires, sig)
    return _leer_archivo(_decodificar_ruta(token))


def guardar_objeto_local(ruta: str, contenido: bytes) -> None:
    """Guarda un objeto nuevo sin permitir sobrescrituras."""
    destino = _ruta_local_segura(ruta)
    destino.parent.mkdir(parents=True, exist_ok=True)
    _escribir_objeto_nuevo(destino, contenido)


def _escribir_objeto_nuevo(destino: Path, contenido: bytes) -> None:
    """Publica el archivo de forma atómica y sin reemplazar claves existentes.

    El temporal vive en el mismo directorio para que el hard link sea atómico.
    mkstemp crea el archivo con permisos privados (0600); un fallo durante la
    escritura nunca deja un objeto parcial visible bajo la clave definitiva.
    """
    temporal: Path | None = None
    descriptor: int | None = None
    try:
        descriptor, nombre_temporal = tempfile.mkstemp(
            prefix=f".{destino.name}.", suffix=".tmp", dir=destino.parent,
        )
        temporal = Path(nombre_temporal)
        _escribir_temporal(descriptor, contenido)
        descriptor = None  # _escribir_temporal ya cerró el descriptor.
        try:
            # link falla si la clave existe: mantiene la semántica de no-upsert.
            os.link(temporal, destino)
        except FileExistsError as error:
            raise HTTPException(
                status_code=409, detail="Ya existe un adjunto con esa clave.",
            ) from error
    except HTTPException:
        raise
    except OSError as error:
        raise HTTPException(
            status_code=500,
            detail="No se pudo guardar el adjunto en el almacenamiento local.",
        ) from error
    finally:
        if descriptor is not None:
            try:
                os.close(descriptor)
            except OSError:
                pass
        if temporal is not None:
            try:
                temporal.unlink(missing_ok=True)
            except OSError:
                logging.getLogger(__name__).exception(
                    "No se pudo limpiar el temporal de almacenamiento local %s.",
                    temporal.name,
                )


def _escribir_temporal(descriptor: int, contenido: bytes) -> None:
    """Escribe y sincroniza el temporal antes de hacerlo visible."""
    with os.fdopen(descriptor, "wb") as archivo:
        archivo.write(contenido)
        archivo.flush()
        os.fsync(archivo.fileno())


def crear_url_firmada_local(ruta: str, duracion: int) -> str:
    """Crea un enlace local con firma HMAC y expiración."""
    token = base64.urlsafe_b64encode(ruta.encode("utf-8")).decode("ascii").rstrip("=")
    expira = int(time.time()) + duracion
    firma = _firmar_url_local(token, expira)
    return f"/media/private/{token}?expires={expira}&sig={firma}"


def eliminar_objetos_locales(rutas: list[str]) -> None:
    """Elimina archivos locales como compensación de una transacción fallida."""
    for ruta in rutas:
        _eliminar_objeto_local(ruta)


def _eliminar_objeto_local(ruta: str) -> None:
    """Elimina el archivo y propaga fallos para que el outbox pueda reintentar.

    La ausencia del archivo es idempotente; los errores de permisos, E/S o
    validación no deben informarse como un borrado exitoso.
    """
    destino = _ruta_local_segura(ruta)
    if destino.is_file():
        destino.unlink()
