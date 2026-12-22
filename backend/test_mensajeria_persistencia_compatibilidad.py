# Archivo: backend/test_mensajeria_persistencia_compatibilidad.py
"""Verifica compatibilidad de las fachadas de persistencia de Mensajería."""

from modulos.mensajeria import repositorio_ubicaciones as compatibilidad_ubicaciones
import modulos.mensajeria.persistencia.adjuntos as compatibilidad_adjuntos
import modulos.mensajeria.persistencia.conversaciones as compatibilidad_conversaciones
import modulos.mensajeria.persistencia.mensajes as compatibilidad_mensajes
from modulos.mensajeria.persistencia.esquema import (
    SQL_CREAR_INDICE_UBICACION_CHAT,
    SQL_CREAR_MENSAJES_UBICACION_CHAT,
    SQL_CREAR_SESIONES_UBICACION_CHAT,
)
from modulos.mensajeria.persistencia import (
    adjuntos,
    conversaciones,
    mensajes,
    ubicaciones,
)


def test_fachadas_historicas_reexportan_la_persistencia_canonica() -> None:
    assert compatibilidad_adjuntos.obtener_conversacion is adjuntos.obtener_conversacion
    assert compatibilidad_adjuntos.insertar_mensaje is adjuntos.insertar_mensaje
    assert compatibilidad_adjuntos.obtener_mensaje is adjuntos.obtener_mensaje
    assert compatibilidad_adjuntos.existe_reporte is adjuntos.existe_reporte
    assert compatibilidad_adjuntos.insertar_reporte is adjuntos.insertar_reporte

    assert compatibilidad_conversaciones.TABLAS_CHAT is conversaciones.TABLAS_CHAT
    assert compatibilidad_conversaciones.buscar_participantes is conversaciones.buscar_participantes
    assert compatibilidad_conversaciones.listar_conversaciones is conversaciones.listar_conversaciones
    assert compatibilidad_conversaciones.listar_no_leidos is conversaciones.listar_no_leidos
    assert compatibilidad_conversaciones.listar_pagina_mensajes is conversaciones.listar_pagina_mensajes
    assert compatibilidad_conversaciones.marcar_mensajes_leidos is conversaciones.marcar_mensajes_leidos
    assert compatibilidad_conversaciones.marcar_notificaciones_leidas is conversaciones.marcar_notificaciones_leidas

    assert compatibilidad_mensajes.TABLAS is mensajes.TABLAS
    assert compatibilidad_mensajes.buscar_reintento is mensajes.buscar_reintento
    assert compatibilidad_mensajes.insertar_mensaje is mensajes.insertar_mensaje
    assert compatibilidad_mensajes.marcar_entregado is mensajes.marcar_entregado
    assert compatibilidad_mensajes.obtener_conversacion_de_mensaje is mensajes.obtener_conversacion_de_mensaje

    assert compatibilidad_ubicaciones.TABLAS_MENSAJES is ubicaciones.TABLAS_MENSAJES
    assert compatibilidad_ubicaciones.SQL_CREAR_SESIONES is SQL_CREAR_SESIONES_UBICACION_CHAT
    assert compatibilidad_ubicaciones.SQL_CREAR_INDICE is SQL_CREAR_INDICE_UBICACION_CHAT
    assert compatibilidad_ubicaciones.SQL_CREAR_MENSAJES is SQL_CREAR_MENSAJES_UBICACION_CHAT
    assert compatibilidad_ubicaciones.inicializar is ubicaciones.inicializar
    assert compatibilidad_ubicaciones.insertar_sesion is ubicaciones.insertar_sesion
    assert compatibilidad_ubicaciones.obtener_sesion is ubicaciones.obtener_sesion
    assert compatibilidad_ubicaciones.buscar_sesion_activa is ubicaciones.buscar_sesion_activa
    assert compatibilidad_ubicaciones.actualizar_coordenadas is ubicaciones.actualizar_coordenadas
    assert compatibilidad_ubicaciones.actualizar_estado_sesion is ubicaciones.actualizar_estado_sesion
    assert compatibilidad_ubicaciones.listar_mensajes_live is ubicaciones.listar_mensajes_live
    assert compatibilidad_ubicaciones.listar_sesiones_vencidas is ubicaciones.listar_sesiones_vencidas
    assert compatibilidad_ubicaciones.purgar_coordenadas is ubicaciones.purgar_coordenadas
