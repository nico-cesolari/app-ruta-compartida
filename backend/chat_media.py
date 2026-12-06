# Archivo: backend/chat_media.py
"""Fachada de compatibilidad del sistema de adjuntos del chat.

La implementación vive en modulos.mensajeria: validación de archivos,
almacenamiento privado y formato de mensajes. Se conservan los nombres públicos
e internos históricos usados por routers y pruebas existentes.
"""
from modulos.mensajeria.almacenamiento import (
    BUCKET_POR_DEFECTO,
    DURACION_URL_FIRMADA_SEGUNDOS,
    _BUCKETS_LISTOS,
    _CACHE_URLS_FIRMADAS,
    _asegurar_bucket_privado,
    _configuracion_storage,
    _directorio_local,
    _firmar_url_local,
    _ruta_local_segura,
    _secreto_firmado,
    _usar_storage_local,
    eliminar_objetos_privados,
    leer_objeto_local_firmado,
    subir_objeto_privado,
    url_firmada_privada,
)
from modulos.mensajeria.formato_adjuntos import (
    PREFIJO_CONTENIDO,
    PREFIJO_UBICACION,
    PREFIJO_UBICACION_VIVA,
    es_contenido_adjunto,
    presentar_mensaje_adjunto,
    resumir_contenido_adjunto,
    serializar_adjunto,
)
from modulos.mensajeria.validacion_archivos import (
    EXTENSIONES_PERMITIDAS,
    EXTENSIONES_PROHIBIDAS,
    MARCADORES_OFFICE,
    MAX_ARCHIVO_BYTES,
    MAX_ARCHIVOS_LOTE,
    TIPOS_AUDIO,
    TIPOS_IMAGEN,
    TIPOS_OFFICE,
    leer_y_validar_archivo,
    procesar_imagen,
)
