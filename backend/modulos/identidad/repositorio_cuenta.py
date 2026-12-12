# Archivo: backend/modulos/identidad/repositorio_cuenta.py
"""Fachada de compatibilidad para la persistencia de cuentas."""
from modulos.identidad.persistencia.cuentas import (
    eliminar_datos_identidad,
    obtener_cuenta,
)


def eliminar_cuenta(usuario_id: str, email: str | None = None) -> bool:
    """Mantiene el acceso histórico al caso de uso de eliminación de cuenta."""
    from modulos.identidad.servicio_eliminacion_cuenta import eliminar_cuenta as caso_uso
    return caso_uso(usuario_id, email)


__all__ = ["obtener_cuenta", "eliminar_datos_identidad", "eliminar_cuenta"]
