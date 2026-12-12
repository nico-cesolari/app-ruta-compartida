# Archivo: backend/compartido/almacenamiento_supabase.py
"""Adaptador compartido HTTP de Supabase Storage privado."""
from __future__ import annotations

import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request

from fastapi import HTTPException

MAX_ARCHIVO_BYTES = 15 * 1024 * 1024

BUCKET_POR_DEFECTO = "chat-media"
_BUCKETS_LISTOS: set[str] = set()


def _configuracion_storage(bucket_solicitado: str | None = None) -> tuple[str, str, str]:
    """Obtiene credenciales y el bucket privado solicitado."""
    base = (os.getenv("SUPABASE_URL") or "").strip().rstrip("/")
    clave = (os.getenv("SUPABASE_SERVICE_ROLE_KEY") or "").strip()
    bucket = (
        str(bucket_solicitado or os.getenv("SUPABASE_CHAT_MEDIA_BUCKET") or BUCKET_POR_DEFECTO)
        .strip()
    )
    if not base or not clave:
        raise HTTPException(
            status_code=503,
            detail="El almacenamiento privado no está configurado. Definí SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY, o usá el almacenamiento local de desarrollo.",
        )
    if not re.fullmatch(r"[a-z0-9][a-z0-9._-]{2,62}", bucket):
        raise HTTPException(
            status_code=503,
            detail="El nombre del bucket privado no tiene un formato válido.",
        )
    return base, clave, bucket


def _cabeceras_storage(clave: str) -> dict[str, str]:
    return {
        "Authorization": f"Bearer {clave}",
        "apikey": clave,
        "Content-Type": "application/json",
    }


def _url_bucket(base: str, bucket: str) -> str:
    return f"{base}/storage/v1/bucket/{urllib.parse.quote(bucket, safe='')}"


def _obtener_bucket(base: str, clave: str, bucket: str) -> dict | None:
    consulta = urllib.request.Request(
        _url_bucket(base, bucket), headers=_cabeceras_storage(clave), method="GET"
    )
    try:
        with urllib.request.urlopen(consulta, timeout=10) as respuesta:
            return json.loads(respuesta.read().decode("utf-8") or "{}")
    except urllib.error.HTTPError as error:
        if error.code == 404:
            return None
        raise HTTPException(status_code=503, detail="No se pudo comprobar el bucket privado de adjuntos.")
    except (urllib.error.URLError, TimeoutError, ValueError):
        raise HTTPException(status_code=503, detail="No se pudo comprobar el bucket privado de adjuntos.")


def _validar_bucket_privado(existente: dict, bucket: str) -> None:
    if existente.get("public") is True:
        raise HTTPException(
            status_code=503,
            detail=f"El bucket '{bucket}' debe ser privado. No se modificó automáticamente por seguridad.",
        )


def _asegurar_bucket_privado(base: str, clave: str, bucket: str) -> None:
    """Garantiza que el bucket exista y no sea público."""
    cache_key = f"{base}:{bucket}"
    if cache_key in _BUCKETS_LISTOS:
        return
    existente = _obtener_bucket(base, clave, bucket)
    if existente is None:
        _crear_bucket_privado(base, clave, bucket)
    else:
        _validar_bucket_privado(existente, bucket)
    _BUCKETS_LISTOS.add(cache_key)


def _crear_bucket_privado(base: str, clave: str, bucket: str) -> None:
    crear = urllib.request.Request(
        f"{base}/storage/v1/bucket",
        data=json.dumps({
            "id": bucket, "name": bucket, "public": False,
            "fileSizeLimit": MAX_ARCHIVO_BYTES,
        }).encode("utf-8"),
        method="POST",
        headers=_cabeceras_storage(clave),
    )
    _enviar_creacion_bucket(crear, base, clave, bucket)


def _enviar_creacion_bucket(
    solicitud: urllib.request.Request, base: str, clave: str, bucket: str
) -> None:
    try:
        with urllib.request.urlopen(solicitud, timeout=12) as respuesta:
            if respuesta.status not in (200, 201):
                _error_creacion_bucket()
    except urllib.error.HTTPError as error:
        _resolver_conflicto_creacion_bucket(error, base, clave, bucket)
    except (urllib.error.URLError, TimeoutError):
        _error_creacion_bucket()


