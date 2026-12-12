# Archivo: backend/modulos/soporte/casos_uso/calificaciones_panel.py
"""Caso de uso de consulta administrativa de calificaciones."""
from __future__ import annotations

from compartido.persistencia import conexion
from modulos.soporte.seguridad import _autorizar_admin
from modulos.soporte.utilidades import buscar_patron, normalizar_paginacion
from modulos.soporte.persistencia import calificaciones as repositorio


class GestorCalificacionesPanel:
    """Controlador de la consulta paginada del panel de calificaciones."""

    def __init__(
        self, abrir_conexion=None, repositorio_calificaciones=None,
        autorizar_admin=None, normalizar=None, buscar=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_calificaciones or repositorio
        self._autorizar = autorizar_admin or _autorizar_admin
        self._normalizar = normalizar or normalizar_paginacion
        self._buscar = buscar or buscar_patron

    def consultar(
        self, q: str, limite: int, desplazamiento: int, admin_token: str | None,
    ) -> dict:
        self._autorizar(admin_token)
        limite, desplazamiento = self._normalizar(limite, desplazamiento)
        patron = self._buscar(q) if q.strip() else None
        with self._abrir_conexion() as con:
            items, total = self._repositorio.listar_calificaciones(
                con, patron, limite, desplazamiento,
            )
        return {
            "items": items, "total": total,
            "limit": limite, "offset": desplazamiento,
        }


def obtener_calificaciones(
    q: str, limite: int, desplazamiento: int,
) -> dict:
    """Fachada compatible para consumidores internos ya autorizados."""
    gestor = GestorCalificacionesPanel(autorizar_admin=lambda token: None)
    return gestor.consultar(q, limite, desplazamiento, None)
