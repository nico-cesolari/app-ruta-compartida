# Archivo: backend/modulos/soporte/base.py
"""API privada del panel React.

La web es solo para el equipo. Los usuarios crean reclamos desde la app móvil;
el panel consulta esas mismas solicitudes y las entidades vivas del backend.
"""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter

from .persistencia.esquema import (
    _SQL_TABLA_TICKETS,
    _SQL_TABLA_ACTIVIDAD,
    _SQL_TABLA_REVISIONES,
    _crear_tabla_tickets,
    _crear_tabla_actividad,
    _crear_tabla_revisiones,
    _crear_indices_tickets,
    _agregar_usuario_a_tickets,
    _agregar_campos_trazabilidad,
    _crear_tabla_historial_tickets,
    inicializar_tablas_admin as _inicializar_tablas_admin,
)

from .auditoria import instalar_auditoria
from .utilidades import buscar_patron, normalizar_paginacion
from .seguridad import (
    _autorizar_admin,
    _limitar_envios,
    _limitar_login,
    _usuario_admin_configurado,
    validar_configuracion_admin,
)

from .modelos import (
    AdminLoginBody,
    EstadoTicket,
    PrioridadTicket,
    ReporteActualizacion,
    TicketActualizacion,
    TicketNuevo,
    TipoTicket,
)
from .presentadores import presentar_ticket

router = APIRouter(tags=["soporte y administración"])


def inicializar_tablas_admin() -> None:
    """Valida credenciales individuales en producción e inicializa el esquema."""
    validar_configuracion_admin()
    _inicializar_tablas_admin()


def _ahora() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")



def _ticket_dict(fila) -> dict:
    """Fachada histórica del presentador único de tickets."""
    return presentar_ticket(fila)


def _fila_dict(fila) -> dict:
    return dict(fila)


def _buscar_patron(q: str) -> str:
    return buscar_patron(q)


def _paginacion(limit: int, offset: int) -> tuple[int, int]:
    return normalizar_paginacion(limit, offset)
