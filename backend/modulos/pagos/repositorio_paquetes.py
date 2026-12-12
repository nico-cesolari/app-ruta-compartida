# Archivo: backend/modulos/pagos/repositorio_paquetes.py
"""Fachada de compatibilidad para paquetes y señas."""

from compartido.persistencia import conexion
from modulos.pagos.persistencia.paquetes import (
    actualizar_estado,
    cancelar_paquete,
    confirmar_sena_paquete,
    crear_paquete,
    insertar_paquete,
    guardar_preferencia_sena,
    listar_paquetes,
    listar_paquetes_recibidos,
    listar_paquetes_recibidos_del_conductor,
    obtener_paquete,
    obtener_paquete_para_conductor,
    obtener_paquete_por_id,
    pago_sena_ya_registrado,
)

__all__ = [
    "conexion",
    "actualizar_estado",
    "cancelar_paquete",
    "confirmar_sena_paquete",
    "crear_paquete",
    "insertar_paquete",
    "guardar_preferencia_sena",
    "listar_paquetes",
    "listar_paquetes_recibidos",
    "listar_paquetes_recibidos_del_conductor",
    "obtener_paquete",
    "obtener_paquete_para_conductor",
    "obtener_paquete_por_id",
    "pago_sena_ya_registrado",
]
