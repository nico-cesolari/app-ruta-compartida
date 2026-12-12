# Archivo: backend/modulos/soporte/persistencia/__init__.py
"""Capa de persistencia del dominio Soporte.

Las consultas y escrituras se organizan por capacidad. Los casos de uso
administran las transacciones mediante compartido.persistencia.
"""
__all__ = [
    "actividad",
    "actividad_panel",
    "calificaciones",
    "catalogos_panel",
    "moderacion",
    "reservas_panel",
    "resumen",
    "tickets",
    "usuarios_panel",
    "viajes_panel",
    "esquema",
]
