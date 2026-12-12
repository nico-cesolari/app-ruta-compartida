# Archivo: backend/modulos/mensajeria/persistencia/__init__.py
"""Capa de persistencia del dominio Mensajería.

Contiene las operaciones SQL de conversaciones, mensajes, adjuntos y
ubicaciones. El transporte en tiempo real y el almacenamiento de archivos
permanecen en sus adaptadores específicos.
"""
__all__ = [
    "adjuntos",
    "conversaciones",
    "mensajes",
    "ubicaciones",
]
