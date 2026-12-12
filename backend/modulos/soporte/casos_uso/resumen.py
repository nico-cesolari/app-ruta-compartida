# Archivo: backend/modulos/soporte/casos_uso/resumen.py
"""Caso de uso de resumen de métricas administrativas."""
from __future__ import annotations

from datetime import datetime, timezone

from compartido.persistencia import conexion
from modulos.soporte.seguridad import _autorizar_admin
from modulos.soporte.persistencia import resumen as repositorio


class GestorResumenSoporte:
    """Controlador de consulta de métricas agregadas de soporte."""

    def __init__(self, abrir_conexion=None, repositorio_resumen=None,
                 autorizar_admin=None, reloj=None):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_resumen or repositorio
        self._autorizar = autorizar_admin or _autorizar_admin
        self._reloj = reloj or _inicio_del_dia

    def consultar(self, admin_token: str | None) -> dict[str, int]:
        self._autorizar(admin_token)
        with self._abrir_conexion() as con:
            return self._repositorio.obtener_metricas(con, self._reloj())


def obtener_resumen(admin_token: str | None) -> dict[str, int]:
    """Fachada compatible del resumen administrativo."""
    return GestorResumenSoporte().consultar(admin_token)


def _inicio_del_dia() -> str:
    return datetime.now(timezone.utc).replace(
        hour=0, minute=0, second=0, microsecond=0,
    ).isoformat()
