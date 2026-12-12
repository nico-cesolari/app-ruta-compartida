# Archivo: backend/compartido/almacenamiento_privado.py
"""Gateway compartido para almacenamiento privado local y Supabase."""
from __future__ import annotations

import logging
import os
import threading
import time
from collections import OrderedDict

from fastapi import HTTPException

from .almacenamiento_local import (
    _directorio_local,
    _firmar_url_local,
    _ruta_local_segura,
    _secreto_firmado,
    crear_url_firmada_local,
    eliminar_objetos_locales,
    guardar_objeto_local,
    leer_objeto_local_firmado,
)
from .almacenamiento_supabase import (
    BUCKET_POR_DEFECTO,
    MAX_ARCHIVO_BYTES,
    _BUCKETS_LISTOS,
    _asegurar_bucket_privado,
    _configuracion_storage,
    eliminar_objetos_supabase,
    subir_objeto_supabase,
    url_firmada_supabase,
    url_firmadas_supabase,
)

DURACION_URL_FIRMADA_SEGUNDOS = 60 * 60
_MAX_URLS_FIRMADAS = 2000
_CACHE_URLS_FIRMADAS: OrderedDict[str, tuple[str, float]] = OrderedDict()
_LOCK_CACHE_URLS_FIRMADAS = threading.RLock()
_log = logging.getLogger(__name__)

_PREFIJOS_BUCKET = {
    # Compatibilidad: los objetos ya subidos de identidad siguen en chat-media.
    "viajes": ("SUPABASE_CHAT_MEDIA_BUCKET", BUCKET_POR_DEFECTO),
    "amigos": ("SUPABASE_CHAT_MEDIA_BUCKET", BUCKET_POR_DEFECTO),
    "identidad": ("SUPABASE_CHAT_MEDIA_BUCKET", BUCKET_POR_DEFECTO),
    "perfiles": ("SUPABASE_USER_MEDIA_BUCKET", "user-media"),
    "vehiculos": ("SUPABASE_USER_MEDIA_BUCKET", "user-media"),
    "licencias": ("SUPABASE_IDENTITY_DOCUMENTS_BUCKET", "identity-documents"),
}


def _usar_storage_local() -> bool:
    """Selecciona almacenamiento local solo si Supabase no fue configurado."""
    base = (os.getenv("SUPABASE_URL") or "").strip()
    clave = (os.getenv("SUPABASE_SERVICE_ROLE_KEY") or "").strip()
    if not base and not clave:
        entorno = os.getenv("APP_ENV", "development").strip().lower()
        if entorno in {"production", "prod"}:
            raise HTTPException(
                status_code=503,
                detail="El almacenamiento privado de producción requiere Supabase Storage.",
            )
        return True
    if not base or not clave:
        raise HTTPException(
            status_code=503,
            detail="La configuración de Supabase está incompleta. Definí ambas credenciales o quitá ambas para usar almacenamiento local.",
        )
    return False


def _validar_ruta_storage(ruta: str) -> str:
    """Valida una clave de objeto y devuelve su namespace."""
    if not isinstance(ruta, str) or not ruta or ruta.startswith("/") or "\\" in ruta:
        raise HTTPException(status_code=400, detail="La ruta del archivo no es válida.")
    partes = ruta.split("/")
    if len(partes) < 3 or any(parte in ("", ".", "..") for parte in partes):
        raise HTTPException(status_code=400, detail="La ruta del archivo no es válida.")
    namespace = partes[0]
    if namespace not in _PREFIJOS_BUCKET:
        raise HTTPException(status_code=400, detail="El tipo de archivo no está permitido.")
    return namespace


def _bucket_para_ruta(ruta: str) -> str:
    """Resuelve un bucket estable a partir del namespace de cada objeto."""
    namespace = _validar_ruta_storage(ruta)
    variable, defecto = _PREFIJOS_BUCKET[namespace]
    configurado = (os.getenv(variable) or "").strip()
    # Un valor vacío o compuesto solo por espacios nunca debe desviar
    # medios sensibles al bucket general de chat.
    return configurado or defecto


def subir_objeto_privado(ruta: str, contenido: bytes, mime: str) -> None:
    """Guarda un objeto privado con el mismo límite en todos los adaptadores."""
    if not isinstance(contenido, bytes) or not contenido:
        raise HTTPException(status_code=422, detail="El contenido del archivo no es válido.")
    if len(contenido) > MAX_ARCHIVO_BYTES:
        raise HTTPException(
            status_code=413,
            detail="El archivo supera el límite de 15 MiB permitido para Storage.",
        )
    bucket = _bucket_para_ruta(ruta)
    if _usar_storage_local():
        guardar_objeto_local(ruta, contenido)
        return
    subir_objeto_supabase(ruta, contenido, mime, bucket)


def url_firmada_privada(ruta: str) -> str:
    """Genera una URL temporal para un objeto privado."""
    bucket = _bucket_para_ruta(ruta)
    local = _usar_storage_local()
    clave = _clave_cache_url(ruta, local, bucket)
    existente = _obtener_url_cacheada(clave)
    if existente:
        return existente
    url = (
        crear_url_firmada_local(ruta, DURACION_URL_FIRMADA_SEGUNDOS)
        if local else url_firmada_supabase(
            ruta, DURACION_URL_FIRMADA_SEGUNDOS, bucket,
        )
    )
    return _guardar_url_cacheada(clave, url)


