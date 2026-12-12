# Archivo: backend/modulos/identidad/politicas/licencias.py
"""Reglas de evaluación del resultado asistido de una licencia de conducir."""
from __future__ import annotations

import math
from collections.abc import Mapping
from datetime import date
from typing import Any

from modulos.identidad.normalizacion import clave_nombre_legal


def evaluar_analisis_licencia(
    analisis: Mapping[str, Any], hoy: date | None = None
) -> dict[str, str | None]:
    """Convierte la salida del proveedor en una decisión de dominio segura."""
    fecha_actual = hoy or date.today()
    confianza = _confianza_suficiente(analisis.get("confianza"))
    vencimiento = _normalizar_vencimiento(analisis.get("fecha_vencimiento"))
    nombre = _normalizar_nombre(analisis.get("nombre_completo"))
    estado, motivo = _determinar_estado(analisis, confianza, vencimiento, nombre, fecha_actual)
    return {
        "estado": estado,
        "vencimiento": vencimiento.isoformat() if vencimiento else None,
        "nombre_completo": nombre,
        "motivo": motivo,
    }


def _confianza_suficiente(valor: Any) -> bool:
    """Acepta únicamente puntuaciones numéricas finitas dentro del rango contractual."""
    if isinstance(valor, bool):
        return False
    try:
        confianza = float(valor)
    except (TypeError, ValueError):
        return False
    return math.isfinite(confianza) and 0.80 <= confianza <= 1.0


def _normalizar_vencimiento(valor: Any) -> date | None:
    """Interpreta una fecha ISO válida sin propagar errores del proveedor."""
    if not isinstance(valor, str):
        return None
    try:
        return date.fromisoformat(valor)
    except ValueError:
        return None


def _normalizar_nombre(valor: Any) -> str | None:
    """Exige que el análisis incluya al menos nombre y apellido reconocibles."""
    if not isinstance(valor, str):
        return None
    nombre = valor.strip()
    return nombre if len(clave_nombre_legal(nombre)) >= 2 else None


def _determinar_estado(
    analisis: Mapping[str, Any], confianza: bool, vencimiento: date | None,
    nombre: str | None, hoy: date,
) -> tuple[str, str]:
    """Aplica los criterios de legibilidad, identidad y vigencia."""
    if not analisis.get("es_licencia_conducir") or not analisis.get("legible") or not vencimiento or not confianza:
        motivo = analisis.get("motivo") or "No se pudo leer claramente la licencia o su fecha de vencimiento."
        return "rechazada", str(motivo)
    if not nombre:
        return "rechazada", "No pudimos leer el nombre completo de la licencia. Subí una imagen nítida donde se vean el nombre, los apellidos y el vencimiento."
    if vencimiento < hoy:
        return "vencida", "La licencia está vencida. Renovala y subí una imagen nueva."
    return (
        "pendiente",
        "La IA pudo extraer los datos, pero la autenticidad y titularidad requieren revisión humana antes de habilitar el rol conductor.",
    )
