# Archivo: backend/modulos/viajes/persistencia/__init__.py
"""Acceso a datos propio del dominio Viajes.

Cada módulo concentra consultas y escrituras de un agregado o flujo de datos.
Las transacciones se reciben desde los casos de uso y se administran mediante
compartido.persistencia.
"""
__all__ = [
    "actividades_usuario",
    "asientos",
    "busqueda_viajes",
    "calificaciones",
    "cobros",
    "estado_viaje",
    "eventos",
    "enlaces_compartidos",
    "gestion_asientos",
    "paradas",
    "pasajeros",
    "pasajeros_guardados",
    "publicacion",
    "roles_viaje",
    "seguimiento",
    "solicitudes",
    "solicitudes_creacion",
    "viajes",
]
