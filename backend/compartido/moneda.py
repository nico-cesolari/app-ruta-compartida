# Archivo: backend/compartido/moneda.py
"""Adaptadores de moneda para importes de negocio.

ARS está registrado como adapter predeterminado. Se pueden registrar adapters
adicionales y seleccionar uno mediante ``MONEDA_CODIGO_ACTIVA``. Los casos de
uso delegan conversiones, precisión y presentación en este contrato.

Cambiar el adapter activo solo afecta operaciones nuevas. Los importes
históricos deben usar el código ISO persistido junto a cada operación; no se
realiza conversión FX automática ni se reinterpretan saldos anteriores.
"""
from __future__ import annotations

import os
import re

from dataclasses import dataclass
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Protocol


class AdaptadorMoneda(Protocol):
    """Contrato de conversión y presentación de una moneda."""

    codigo: str
    nombre: str
    simbolo: str
    decimales: int

    def a_unidades_menores(self, importe: object, *, permitir_negativo: bool = False) -> int:
        """Convierte unidades mayores a subunidades enteras."""

    def desde_unidades_menores(self, importe: object) -> Decimal:
        """Convierte subunidades a un Decimal en unidades mayores."""

    def formatear(self, importe: object, *, incluir_codigo: bool = False) -> str:
        """Presenta el importe usando las convenciones de la moneda."""


@dataclass(frozen=True)
class AdaptadorPesoArgentino:
    """Implementación ARS: pesos, centavos y formato regional argentino."""

    codigo: str = "ARS"
    nombre: str = "Peso argentino"
    simbolo: str = "$"
    decimales: int = 2

    def a_unidades_menores(self, importe: object, *, permitir_negativo: bool = False) -> int:
        try:
            valor = Decimal(str(importe))
        except (InvalidOperation, TypeError, ValueError) as error:
            raise ValueError("El importe debe ser un número decimal válido.") from error
        if not valor.is_finite():
            raise ValueError("El importe debe ser finito.")
        if valor < 0 and not permitir_negativo:
            raise ValueError("El importe no puede ser negativo.")
        cuantizador = Decimal(1).scaleb(-self.decimales)
        redondeado = valor.quantize(cuantizador, rounding=ROUND_HALF_UP)
        return int((redondeado * (10 ** self.decimales)).to_integral_value(rounding=ROUND_HALF_UP))

    def desde_unidades_menores(self, importe: object) -> Decimal:
        try:
            valor = Decimal(str(importe))
        except (InvalidOperation, TypeError, ValueError) as error:
            raise ValueError("Las unidades menores deben ser un entero válido.") from error
        if not valor.is_finite() or valor != valor.to_integral_value():
            raise ValueError("Las unidades menores deben ser un entero válido.")
        if valor < 0:
            raise ValueError("Las unidades menores no pueden ser negativas.")
        return valor / (10 ** self.decimales)

    def formatear(self, importe: object, *, incluir_codigo: bool = False) -> str:
        try:
            valor = Decimal(str(importe))
        except (InvalidOperation, TypeError, ValueError) as error:
            raise ValueError("El importe debe ser un número decimal válido.") from error
        if not valor.is_finite():
            raise ValueError("El importe debe ser finito.")
        cuantizador = Decimal(1).scaleb(-self.decimales)
        valor = valor.quantize(cuantizador, rounding=ROUND_HALF_UP)
        signo = "-" if valor < 0 else ""
        partes = f"{abs(valor):,.{self.decimales}f}"
        partes = partes.replace(",", "_").replace(".", ",").replace("_", ".")
        codigo = f" {self.codigo}" if incluir_codigo else ""
        return f"{signo}{self.simbolo} {partes}{codigo}"


_ADAPTADORES: dict[str, AdaptadorMoneda] = {
    "ARS": AdaptadorPesoArgentino(),
}
_MONEDA_ACTIVA = "ARS"


def registrar_adaptador(adaptador: AdaptadorMoneda) -> None:
    """Registra una implementación completa para un código ISO de tres letras."""
    try:
        codigo = str(adaptador.codigo).strip().upper()
        decimales = adaptador.decimales
    except AttributeError as error:
        raise ValueError("El adapter debe declarar código y precisión monetaria.") from error

    if not re.fullmatch(r"[A-Z]{3}", codigo):
        raise ValueError("El código de moneda debe usar tres letras ASCII ISO 4217.")
    if type(decimales) is not int or not 0 <= decimales <= 4:
        raise ValueError("La precisión monetaria debe ser un entero entre 0 y 4.")
    for metodo in (
        "a_unidades_menores", "desde_unidades_menores", "formatear",
    ):
        if not callable(getattr(adaptador, metodo, None)):
            raise ValueError(f"El adapter debe implementar {metodo}().")

    _ADAPTADORES[codigo] = adaptador


def _codigo_moneda_activa() -> str:
    """Lee la moneda activa de entorno en cada consulta, con ARS por defecto."""
    return (os.getenv("MONEDA_CODIGO_ACTIVA") or _MONEDA_ACTIVA).strip().upper()


def obtener_adaptador(codigo: str | None = None) -> AdaptadorMoneda:
    """Obtiene el adapter explícito o el configurado; no realiza conversiones FX."""
    clave = (codigo or _codigo_moneda_activa()).strip().upper()
    try:
        return _ADAPTADORES[clave]
    except KeyError as error:
        raise ValueError(f"No hay un adaptador registrado para {clave}.") from error


def moneda_activa() -> str:
    """Devuelve el código ISO configurado para nuevas operaciones."""
    return _codigo_moneda_activa()


def validar_moneda_activa() -> AdaptadorMoneda:
    """Valida al arrancar que la moneda para nuevas operaciones tenga adapter."""
    codigo = moneda_activa()
    try:
        return obtener_adaptador(codigo)
    except ValueError as error:
        raise RuntimeError(
            f"MONEDA_CODIGO_ACTIVA={codigo} no tiene un adapter registrado. "
            "Registrá y probá el adapter antes de activar esa moneda."
        ) from error
