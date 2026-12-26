# Archivo: backend/modulos/viajes/casos_uso/roles.py
"""Casos de uso de roles: Identidad valida requisitos y Viajes protege dependencias activas."""
from __future__ import annotations

from typing import Any
from modulos.identidad.api import asegurar_pasajero
from compartido.persistencia import conexion
from modulos.identidad.api import bloquear_cuenta_activa
from modulos.identidad.api import (
    conductor_habilitado, nombres_coinciden_con_licencia,
    obtener_licencia_conducir, obtener_roles, obtener_usuario_por_id,
    reemplazar_roles,
)
from modulos.identidad.api import RolesBody
from modulos.viajes.persistencia import roles_viaje as repositorio


class ErrorCambioRoles(Exception):
    """Error de negocio al intentar modificar roles de una cuenta."""

    def __init__(
        self,
        mensaje: str,
        *,
        codigo: str | None = None,
        cantidad: int | None = None,
    ):
        super().__init__(mensaje)
        self.codigo = codigo
        self.cantidad = cantidad


class GestorRolesViaje:
    """Controlador de lectura y cambio de roles con reglas entre módulos."""

    def __init__(self, **dependencias):
        self._configurar_identidad(dependencias)
        self._configurar_persistencia(dependencias)

    def _configurar_identidad(self, dependencias):
        self._conductor_habilitado = dependencias.get("conductor_habilitado") or conductor_habilitado
        self._nombres_coinciden = dependencias.get("nombres_coinciden") or nombres_coinciden_con_licencia
        self._obtener_licencia = dependencias.get("obtener_licencia") or obtener_licencia_conducir
        self._obtener_usuario_por_id = dependencias.get("obtener_usuario_por_id") or obtener_usuario_por_id
        self._obtener_roles = dependencias.get("obtener_roles") or obtener_roles
        self._reemplazar_roles = dependencias.get("reemplazar_roles") or reemplazar_roles

    def _configurar_persistencia(self, dependencias):
        self._abrir_conexion = dependencias.get("abrir_conexion") or conexion
        self._bloquear_cuenta_activa = dependencias.get("bloquear_cuenta_activa") or bloquear_cuenta_activa
        self._repositorio = dependencias.get("repositorio_roles") or repositorio

    def listar(self, usuario: dict[str, Any]) -> dict[str, list[str]]:
        """Garantiza Pasajero y devuelve los roles de la cuenta."""
        usuario_id = usuario["google_id"]

        # Recupera el rol para cuentas antiguas que pudieron haberlo desactivado.
        with self._abrir_conexion() as con:
            asegurar_pasajero(con, usuario_id)

        roles = self._obtener_roles(usuario_id)
        return {"roles": sorted(set(roles) | {"pasajero"})}

    def actualizar(self, body: RolesBody, usuario: dict[str, Any]) -> dict[str, list[str]]:
        roles = sorted(set(body.roles) | {"pasajero"})
        if not roles:
            raise ErrorCambioRoles(
                "Tu cuenta debe mantener al menos un rol habilitado."
            )
        self._validar_requisitos_conductor(roles, usuario)
        self._guardar_roles_sin_romper_reservas(roles, usuario["google_id"])
        return {"roles": roles}

    def _validar_requisitos_conductor(self, roles, usuario):
        if "conductor" not in roles:
            return
        usuario_id = usuario["google_id"]
        if not self._conductor_habilitado(usuario_id):
            raise ErrorCambioRoles(
                "Antes de activar el rol conductor, subí una licencia vigente y completá su validación."
            )
        licencia = self._obtener_licencia(usuario_id)
        perfil = self._obtener_perfil_para_activar(usuario_id, usuario)
        if not self._perfil_completo(perfil):
            raise ErrorCambioRoles(
                "Para activar el rol Conductor, completá el 100% de tu perfil: nombre, foto de perfil, teléfono, ciudad y sobre mí."
            )
        if not self._nombre_coincide(perfil, licencia):
            raise ErrorCambioRoles(
                "El nombre completo de tu perfil debe coincidir con el de tu licencia de conducir para activar el rol conductor."
            )

    def _obtener_perfil_para_activar(self, usuario_id, usuario):
        """Usa el perfil completo del usuario o lo recupera desde Identidad."""
        campos = ("nombre", "foto", "telefono", "ciudad", "bio")
        if all(campo in usuario for campo in campos):
            return usuario
        return self._obtener_usuario_por_id(usuario_id)

    @staticmethod
    def _perfil_completo(usuario):
        """Aplica exactamente los cinco campos del indicador de PantallaPerfil."""
        if not usuario:
            return False
        return bool(
            str(usuario.get("nombre") or "").strip()
            and usuario.get("foto")
            and str(usuario.get("telefono") or "").strip()
            and str(usuario.get("ciudad") or "").strip()
            and str(usuario.get("bio") or "").strip()
        )

    def _nombre_coincide(self, usuario, licencia):
        nombre_licencia = licencia.get("nombre_completo") if licencia else None
        return bool(
            licencia and self._nombres_coinciden(
                usuario.get("nombre", ""), nombre_licencia,
            )
        )

    def _guardar_roles_sin_romper_reservas(self, roles, usuario_id):
        with self._abrir_conexion() as con:
            self._bloquear_cuenta_activa(con, usuario_id)
            self._validar_dependencias_activas(con, roles, usuario_id)
            self._reemplazar_roles(con, usuario_id, roles)

    def _validar_dependencias_activas(self, con, roles, usuario_id):
        # Solo se bloquea la desactivación de Conductor por viajes asociados.
        if "conductor" not in roles:
            contador = getattr(
                self._repositorio,
                "contar_viajes_registrados",
                None,
            )

            if callable(contador):
                cantidad_viajes = int(contador(con, usuario_id))
            else:
                cantidad_viajes = int(
                    bool(self._repositorio.tiene_viajes_registrados(con, usuario_id))
                )

            if cantidad_viajes > 0:
                raise ErrorCambioRoles(
                    "No podés quitar el rol conductor mientras tengas viajes registrados.",
                    codigo="viajes_asociados",
                    cantidad=cantidad_viajes,
                )


def listar_roles(usuario: dict[str, Any]) -> dict[str, list[str]]:
    """Fachada compatible para los consumidores históricos."""
    return GestorRolesViaje().listar(usuario)


def actualizar_roles(body: RolesBody, usuario: dict[str, Any]) -> dict[str, list[str]]:
    """Fachada compatible para los consumidores históricos."""
    return GestorRolesViaje().actualizar(body, usuario)
