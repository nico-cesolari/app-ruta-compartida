# Archivo: backend/modulos/identidad/politicas_vehiculos.py
"""Reglas compartidas para normalizar la identificación de vehículos."""
from __future__ import annotations

import re
import unicodedata


_PATRONES_PATENTE = (
    re.compile(r"^[A-Z]{2}\d{3}[A-Z]{2}$"),
    re.compile(r"^[A-Z]{3}\d{3}$"),
)
_MENSAJE_PATENTE_INVALIDA = (
    "Ingresá una patente argentina válida (AB123CD o ABC123)."
)


def normalizar_patente(valor: str) -> str:
    """Devuelve una patente canónica y rechaza formatos no admitidos.

    Se eliminan separadores y espacios para que las escrituras desde HTTP,
    tareas internas o integraciones produzcan exactamente la misma clave.
    """
    if not isinstance(valor, str):
        raise ValueError(_MENSAJE_PATENTE_INVALIDA)

    patente = re.sub(r"[^A-Z0-9]", "", valor.upper())
    if not any(patron.fullmatch(patente) for patron in _PATRONES_PATENTE):
        raise ValueError(_MENSAJE_PATENTE_INVALIDA)
    return patente


# Nombres canónicos de marcas frecuentes. Los alias son ayudas de escritura:
# no se restringen las marcas/modelos personalizados ni los vehículos especiales.
_MARCAS_CANONICAS = {
    "agrale": "Agrale",
    "audi": "Audi",
    "bmw": "BMW",
    "chevrolet": "Chevrolet",
    "citroen": "Citroën",
    "fiat": "Fiat",
    "ford": "Ford",
    "honda": "Honda",
    "hyundai": "Hyundai",
    "iveco": "Iveco",
    "jeep": "Jeep",
    "kia": "Kia",
    "marcopolo": "Marcopolo",
    "mercedes": "Mercedes-Benz",
    "mercedes benz": "Mercedes-Benz",
    "mercedes-benz": "Mercedes-Benz",
    "mini": "MINI",
    "nissan": "Nissan",
    "peugeot": "Peugeot",
    "renault": "Renault",
    "scania": "Scania",
    "toyota": "Toyota",
    "volkswagen": "Volkswagen",
    "vw": "Volkswagen",
    "volvo": "Volvo",
}


def _normalizar_texto_vehiculo(valor: str, campo: str, maximo: int) -> str:
    """Normaliza espacios y Unicode sin alterar nombres de modelos personalizados."""
    if not isinstance(valor, str):
        raise ValueError(f"Indicá {campo}.")
    normalizado = unicodedata.normalize("NFC", " ".join(valor.split()))
    if not normalizado:
        raise ValueError(f"Indicá {campo}.")
    if len(normalizado) > maximo:
        raise ValueError(f"{campo.capitalize()} supera el máximo de {maximo} caracteres.")
    if any(unicodedata.category(caracter).startswith("C") for caracter in normalizado):
        raise ValueError(f"{campo.capitalize()} contiene caracteres no permitidos.")
    return normalizado


def normalizar_marca(valor: str) -> str:
    """Estabiliza marcas frecuentes y conserva marcas no incluidas en las sugerencias."""
    marca = _normalizar_texto_vehiculo(valor, "la marca del vehículo", 60)
    clave = "".join(
        caracter for caracter in unicodedata.normalize("NFKD", marca.casefold())
        if not unicodedata.combining(caracter)
    )
    return _MARCAS_CANONICAS.get(clave, marca)


def normalizar_modelo(valor: str) -> str:
    """Normaliza un modelo sin forzar un catálogo cerrado."""
    return _normalizar_texto_vehiculo(valor, "el modelo del vehículo", 80)
