# Archivo: backend/modulos/viajes/casos_uso/calificaciones.py
"""Casos de uso para consultar y registrar calificaciones de viajes."""
from __future__ import annotations

import uuid
from typing import Any

from compartido.persistencia import conexion, bloquear_recurso
from modulos.notificaciones.api import notificar
from modulos.viajes.modelos import CalificacionBody
from modulos.viajes.utilidades import ahora_iso
from modulos.viajes.persistencia import calificaciones as repositorio


class ErrorCalificacion(Exception):
    """Error de elegibilidad o duplicación al calificar una persona."""

    def __init__(self, codigo: int, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje


class GestorCalificaciones:
    """Controlador GRASP de los casos de uso de calificaciones."""

    def __init__(
        self, abrir_conexion=None, bloquear=None, repositorio_calificaciones=None,
        notificar_usuario=None, reloj=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._bloquear = bloquear or bloquear_recurso
        self._repositorio = repositorio_calificaciones or repositorio
        self._notificar = notificar_usuario or notificar
        self._reloj = reloj or ahora_iso

    def listar_pendientes(
        self, usuario: dict[str, Any], viaje_id: str | None = None,
    ) -> dict[str, list[dict]]:
        """Consulta las personas que el usuario todavía puede calificar."""
        with self._abrir_conexion() as con:
            pendientes = self._repositorio.calificaciones_pendientes(
                con, usuario["google_id"], viaje_id,
            )
        return {"pendientes": pendientes}

    def calificar(
        self, viaje_id: str, body: CalificacionBody, usuario: dict[str, Any],
    ) -> dict[str, bool]:
        """Coordina elegibilidad, persistencia y notificación."""
        uid = usuario["google_id"]
        with self._abrir_conexion() as con:
            self._bloquear(con, f"viaje:{viaje_id}")
            pendiente = self._buscar_pendiente(con, uid, viaje_id, body.destinatario_id)
            if pendiente is None:
                self._exigir_elegibilidad(con, viaje_id, uid, body.destinatario_id)
            self._guardar(con, viaje_id, uid, body, pendiente)
            self._notificar_destinatario(con, viaje_id, pendiente, usuario)
        return {"ok": True}

    def _buscar_pendiente(self, con, uid: str, viaje_id: str, destinatario_id: str):
        pendientes = self._repositorio.calificaciones_pendientes(con, uid, viaje_id)
        return next((item for item in pendientes if item["usuario_id"] == destinatario_id), None)

    def _exigir_elegibilidad(self, con, viaje_id: str, uid: str, destinatario_id: str) -> None:
        if self._repositorio.ya_califico(con, viaje_id, uid, destinatario_id):
            raise ErrorCalificacion(409, "Ya calificaste a esta persona en este viaje.")
        raise ErrorCalificacion(
            403,
            "No podés calificar a esta persona: el viaje debe estar finalizado, "
            "haber compartido el recorrido y estar dentro de los 30 días.",
        )

    def _guardar(self, con, viaje_id: str, uid: str, body: CalificacionBody, pendiente) -> None:
        self._repositorio.insertar_calificacion(con, {
            "id": uuid.uuid4().hex,
            "viaje_id": viaje_id,
            "autor_id": uid,
            "destinatario_id": body.destinatario_id,
            "rol_destinatario": pendiente["rol"],
            "puntaje": body.puntaje,
            "comentario": body.comentario.strip(),
            "creado": self._reloj(),
        })

    def _notificar_destinatario(
        self, con, viaje_id: str, pendiente, usuario: dict[str, Any],
    ) -> None:
        nombre = usuario.get("nombre") or "Una persona"
        trayecto = f"{pendiente['origen']} → {pendiente['destino']}"
        self._notificar(
            con, pendiente["usuario_id"], "calificacion", "Recibiste una calificación",
            f"{nombre} te calificó por el viaje {trayecto}.", "viaje", viaje_id,
        )


def listar_calificaciones_pendientes(
    usuario: dict[str, Any], viaje_id: str | None = None,
) -> dict[str, list[dict]]:
    """Fachada compatible del caso de uso de consulta."""
    return GestorCalificaciones().listar_pendientes(usuario, viaje_id)


def calificar_participante(
    viaje_id: str, body: CalificacionBody, usuario: dict[str, Any],
) -> dict[str, bool]:
    """Fachada compatible del caso de uso de calificación."""
    return GestorCalificaciones().calificar(viaje_id, body, usuario)
