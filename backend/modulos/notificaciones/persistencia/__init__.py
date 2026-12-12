# Archivo: backend/modulos/notificaciones/persistencia/__init__.py
"""Persistencia del dominio Notificaciones.

La bandeja y la outbox durable comparten transacciones de negocio, pero
mantienen responsabilidades de almacenamiento separadas.
"""
__all__ = ["bandeja", "outbox"]
