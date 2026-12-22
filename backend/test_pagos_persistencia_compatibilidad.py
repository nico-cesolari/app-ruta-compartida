# Archivo: backend/test_pagos_persistencia_compatibilidad.py
"""Verifica que las fachadas históricas de Pagos mantengan compatibilidad."""

from compartido.persistencia import IntegrityError, conexion
from modulos.pagos import (
    repositorio as fachada,
    repositorio_metodos_pago as compatibilidad_metodos,
    repositorio_paquetes as compatibilidad_paquetes,
)
import modulos.pagos.persistencia.cobros_viaje as compatibilidad_cobros
from modulos.pagos.persistencia import cobros_viaje, metodos_pago, paquetes


def test_fachadas_de_pagos_reexportan_la_persistencia_canonica() -> None:
    assert compatibilidad_cobros.listar_confirmaciones_viaje is cobros_viaje.listar_confirmaciones_viaje
    assert compatibilidad_cobros.insertar_confirmacion is cobros_viaje.insertar_confirmacion
    assert compatibilidad_metodos.listar_metodos_pago is metodos_pago.listar_metodos_pago
    assert compatibilidad_metodos.agregar_metodo_pago is metodos_pago.agregar_metodo_pago
    assert compatibilidad_paquetes.crear_paquete is paquetes.crear_paquete
    assert compatibilidad_paquetes.insertar_paquete is paquetes.insertar_paquete
    assert compatibilidad_paquetes.confirmar_sena_paquete is paquetes.confirmar_sena_paquete
    assert fachada.agregar_metodo_pago is metodos_pago.agregar_metodo_pago
    assert fachada.confirmar_sena_paquete is paquetes.confirmar_sena_paquete
    assert fachada.conexion is conexion
    assert fachada.IntegrityError is IntegrityError
