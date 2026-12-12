# Archivo: backend/modulos/notificaciones/api.py
"""API pública del dominio Notificaciones para otros dominios."""

from compartido.modo_piloto import modo_piloto_activo
from modulos.notificaciones.casos_uso.notificar import notificar
from modulos.notificaciones.limpieza_cuenta import eliminar_referencias_de_cuenta

__all__ = [
    "notificar",
    "limpiar_notificaciones",
    "eliminar_referencias_de_cuenta",
    "registrar_actividad_usuario",
    "marcar_referencias_leidas",
]


def limpiar_notificaciones(con, usuario_id: str) -> int:
    """Elimina notificaciones de una cuenta dentro de la transacción recibida."""
    from modulos.notificaciones.persistencia.bandeja import limpiar_historial

    return limpiar_historial(con, usuario_id)



def registrar_actividad_usuario(con, actividad: dict) -> None:
    """Persiste actividad visible solo fuera del período piloto."""
    if modo_piloto_activo():
        return
    from modulos.notificaciones.persistencia.bandeja import registrar_actividad_usuario as guardar

    guardar(con, actividad)


def marcar_referencias_leidas(
    con, usuario_id: str, referencias: list[tuple[str, str]],
) -> int:
    """Marca referencias de mensajes como leídas dentro de la transacción del chat."""
    from modulos.notificaciones.persistencia.bandeja import marcar_referencias_leidas as marcar

    return marcar(con, usuario_id, referencias)
