# Archivo: backend/modulos/mensajeria/almacenamiento.py
"""Fachada de compatibilidad de Mensajería sobre el almacenamiento compartido."""
from compartido.almacenamiento_privado import (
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
    leer_objeto_privado_local as leer_objeto_local_firmado,
    subir_objeto_privado,
    url_firmada_privada,
)

# La limpieza de medios conserva el nombre usado por la fachada chat_media.
def eliminar_objetos_privados_de_chat(rutas: list[str]) -> None:
    """Compatibilidad para callers históricos del módulo de chat."""
    eliminar_objetos_privados(rutas)