def _resolver_conflicto_creacion_bucket(
    error: urllib.error.HTTPError, base: str, clave: str, bucket: str
) -> None:
    if error.code not in (400, 409):
        _error_creacion_bucket()
    existente = _obtener_bucket(base, clave, bucket)
    if existente is None:
        raise HTTPException(status_code=503, detail="No se pudo verificar el bucket privado de adjuntos.")
    _validar_bucket_privado(existente, bucket)


def _error_creacion_bucket() -> None:
    raise HTTPException(status_code=503, detail="No se pudo crear el bucket privado de adjuntos.")


def subir_objeto_supabase(
    ruta: str, contenido: bytes, mime: str, bucket_solicitado: str | None = None,
) -> None:
    """Sube un objeto nuevo al bucket privado correspondiente."""
    base, clave, bucket = _configuracion_storage(bucket_solicitado)
    _asegurar_bucket_privado(base, clave, bucket)
    solicitud = _crear_solicitud_subida(base, clave, bucket, ruta, contenido, mime)
    _enviar_objeto(solicitud)


def _crear_solicitud_subida(
    base: str, clave: str, bucket: str, ruta: str, contenido: bytes, mime: str
) -> urllib.request.Request:
    objeto = urllib.parse.quote(ruta, safe="/")
    url = f"{base}/storage/v1/object/{urllib.parse.quote(bucket, safe='')}/{objeto}"
    return urllib.request.Request(
        url, data=contenido, method="POST",
        headers={
            "Authorization": f"Bearer {clave}", "apikey": clave,
            "Content-Type": mime, "x-upsert": "false", "Cache-Control": "3600",
        },
    )


def _enviar_objeto(solicitud: urllib.request.Request) -> None:
    try:
        with urllib.request.urlopen(solicitud, timeout=30) as respuesta:
            if respuesta.status not in (200, 201):
                raise HTTPException(status_code=502, detail="El almacenamiento no pudo guardar el adjunto.")
    except urllib.error.HTTPError as error:
        _traducir_error_subida(error)
    except (urllib.error.URLError, TimeoutError):
        raise HTTPException(status_code=502, detail="No se pudo conectar con el almacenamiento privado.")


def _traducir_error_subida(error: urllib.error.HTTPError) -> None:
    if error.code in (400, 404):
        raise HTTPException(status_code=503, detail="El bucket privado de chat no está disponible.")
    raise HTTPException(status_code=502, detail="No se pudo guardar el adjunto en el almacenamiento privado.")


def url_firmada_supabase(
    ruta: str, duracion: int, bucket_solicitado: str | None = None,
) -> str:
    """Solicita un enlace temporal del bucket privado correspondiente."""
    base, clave, bucket = _configuracion_storage(bucket_solicitado)
    _asegurar_bucket_privado(base, clave, bucket)
    solicitud = _crear_solicitud_url_firmada(base, clave, bucket, ruta, duracion)
    respuesta = _enviar_solicitud_url_firmada(solicitud)
    return _normalizar_url_firmada(base, respuesta)


def url_firmadas_supabase(
    rutas: list[str], duracion: int, bucket_solicitado: str | None = None,
) -> dict[str, str]:
    """Genera URLs firmadas para múltiples rutas del mismo bucket en una petición."""
    rutas_unicas = list(dict.fromkeys(rutas or []))
    if not rutas_unicas:
        return {}
    if len(rutas_unicas) > 100:
        raise HTTPException(
            status_code=422,
            detail="Se pueden firmar hasta 100 imágenes por lote.",
        )

    base, clave, bucket = _configuracion_storage(bucket_solicitado)
    _asegurar_bucket_privado(base, clave, bucket)
    solicitud = _crear_solicitud_urls_firmadas(
        base, clave, bucket, rutas_unicas, duracion,
    )
    respuesta = _enviar_solicitud_urls_firmadas(solicitud)
    if not isinstance(respuesta, list):
        raise HTTPException(
            status_code=502,
            detail="El almacenamiento devolvió una respuesta de firma no válida.",
        )

    firmadas: dict[str, str] = {}
    esperadas = set(rutas_unicas)
    recibidas: set[str] = set()
    for elemento in respuesta:
        if not isinstance(elemento, dict):
            raise HTTPException(
                status_code=502,
                detail="El almacenamiento devolvió una ruta firmada no válida.",
            )
        ruta = elemento.get("path")
        if (
            not isinstance(ruta, str)
            or ruta not in esperadas
            or ruta in recibidas
        ):
            raise HTTPException(
                status_code=502,
                detail="El almacenamiento devolvió rutas firmadas inconsistentes.",
            )
        recibidas.add(ruta)
        firmada = elemento.get("signedURL") or elemento.get("signedUrl")
        # Un objeto ausente no invalida las fotos válidas del mismo lote.
        if elemento.get("error") or not isinstance(firmada, str) or not firmada:
            continue
        firmadas[ruta] = _normalizar_url_firmada(
            base, {"signedURL": firmada},
        )
    return firmadas


