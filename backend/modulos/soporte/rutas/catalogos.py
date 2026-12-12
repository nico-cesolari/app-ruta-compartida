# Archivo: backend/modulos/soporte/rutas/catalogos.py
"""Fachada de compatibilidad para las consultas operativas del panel."""
from modulos.soporte.base import router
from modulos.soporte.rutas import paquetes as router_paquetes, eventos as router_eventos, licencias as router_licencias, pagos as router_pagos, calificaciones as router_calificaciones

admin_paquetes = router_paquetes.admin_paquetes
admin_eventos = router_eventos.admin_eventos
admin_licencias = router_licencias.admin_licencias
admin_pagos = router_pagos.admin_pagos
admin_calificaciones = router_calificaciones.admin_calificaciones

__all__ = ["router", "admin_paquetes", "admin_eventos", "admin_licencias", "admin_pagos", "admin_calificaciones"]
