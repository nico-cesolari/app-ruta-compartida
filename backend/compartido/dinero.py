# Archivo: backend/compartido/dinero.py
"""Fachada de compatibilidad para conversión monetaria.

Las reglas de conversión y formato viven en ``compartido.moneda``. Los importes
históricos deben convertirse indicando su código ISO guardado; las filas
anteriores al snapshot de moneda se interpretan como ARS. Cambiar
``MONEDA_CODIGO_ACTIVA`` afecta operaciones nuevas, no convierte saldos ni
reescribe monedas históricas. No se realiza conversión FX automática.
"""
from __future__ import annotations

from decimal import Decimal

from compartido.moneda import obtener_adaptador


def a_centavos(
    valor: object, *, permitir_negativo: bool = False, codigo: str | None = None,
) -> int:
    """Convierte unidades mayores de la moneda indicada a subunidades enteras."""
    return obtener_adaptador(codigo).a_unidades_menores(
        valor, permitir_negativo=permitir_negativo
    )


def _entero_centavos(valor: object) -> int:
    """Valida centavos enteros, sin truncar decimales."""
    return _validar_centavos(valor)


def _validar_centavos(valor: object) -> int:
    from decimal import InvalidOperation

    try:
        decimal = Decimal(str(valor))
    except (InvalidOperation, TypeError, ValueError) as error:
        raise ValueError("Los centavos deben ser un entero válido.") from error
    if not decimal.is_finite() or decimal != decimal.to_integral_value():
        raise ValueError("Los centavos deben ser un entero válido.")
    entero = int(decimal)
    if entero < 0:
        raise ValueError("Los centavos no pueden ser negativos.")
    return entero


def desde_centavos(centavos: object, *, codigo: str | None = None) -> float:
    """Devuelve unidades mayores de la moneda indicada, conservando compatibilidad de API."""
    return float(obtener_adaptador(codigo).desde_unidades_menores(_entero_centavos(centavos)))


def formatear_importe(
    centavos: object, *, incluir_codigo: bool = False, codigo: str | None = None,
) -> str:
    """Formatea un importe persistido en subunidades de la moneda indicada."""
    adaptador = obtener_adaptador(codigo)
    importe = adaptador.desde_unidades_menores(_entero_centavos(centavos))
    return adaptador.formatear(importe, incluir_codigo=incluir_codigo)


def centavos_o_legacy(
    centavos: object | None, importe_legacy: object, *, codigo: str | None = None,
) -> int:
    """Prefiere subunidades canónicas y conserva filas heredadas de la moneda indicada."""
    if centavos is not None:
        try:
            return _entero_centavos(centavos)
        except ValueError:
            pass
    return a_centavos(importe_legacy or 0, codigo=codigo)


def formatear_para_proveedor(
    centavos: object, *, codigo: str | None = None,
) -> float:
    """Serializa subunidades de la moneda indicada para el proveedor de pagos."""
    return desde_centavos(centavos, codigo=codigo)