def _crear_solicitud_urls_firmadas(
    base: str, clave: str, bucket: str, rutas: list[str], duracion: int,
) -> urllib.request.Request:
    url = f"{base}/storage/v1/object/sign/{urllib.parse.quote(bucket, safe='')}"
    return urllib.request.Request(
        url,
        data=json.dumps({
            "expiresIn": int(duracion),
            "paths": rutas,
        }).encode("utf-8"),
        method="POST",
        headers=_cabeceras_storage(clave),
    )


def _enviar_solicitud_urls_firmadas(solicitud: urllib.request.Request) -> list:
    try:
        with urllib.request.urlopen(solicitud, timeout=15) as respuesta:
            contenido = json.loads(respuesta.read().decode("utf-8"))
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, ValueError):
        raise HTTPException(
            status_code=503,
            detail="No se pudieron generar enlaces temporales para las imágenes privadas.",
        )
    if not isinstance(contenido, list):
        raise HTTPException(
            status_code=502,
            detail="El almacenamiento devolvió una respuesta de firma no válida.",
        )
    return contenido


def _crear_solicitud_url_firmada(
    base: str, clave: str, bucket: str, ruta: str, duracion: int
) -> urllib.request.Request:
    objeto = urllib.parse.quote(ruta, safe="/")
    url = f"{base}/storage/v1/object/sign/{urllib.parse.quote(bucket, safe='')}/{objeto}"
    return urllib.request.Request(
        url, data=json.dumps({"expiresIn": duracion}).encode("utf-8"),
        method="POST", headers=_cabeceras_storage(clave),
    )


def _enviar_solicitud_url_firmada(solicitud: urllib.request.Request) -> dict:
    try:
        with urllib.request.urlopen(solicitud, timeout=12) as respuesta:
            return json.loads(respuesta.read().decode("utf-8"))
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, ValueError):
        raise HTTPException(status_code=503, detail="No se pudo generar un enlace temporal para el adjunto.")


def _normalizar_url_firmada(base: str, respuesta: dict) -> str:
    firmada = respuesta.get("signedURL") or respuesta.get("signedUrl")
    if not isinstance(firmada, str) or not firmada:
        raise HTTPException(status_code=502, detail="El almacenamiento no devolvió un enlace temporal válido.")
    if firmada.startswith(("https://", "http://")):
        destino = urllib.parse.urlsplit(firmada)
        origen = urllib.parse.urlsplit(base)
        if (
            destino.scheme != origen.scheme
            or destino.netloc.lower() != origen.netloc.lower()
            or not destino.path.startswith("/storage/v1/")
            or destino.username
            or destino.password
        ):
            raise HTTPException(
                status_code=502,
                detail="El almacenamiento devolvió un enlace temporal fuera del dominio configurado.",
            )
        return firmada
    if firmada.startswith("/storage/v1/"):
        return f"{base}{firmada}"
    sufijo = firmada if firmada.startswith("/") else f"/{firmada}"
    return f"{base}/storage/v1{sufijo}"


def eliminar_objetos_supabase(
    rutas: list[str], bucket_solicitado: str | None = None,
) -> None:
    """Elimina un lote de un único bucket privado."""
    if not rutas:
        return
    base, clave, bucket = _configuracion_storage(bucket_solicitado)
    solicitud = _crear_solicitud_eliminacion(base, clave, bucket, rutas)
    with urllib.request.urlopen(solicitud, timeout=12):
        return None


def _crear_solicitud_eliminacion(
    base: str, clave: str, bucket: str, rutas: list[str]
) -> urllib.request.Request:
    url = f"{base}/storage/v1/object/{urllib.parse.quote(bucket, safe='')}"
    return urllib.request.Request(
        url, data=json.dumps({"prefixes": rutas}).encode("utf-8"),
        method="DELETE", headers=_cabeceras_storage(clave),
    )
