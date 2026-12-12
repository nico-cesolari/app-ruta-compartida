# Archivo: backend/test_apis_publicas_contratos.py
"""Verifica que las APIs de dominio publiquen todos sus símbolos declarados."""

from __future__ import annotations

from importlib import import_module


MODULOS_API = (
    "modulos.historial.api",
    "modulos.identidad.api",
    "modulos.viajes.api",
    "modulos.pagos.api",
    "modulos.mensajeria.api",
    "modulos.social.api",
    "modulos.soporte.api",
    "modulos.notificaciones.api",
)


def test_todos_los_simbolos_declarados_en_all_existen() -> None:
    """Evita contratos públicos que anuncien nombres no importados ni definidos."""
    errores = []
    for nombre_modulo in MODULOS_API:
        modulo = import_module(nombre_modulo)
        declarados = getattr(modulo, "__all__", ())
        for nombre in declarados:
            if not hasattr(modulo, nombre):
                errores.append(f"{nombre_modulo}.{nombre}")

    assert not errores, (
        "Las APIs declaran símbolos públicos inexistentes: " + ", ".join(errores)
    )
