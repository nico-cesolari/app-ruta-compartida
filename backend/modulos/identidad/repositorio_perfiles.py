# Archivo: backend/modulos/identidad/repositorio_perfiles.py
"""Fachada temporal de compatibilidad para la persistencia de perfiles."""
from modulos.identidad.persistencia.perfiles import (
    CAMPOS_PERFIL,
    actualizar_perfil,
    correo_en_uso,
    correo_ya_registrado,
    guardar_perfil_conductor,
    guardar_usuario,
    incrementar_version_token,
    obtener_perfil_conductor,
    obtener_usuario,
)

__all__ = [
    "CAMPOS_PERFIL",
    "actualizar_perfil",
    "correo_en_uso",
    "correo_ya_registrado",
    "guardar_perfil_conductor",
    "guardar_usuario",
    "incrementar_version_token",
    "obtener_perfil_conductor",
    "obtener_usuario",
]