def urls_firmadas_privadas(rutas: list[str]) -> dict[str, str]:
    """Firma múltiples objetos privados agrupándolos por bucket y usando caché."""
    rutas_unicas = list(dict.fromkeys(
        ruta for ruta in (rutas or []) if isinstance(ruta, str) and ruta
    ))
    if not rutas_unicas:
        return {}

    buckets = {ruta: _bucket_para_ruta(ruta) for ruta in rutas_unicas}
    local = _usar_storage_local()
    claves = {
        ruta: _clave_cache_url(ruta, local, buckets[ruta])
        for ruta in rutas_unicas
    }
    resultado: dict[str, str] = {}
    pendientes: dict[str, list[str]] = {}

    for ruta in rutas_unicas:
        clave = claves[ruta]
        existente = _obtener_url_cacheada(clave)
        if existente:
            resultado[ruta] = existente
        else:
            pendientes.setdefault(buckets[ruta], []).append(ruta)

    for bucket, objetos in pendientes.items():
        for inicio in range(0, len(objetos), 100):
            lote = objetos[inicio:inicio + 100]
            if local:
                firmadas = {
                    ruta: crear_url_firmada_local(
                        ruta, DURACION_URL_FIRMADA_SEGUNDOS,
                    )
                    for ruta in lote
                }
            else:
                firmadas = url_firmadas_supabase(
                    lote, DURACION_URL_FIRMADA_SEGUNDOS, bucket,
                )

            if not isinstance(firmadas, dict) or not set(firmadas).issubset(lote):
                raise HTTPException(
                    status_code=502,
                    detail="El almacenamiento devolvió un lote de enlaces inconsistente.",
                )
            for ruta in lote:
                url_firmada = firmadas.get(ruta)
                if not isinstance(url_firmada, str) or not url_firmada:
                    continue
                url = _guardar_url_cacheada(claves[ruta], url_firmada)
                resultado[ruta] = url

    return resultado


def _clave_cache_url(ruta: str, local: bool, bucket: str | None = None) -> str:
    if local:
        return f"local:{ruta}"
    base, _, bucket_configurado = _configuracion_storage(bucket or _bucket_para_ruta(ruta))
    return f"{base}:{bucket_configurado}:{ruta}"


def _obtener_url_cacheada(clave: str) -> str | None:
    ahora = time.monotonic()
    with _LOCK_CACHE_URLS_FIRMADAS:
        existente = _CACHE_URLS_FIRMADAS.get(clave)
        if not existente:
            return None
        if existente[1] <= ahora:
            _CACHE_URLS_FIRMADAS.pop(clave, None)
            return None
        _CACHE_URLS_FIRMADAS.move_to_end(clave)
        return existente[0]


def _guardar_url_cacheada(clave: str, url: str) -> str:
    ahora = time.monotonic()
    with _LOCK_CACHE_URLS_FIRMADAS:
        _limpiar_cache_expirada_bajo_bloqueo(ahora)
        _CACHE_URLS_FIRMADAS.pop(clave, None)
        while len(_CACHE_URLS_FIRMADAS) >= _MAX_URLS_FIRMADAS:
            _CACHE_URLS_FIRMADAS.popitem(last=False)
        _CACHE_URLS_FIRMADAS[clave] = (url, ahora + 50 * 60)
    return url


def _limpiar_cache_expirada_bajo_bloqueo(ahora: float) -> None:
    vencidas = [
        clave for clave, (_, expira) in _CACHE_URLS_FIRMADAS.items()
        if expira <= ahora
    ]
    for clave in vencidas:
        _CACHE_URLS_FIRMADAS.pop(clave, None)


def _limpiar_cache_expirada() -> None:
    ahora = time.monotonic()
    with _LOCK_CACHE_URLS_FIRMADAS:
        _limpiar_cache_expirada_bajo_bloqueo(ahora)


def eliminar_objetos_privados(rutas: list[str]) -> bool:
    """Elimina objetos de varios buckets en lotes independientes e idempotentes."""
    rutas_unicas = list(dict.fromkeys(rutas or []))
    if not rutas_unicas:
        return True
    try:
        buckets_por_ruta = {
            ruta: _bucket_para_ruta(ruta)
            for ruta in rutas_unicas
        }
        _invalidar_cache_urls_firmadas(rutas_unicas)
        if _usar_storage_local():
            eliminar_objetos_locales(rutas_unicas)
        else:
            grupos: dict[str, list[str]] = {}
            for ruta, bucket in buckets_por_ruta.items():
                grupos.setdefault(bucket, []).append(ruta)
            for bucket, objetos in grupos.items():
                eliminar_objetos_supabase(objetos, bucket)
    except Exception:
        _log.exception(
            "No se pudieron eliminar %s objetos del almacenamiento privado.",
            len(rutas_unicas),
        )
        return False
    return True


def _invalidar_cache_urls_firmadas(rutas: list[str]) -> None:
    """Evita reutilizar URLs firmadas de objetos que se están eliminando."""
    claves_locales = {f"local:{ruta}" for ruta in rutas}
    sufijos = tuple(f":{ruta}" for ruta in rutas)
    with _LOCK_CACHE_URLS_FIRMADAS:
        for clave in list(_CACHE_URLS_FIRMADAS):
            if clave in claves_locales or clave.endswith(sufijos):
                _CACHE_URLS_FIRMADAS.pop(clave, None)


def leer_objeto_privado_local(token: str, expires: int, sig: str):
    """Lee un objeto local solo con una firma válida y temporal."""
    return leer_objeto_local_firmado(token, expires, sig)
