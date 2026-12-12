# Archivo: backend/modulos/soporte/casos_uso/conductores_seguridad.py
"""Consulta administrativa de señales de seguridad de conductores."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

from compartido.persistencia import conexion
from modulos.soporte.seguridad import _autorizar_admin
from modulos.soporte.persistencia import conductores_seguridad as repositorio
from modulos.soporte.utilidades import normalizar_paginacion
from modulos.identidad.api import correo_legible


class GestorConductoresSeguridad:
    """Controlador de señales agregadas, sin sanciones automáticas."""

    def __init__(
        self, abrir_conexion=None, repositorio_conductores=None,
        autorizar_admin=None, normalizar=None, reloj=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_conductores or repositorio
        self._autorizar = autorizar_admin or _autorizar_admin
        self._normalizar = normalizar or normalizar_paginacion
        self._reloj = reloj or _ahora

    def listar(
        self,
        consulta: str,
        prioridad: str,
        limite: int,
        offset: int,
        admin_token: str | None,
    ) -> dict[str, Any]:
        self._autorizar(admin_token)
        prioridad = str(prioridad or "todas").strip().lower()
        if prioridad not in {"todas", "alta", "media", "normal"}:
            prioridad = "todas"
        limite, offset = self._normalizar(limite, offset)
        ahora = self._reloj()
        fecha_90d = (ahora - timedelta(days=90)).isoformat(timespec="seconds")
        fecha_180d = (ahora - timedelta(days=180)).isoformat(timespec="seconds")
        with self._abrir_conexion() as con:
            resumen = self._repositorio.resumen_conductores(
                con, fecha_90d, fecha_180d,
            )
            filas, total = self._repositorio.listar_conductores(
                con, consulta, prioridad, limite, offset,
                fecha_90d, fecha_180d,
            )
        return {
            "items": [_presentar(fila) for fila in filas],
            "total": total,
            "limit": limite,
            "offset": offset,
            "prioridad": prioridad,
            "resumen": resumen,
            "periodos": {"reportes_bloqueos_dias": 90, "calificaciones_dias": 180},
            "aclaracion": (
                "La prioridad organiza revisiones. Los reportes, bloqueos y "
                "calificaciones son señales comunitarias y no hechos probados. "
                "Los reclamos generales se mantienen en su bandeja y no se atribuyen "
                "automáticamente al autor del ticket, que puede ser quien denuncia."
            ),
        }


def _presentar(fila) -> dict[str, Any]:
    item = dict(fila)
    item["email"] = correo_legible(item.get("email"))
    item.pop("email_hash", None)
    senales: list[str] = []
    if item["reportes_recibidos_90d"]:
        senales.append(f'{item["reportes_recibidos_90d"]} reportes recibidos en 90 días')
    if item["reportes_pendientes_90d"]:
        senales.append(f'{item["reportes_pendientes_90d"]} reportes aún sin revisar')
    if item["bloqueos_recibidos_90d"]:
        senales.append(f'{item["bloqueos_recibidos_90d"]} bloqueos recibidos en 90 días')
    if item["bloqueos_emitidos_90d"]:
        senales.append(f'{item["bloqueos_emitidos_90d"]} bloqueos realizados por la cuenta en 90 días')
    if item["calificaciones_180d"] and item["promedio_calificacion_180d"] <= 3.3:
        senales.append(
            f'Promedio {item["promedio_calificacion_180d"]}/5 '
            f'({item["calificaciones_180d"]} calificaciones en 180 días)'
        )
    item["senales"] = senales
    return item


def _ahora():
    return datetime.now(timezone.utc)


def listar_conductores_seguridad(
    consulta: str, prioridad: str, limite: int, offset: int,
    admin_token: str | None,
) -> dict[str, Any]:
    """Fachada compatible del caso de uso."""
    return GestorConductoresSeguridad().listar(
        consulta, prioridad, limite, offset, admin_token,
    )
