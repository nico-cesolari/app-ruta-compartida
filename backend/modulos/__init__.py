# Archivo: backend/modulos/__init__.py
# Responsabilidad: Implementa responsabilidad backend « init ».
# Diseño de sistemas: Separación modular de FastAPI.
# Principio SOLID: SRP: mantener separables rutas, reglas y persistencia.
# @ruta-compartida-doc:v1:start
# @ruta-compartida-doc:v1:end
"""Módulos de composición de la API de Ruta Compartida.

Cada módulo comparte el mismo proceso y la misma base de datos. No se despliega
un servicio por módulo: la aplicación ASGI se compone en backend/app.py.
"""
