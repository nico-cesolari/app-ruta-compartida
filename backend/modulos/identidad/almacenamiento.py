# Archivo: backend/modulos/identidad/almacenamiento.py
"""Adaptador del dominio Identidad sobre los servicios comunes de medios privados."""
from __future__ import annotations

from compartido.almacenamiento_privado import (
    eliminar_objetos_privados,
    subir_objeto_privado,
    url_firmada_privada,
    urls_firmadas_privadas,
)
from compartido.persistencia import conexion
from modulos.identidad.persistencia.storage_eliminaciones import encolar_objetos
from compartido.medios import (
    eliminar_imagen_privada,
    es_clave_imagen_privada,
    guardar_imagen_privada,
    presentar_imagen_privada,
)


def guardar_imagen_identidad(usuario_id: str, categoria: str, valor: str) -> str:
    """Guarda una foto de perfil, vehículo o licencia con su namespace propio."""
    return guardar_imagen_privada(
        usuario_id, categoria, valor, subir=subir_objeto_privado,
    )


def presentar_imagen_identidad(valor: str | None) -> str | None:
    """Firma claves nuevas y heredadas sin exponer su ubicación interna."""
    return presentar_imagen_privada(valor, firmar=url_firmada_privada)


def presentar_imagenes_identidad(valores: list[str | None]) -> dict[str, str | None]:
    """Firma en lote las claves privadas y deja fuera URLs externas."""
    claves = list(dict.fromkeys(
        valor for valor in (valores or [])
        if es_clave_imagen_privada(valor)
    ))
    if not claves:
        return {}
    firmadas = urls_firmadas_privadas(claves)
    # Una foto que ya no existe no debe hacer fallar la búsqueda completa ni
    # dejar su clave interna expuesta en el JSON de respuesta.
    return {clave: firmadas.get(clave) for clave in claves}


def eliminar_imagen_identidad(valor: str | None) -> None:
    """Elimina o encola para reintento una imagen privada de Identidad."""
    eliminado = eliminar_imagen_privada(
        valor, eliminar=eliminar_objetos_privados,
    )
    if eliminado or not es_clave_imagen_privada(valor):
        return
    with conexion() as con:
        encolar_objetos(con, [valor])
