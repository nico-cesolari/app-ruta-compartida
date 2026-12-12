# Archivo: backend/modulos/pagos/api.py
"""Contrato público compartido del dominio Pagos.

Los demás dominios pueden consumir las operaciones públicas de Pagos y, solo
para mantener el router histórico de cobros, su fábrica HTTP estable.
"""
from .rutas.cobro_viaje import crear_router as crear_router_cobro_viaje
from .servicios import (
    SENA_PAQUETE_SEGURIDAD,
    exigir_finalidad_metodo,
    mercadopago_request,
)
from .limpieza_cuenta import eliminar_datos_de_cuenta
from .casos_uso.reintegros import solicitar_reintegro_sena
from .persistencia.reintegros import (
    listar_historial as listar_historial_reintegro_sena,
    existe_reintegro as existe_reintegro_sena,
)
from .persistencia.paquetes import (
    listar_pendientes_de_viaje,
    cancelar_pendientes_de_viaje,
)

__all__ = [
    "SENA_PAQUETE_SEGURIDAD",
    "crear_router_cobro_viaje",
    "exigir_finalidad_metodo",
    "mercadopago_request",
    "eliminar_datos_de_cuenta",
    "listar_paquetes_pendientes_de_viaje",
    "cancelar_paquetes_pendientes_de_viaje",
    "solicitar_reintegro_sena",
    "listar_historial_reintegro_sena",
    "existe_reintegro_sena",
]



def listar_paquetes_pendientes_de_viaje(con, viaje_id: str) -> list[dict]:
    """Lista paquetes pendientes sin divulgar el repositorio interno de Pagos."""
    return listar_pendientes_de_viaje(con, viaje_id)


def cancelar_paquetes_pendientes_de_viaje(con, viaje_id: str) -> list[dict]:
    """Cancela desde Pagos los envíos pendientes vinculados a un viaje."""
    return cancelar_pendientes_de_viaje(con, viaje_id)
