# Archivo: backend/modulos/identidad/politicas/roles.py
"""Políticas puras para evaluar el acceso a roles de cuenta."""
from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass

from modulos.identidad.errores import ErrorAccesoIdentidad


@dataclass(frozen=True)
class ContextoRol:
    """Datos ya resueltos por aplicación y persistencia para evaluar un rol."""

    rol: str
    habilitado: bool
    licencia_vigente: bool = True
    perfil_conductor_completo: bool = True


class PoliticaRol(ABC):
    """Contrato polimórfico de una política de acceso."""

    @abstractmethod
    def validar(self, contexto: ContextoRol) -> None:
        raise NotImplementedError


class PoliticaConductor(PoliticaRol):
    """El conductor necesita licencia vigente, vehículo y rol habilitado."""

    def validar(self, contexto: ContextoRol) -> None:
        # RN-003: El rol conductor solo puede operar con una licencia validada y vigente.
        if not contexto.licencia_vigente:
            raise ErrorAccesoIdentidad(
                "Para usar las funciones de conductor necesitás una licencia validada y vigente."
            )
        # RN-003: Para habilitar las funciones de conductor debe estar completo el perfil del vehículo.
        if not contexto.perfil_conductor_completo:
            raise ErrorAccesoIdentidad(
                "Completá los datos básicos del vehículo antes de usar las funciones de conductor."
            )
        _exigir_rol(contexto)


class PoliticaRolComun(PoliticaRol):
    """Política para roles que no requieren documentación adicional."""

    def validar(self, contexto: ContextoRol) -> None:
        _exigir_rol(contexto)


def _exigir_rol(contexto: ContextoRol) -> None:
    # RN-003: La operación requiere que el usuario tenga habilitado el rol solicitado.
    if not contexto.habilitado:
        raise ErrorAccesoIdentidad(
            f"Necesitás habilitar el rol '{contexto.rol}' para realizar esta acción."
        )


_POLITICAS: dict[str, PoliticaRol] = {"conductor": PoliticaConductor()}
_POLITICA_GENERAL = PoliticaRolComun()


def seleccionar_politica(rol: str) -> PoliticaRol:
    """Selecciona el comportamiento concreto sin condicionales en los casos de uso."""
    return _POLITICAS.get(rol, _POLITICA_GENERAL)
