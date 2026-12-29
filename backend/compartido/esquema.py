# Archivo: backend/compartido/esquema.py
"""Orquestación del esquema: aplica migraciones de todos los módulos en orden estable."""
from __future__ import annotations

from collections.abc import Callable
from modulos.mochileros.persistencia.esquema import crear_tablas_mochileros
# Este archivo es la raíz de composición del bootstrap, no el propietario del DDL.
from modulos.identidad.persistencia.esquema import crear_tablas_base, crear_tablas_conductor
from modulos.pagos.persistencia.esquema import (
    crear_tablas_pagos,
    crear_tablas_confirmaciones_cobro,
)
from modulos.viajes.persistencia.esquema import (
    crear_tablas_viajes, crear_tablas_calificaciones,
    crear_tablas_solicitudes_viaje, crear_tablas_pasajeros_guardados,
)
from modulos.mensajeria.persistencia.esquema import crear_tablas_mensajeria
from modulos.notificaciones.persistencia.esquema import crear_tablas_notificaciones, crear_tablas_push
from modulos.social.persistencia.esquema import crear_tablas_social
from compartido.migraciones import aplicar_migraciones
from compartido.persistencia import bloquear_recurso


def inicializar_esquema(conexion_factory: Callable):
    """Ejecuta las migraciones dentro de una sola transacción/conexión."""
    with conexion_factory() as con:
        # Serializa el bootstrap entre procesos/réplicas durante toda la transacción.
        bloquear_recurso(con, "ruta-compartida:bootstrap-esquema")
        crear_tablas_base(con)
        crear_tablas_pagos(con)
        crear_tablas_conductor(con)
        crear_tablas_viajes(con)
        crear_tablas_pasajeros_guardados(con)
        crear_tablas_solicitudes_viaje(con)
        # Pagos crea confirmaciones cuando ya existen viajes y solicitudes.
        crear_tablas_confirmaciones_cobro(con)
        # Social crea las conversaciones de amistad que Mensajería referencia.
        crear_tablas_social(con)
        crear_tablas_mensajeria(con)
        crear_tablas_notificaciones(con)
        crear_tablas_push(con)
        crear_tablas_calificaciones(con)
        crear_tablas_mochileros(con)
        # Las transformaciones de datos son versionadas y quedan registradas.
        aplicar_migraciones(con)
