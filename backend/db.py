# Archivo: backend/db.py
"""Fachada de compatibilidad para la persistencia del backend.

Los SQL se organizan en repositorios de dominio; este archivo conserva la API
histórica `db.*` para no modificar de golpe todos los consumidores.
"""
from compartido.persistencia import (
    DB_PATH,
    IntegrityError,
    bloquear_recurso,
    conexion,
    inicializar,
)
from modulos.identidad.repositorio import (
    obtener_roles,
    guardar_licencia_conducir,
    obtener_licencia_conducir,
    nombres_coinciden_con_licencia,
    conductor_habilitado,
    expirar_licencias_conducir,
    guardar_usuario,
    guardar_perfil_conductor,
    obtener_perfil_conductor,
    obtener_usuario,
    correo_ya_registrado,
    crear_registro_pendiente,
    obtener_registro_pendiente,
    actualizar_codigo_registro,
    sumar_intento_registro,
    eliminar_registro_pendiente,
    finalizar_registro_pendiente,
    crear_cuenta_local,
    guardar_token_recuperacion,
    restablecer_contrasena_con_token,
    obtener_credencial,
    actualizar_perfil,
)
from modulos.pagos.repositorio import (
    listar_metodos_pago,
    agregar_metodo_pago,
    marcar_metodo_principal,
    eliminar_metodo_pago,
    crear_paquete,
    listar_paquetes,
    obtener_paquete,
    obtener_paquete_por_id,
    guardar_preferencia_sena,
    confirmar_sena_paquete,
    cancelar_paquete,
)
from modulos.identidad.repositorio_cuenta import eliminar_cuenta

__all__ = [name for name in globals() if not name.startswith("_")]
