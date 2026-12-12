# Archivo: backend/modulos/pagos/repositorio.py
"""Fachada histórica de compatibilidad para las operaciones de Pagos."""

from compartido.persistencia import IntegrityError, conexion
from modulos.pagos.persistencia.metodos_pago import (
    agregar_metodo_pago,
    eliminar_metodo_pago,
    listar_metodos_pago,
    marcar_metodo_principal,
)
from modulos.pagos.persistencia.paquetes import (
    actualizar_estado,
    cancelar_paquete,
    confirmar_sena_paquete,
    crear_paquete,
    guardar_preferencia_sena,
    listar_paquetes,
    obtener_paquete,
    obtener_paquete_por_id,
    pago_sena_ya_registrado,
)

__all__ = [
    "IntegrityError",
    "conexion",
    "agregar_metodo_pago",
    "eliminar_metodo_pago",
    "listar_metodos_pago",
    "marcar_metodo_principal",
    "actualizar_estado",
    "cancelar_paquete",
    "confirmar_sena_paquete",
    "crear_paquete",
    "guardar_preferencia_sena",
    "listar_paquetes",
    "obtener_paquete",
    "obtener_paquete_por_id",
    "pago_sena_ya_registrado",
]
