# Archivo: backend/modulos/pagos/persistencia/__init__.py
"""Persistencia propia del dominio Pagos.

Las operaciones de este paquete trabajan con las conexiones administradas por
compartido.persistencia y no conocen rutas HTTP ni proveedores externos.
"""
__all__ = ["cobros_viaje", "metodos_pago", "paquetes", "reintegros"]
