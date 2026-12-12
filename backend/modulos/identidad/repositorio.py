# Archivo: backend/modulos/identidad/repositorio.py
"""Fachada de compatibilidad para los repositorios de Identidad."""
from compartido.persistencia import IntegrityError, conexion
from modulos.identidad.repositorio_licencias import (
    conductor_habilitado, expirar_licencias_conducir,
    guardar_licencia_conducir, nombres_coinciden_con_licencia,
    obtener_licencia_conducir, obtener_roles,
)
from modulos.identidad.repositorio_perfiles import (
    CAMPOS_PERFIL, actualizar_perfil, correo_ya_registrado,
    guardar_perfil_conductor, guardar_usuario, obtener_perfil_conductor,
    obtener_usuario,
)
from modulos.identidad.repositorio_registros import (
    actualizar_codigo_registro, crear_cuenta_local,
    crear_registro_pendiente, eliminar_registro_pendiente,
    finalizar_registro_pendiente, obtener_registro_pendiente,
    sumar_intento_registro,
)
from modulos.identidad.repositorio_credenciales import (
    guardar_token_recuperacion, obtener_credencial,
    restablecer_contrasena_con_token,
)

__all__ = [name for name in globals() if not name.startswith("_")]
