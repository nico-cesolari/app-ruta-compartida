# Archivo: backend/test_viajes_persistencia_compatibilidad.py
"""Verifica que las ubicaciones históricas de Viajes sigan siendo compatibles."""

from modulos.viajes import repositorio_solicitudes_creacion
import modulos.viajes.persistencia.actividades_usuario as repositorio_actividades_usuario
import modulos.viajes.persistencia.asientos as repositorio_asientos
import modulos.viajes.persistencia.busqueda_viajes as repositorio_busqueda_viajes
import modulos.viajes.persistencia.calificaciones as repositorio_calificaciones
import modulos.viajes.persistencia.cobros as repositorio_cobros
import modulos.viajes.persistencia.estado_viaje as repositorio_estado_viaje
import modulos.viajes.persistencia.eventos as repositorio_eventos
import modulos.viajes.persistencia.gestion_asientos as repositorio_gestion_asientos
import modulos.viajes.persistencia.paradas as repositorio_paradas
import modulos.viajes.persistencia.pasajeros as repositorio_pasajeros
import modulos.viajes.persistencia.pasajeros_guardados as repositorio_pasajeros_guardados
import modulos.viajes.persistencia.publicacion as repositorio_publicacion
import modulos.viajes.persistencia.roles_viaje as repositorio_roles_viaje
import modulos.viajes.persistencia.seguimiento as repositorio_seguimiento
import modulos.viajes.persistencia.solicitudes as repositorio_solicitudes
import modulos.viajes.persistencia.viajes as repositorio_viajes
from modulos.viajes.persistencia import (
    actividades_usuario,
    asientos,
    busqueda_viajes,
    calificaciones,
    cobros,
    estado_viaje,
    eventos,
    gestion_asientos,
    paradas,
    pasajeros,
    pasajeros_guardados,
    publicacion,
    roles_viaje,
    seguimiento,
    solicitudes,
    solicitudes_creacion,
    viajes,
)


def test_fachadas_historicas_reexportan_la_persistencia_canonica() -> None:
    assert repositorio_actividades_usuario.insertar_actividad_usuario is actividades_usuario.insertar_actividad_usuario
    assert repositorio_asientos.obtener_metadatos is asientos.obtener_metadatos
    assert repositorio_busqueda_viajes.buscar_viajes is busqueda_viajes.buscar_viajes
    assert repositorio_calificaciones.calificaciones_pendientes is calificaciones.calificaciones_pendientes
    assert repositorio_cobros.obtener_viaje_para_cobro is cobros.obtener_viaje_para_cobro
    assert repositorio_estado_viaje.actualizar_estado is estado_viaje.actualizar_estado
    assert repositorio_eventos.listar_eventos is eventos.listar_eventos
    assert repositorio_gestion_asientos.guardar_estado_asientos is gestion_asientos.guardar_estado_asientos
    assert repositorio_paradas.listar_paradas is paradas.listar_paradas
    assert repositorio_pasajeros.existe_amistad is pasajeros.existe_amistad
    assert repositorio_pasajeros_guardados.listar_pasajeros is pasajeros_guardados.listar_pasajeros
    assert repositorio_publicacion.insertar_viaje is publicacion.insertar_viaje
    assert repositorio_roles_viaje.tiene_viajes_registrados is roles_viaje.tiene_viajes_registrados
    assert repositorio_seguimiento.iniciar_seguimiento is seguimiento.iniciar_seguimiento
    assert repositorio_solicitudes.actualizar_estado is solicitudes.actualizar_estado
    assert repositorio_solicitudes.registrar_asientos_activos is solicitudes.registrar_asientos_activos
    assert repositorio_solicitudes.reemplazar_asientos_activos is solicitudes.reemplazar_asientos_activos
    assert repositorio_solicitudes.liberar_asientos_activos is solicitudes.liberar_asientos_activos
    assert repositorio_solicitudes.limpiar_asientos_activos_viaje is solicitudes.limpiar_asientos_activos_viaje
    assert repositorio_solicitudes_creacion.insertar_solicitud is solicitudes_creacion.insertar_solicitud
    assert repositorio_viajes.obtener_detalle_viaje is viajes.obtener_detalle_viaje
