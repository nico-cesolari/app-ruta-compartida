# Archivo: backend/modulos/soporte/casos_uso/moderacion.py
"""Casos de uso de consulta y revisión administrativa de reportes."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from compartido.persistencia import conexion
from modulos.soporte.seguridad import _autorizar_admin
from modulos.soporte.persistencia import moderacion as repositorio
from modulos.soporte.persistencia.actividad import insertar_actividad
from modulos.soporte.presentadores import presentar_reporte
from modulos.mensajeria.formato_adjuntos import (
    PREFIJO_UBICACION,
    PREFIJO_UBICACION_VIVA,
    resumir_contenido_adjunto,
)


class ErrorModeracion(Exception):
    """Error de existencia en la revisión administrativa."""

    def __init__(self, codigo: int, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje


class GestorModeracion:
    """Controlador de consulta y revisión administrativa de reportes."""

    def __init__(
        self, abrir_conexion=None, repositorio_reportes=None,
        autorizar_admin=None, registrar_actividad=None, presentar=None,
        reloj=None, generar_id=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_reportes or repositorio
        self._autorizar_admin = autorizar_admin or _autorizar_admin
        self._registrar = registrar_actividad or insertar_actividad
        self._presentar = presentar or presentar_reporte
        self._reloj = reloj or _ahora
        self._generar_id = generar_id or (lambda: uuid.uuid4().hex)

    def listar(
        self, consulta: str, limite: int, offset: int, admin_token: str | None,
    ) -> dict[str, Any]:
        self._autorizar_admin(admin_token)
        limite, offset = self._repositorio.normalizar_paginacion(limite, offset)
        with self._abrir_conexion() as con:
            filas, total = self._repositorio.listar_reportes(
                con, consulta, limite, offset,
            )
        return {
            "items": [self._presentar(fila) for fila in filas],
            "total": total, "limit": limite, "offset": offset,
        }

    def listar_mensajes_admin(
        self, consulta: str, limite: int, offset: int, admin_token: str | None,
    ) -> dict[str, Any]:
        """Expone a moderación el historial completo, incluso mensajes ocultos visualmente."""
        self._autorizar_admin(admin_token)
        limite, offset = self._repositorio.normalizar_paginacion(limite, offset)
        with self._abrir_conexion() as con:
            filas, total = self._repositorio.listar_mensajes_admin(
                con, consulta, limite, offset,
            )
        return {
            "items": [_presentar_mensaje_admin(fila) for fila in filas],
            "total": total, "limit": limite, "offset": offset,
        }

    def actualizar(self, reporte_id: str, body, admin_token: str | None) -> dict[str, Any]:
        admin = self._autorizar_admin(admin_token)
        ahora, admin_id = self._reloj(), str(admin.get("sub") or "admin")
        with self._abrir_conexion() as con:
            _exigir_reporte(con, reporte_id, self._repositorio)
            self._repositorio.guardar_revision(
                con, reporte_id, body.estado, body.nota_interna, admin_id, ahora,
            )
            _registrar_auditoria(
                con, reporte_id, body.estado, admin_id, ahora,
                self._registrar, self._generar_id,
            )
        return {
            "reporte_id": reporte_id, "estado_revision": body.estado,
            "nota_interna": body.nota_interna, "revisado_por": admin_id,
            "revisado_en": ahora,
        }


def listar_reportes(
    consulta: str, limite: int, offset: int, admin_token: str | None,
) -> dict[str, Any]:
    """Fachada compatible del caso de uso de consulta administrativa."""
    return GestorModeracion().listar(consulta, limite, offset, admin_token)


def listar_mensajes_admin(
    consulta: str, limite: int, offset: int, admin_token: str | None,
) -> dict[str, Any]:
    """Fachada compatible de consulta del historial de mensajes para administradores."""
    return GestorModeracion().listar_mensajes_admin(
        consulta, limite, offset, admin_token,
    )


def actualizar_revision(
    reporte_id: str, body, admin_token: str | None,
) -> dict[str, Any]:
    """Fachada compatible del caso de uso de revisión."""
    return GestorModeracion().actualizar(reporte_id, body, admin_token)


def _presentar_mensaje_admin(fila) -> dict[str, Any]:
    """Normaliza contenido interno sin exponer coordenadas ni URLs privadas."""
    mensaje = dict(fila)
    contenido = mensaje.get("contenido") or ""
    if isinstance(contenido, str) and contenido.startswith(PREFIJO_UBICACION_VIVA):
        contenido_visible = "Ubicación en tiempo real (coordenadas protegidas)"
    elif isinstance(contenido, str) and contenido.startswith(PREFIJO_UBICACION):
        contenido_visible = "Ubicación compartida (coordenadas protegidas)"
    else:
        contenido_visible = resumir_contenido_adjunto(
            contenido if isinstance(contenido, str) else str(contenido),
        )
    mensaje["id"] = f"{mensaje.get('chat_tipo', 'chat')}:{mensaje.get('mensaje_id', '')}"
    mensaje["contenido"] = contenido_visible[:500]
    cantidad_ocultos = max(0, int(mensaje.get("oculto_para_cantidad") or 0))
    mensaje["oculto_para"] = (
        f"Oculto para {cantidad_ocultos} participante"
        + ("" if cantidad_ocultos == 1 else "s")
        if cantidad_ocultos else "Visible para participantes"
    )
    return mensaje


def _exigir_reporte(con, reporte_id: str, destino=None) -> None:
    origen = repositorio if destino is None else destino
    if not origen.existe_reporte(con, reporte_id):
        raise ErrorModeracion(404, "No encontramos ese reporte.")


def _registrar_auditoria(
    con, reporte_id: str, estado: str, admin_id: str, ahora: str,
    registrar=None, generar_id=None,
) -> None:
    guardar = insertar_actividad if registrar is None else registrar
    crear_id = (lambda: uuid.uuid4().hex) if generar_id is None else generar_id
    guardar(con, {
        "id": crear_id(), "usuario_id": None, "metodo": "PATCH",
        "ruta": "/mobile/soporte/admin/reportes/{reporte_id}",
        "accion": f"Administración ({admin_id}): reporte {reporte_id} marcado como {estado}",
        "estado_http": 200, "creado": ahora,
    })


def _ahora() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")
