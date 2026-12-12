# Archivo: backend/modulos/social/casos_uso/bloqueos.py
"""Casos de uso para bloquear, desbloquear y consultar usuarios."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from compartido.persistencia import conexion
from modulos.social.persistencia import bloqueos as repositorio


class ErrorBloqueo(Exception):
    """Error de negocio del ciclo de vida de un bloqueo."""

    def __init__(self, codigo: str, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje


class GestorBloqueos:
    """Controlador GRASP del ciclo de vida de bloqueos entre usuarios."""

    def __init__(self, abrir_conexion=None, repositorio_bloqueos=None, reloj=None):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_bloqueos or repositorio
        self._reloj = reloj or _ahora_iso

    def consultar_estado(self, usuario_id: str, usuario: dict[str, Any]) -> dict[str, bool]:
        actual = usuario["google_id"]
        _validar_objetivo(usuario_id, actual)
        with self._abrir_conexion() as con:
            _exigir_usuario(con, usuario_id, self._repositorio)
            yo_bloquee = self._repositorio.existe_bloqueo(con, actual, usuario_id)
            otro_me_bloqueo = self._repositorio.existe_bloqueo(con, usuario_id, actual)
        return {
            "bloqueado_por_mi": yo_bloquee,
            "bloqueado_por_otro": otro_me_bloqueo,
            "bloqueo_activo": yo_bloquee or otro_me_bloqueo,
        }

    def bloquear(self, usuario_id: str, usuario: dict[str, Any]) -> dict[str, bool]:
        uid = usuario["google_id"]
        _validar_objetivo(usuario_id, uid)
        with self._abrir_conexion() as con:
            _exigir_usuario(con, usuario_id, self._repositorio)
            self._repositorio.insertar_bloqueo(con, uid, usuario_id, self._reloj())
        return {"ok": True, "bloqueado": True}

    def desbloquear(self, usuario_id: str, usuario: dict[str, Any]) -> dict[str, bool]:
        with self._abrir_conexion() as con:
            self._repositorio.eliminar_bloqueo(con, usuario["google_id"], usuario_id)
        return {"ok": True, "bloqueado": False}


def bloqueo_activo(con, usuario_a: str, usuario_b: str) -> bool:
    """Consulta de dominio reutilizable dentro de una transacción existente."""
    return repositorio.bloqueo_mutuo(con, usuario_a, usuario_b)


def estado_bloqueo(usuario_id: str, usuario: dict[str, Any]) -> dict[str, bool]:
    """Fachada compatible del caso de uso de consulta."""
    return GestorBloqueos().consultar_estado(usuario_id, usuario)


def bloquear_usuario(usuario_id: str, usuario: dict[str, Any]) -> dict[str, bool]:
    """Fachada compatible del caso de uso de bloqueo."""
    return GestorBloqueos().bloquear(usuario_id, usuario)


def desbloquear_usuario(usuario_id: str, usuario: dict[str, Any]) -> dict[str, bool]:
    """Fachada compatible del caso de uso de desbloqueo."""
    return GestorBloqueos().desbloquear(usuario_id, usuario)


def _validar_objetivo(usuario_id: str, actual_id: str) -> None:
    # RN-069: Una persona no puede bloquearse a sí misma ni consultar un bloqueo contra su propia cuenta.
    if actual_id == usuario_id:
        raise ErrorBloqueo(
            "dato_invalido",
            "No podés bloquear o consultar el bloqueo contra tu propia cuenta.",
        )


def _exigir_usuario(con, usuario_id: str, destino=None) -> None:
    origen = repositorio if destino is None else destino
    if not origen.obtener_usuario(con, usuario_id):
        raise ErrorBloqueo("no_encontrado", "Usuario no encontrado.")


def _ahora_iso() -> str:
    return datetime.now(timezone.utc).isoformat()
