# Archivo: backend/test_social_persistencia_compatibilidad.py
"""Verifica las fachadas históricas de persistencia de Social."""

import modulos.social.persistencia.amistades as compatibilidad_amistades
import modulos.social.persistencia.bloqueos as compatibilidad_bloqueos
import modulos.social.persistencia.perfiles_publicos as compatibilidad_perfiles
from modulos.social.persistencia import amistades, bloqueos, perfiles_publicos


def test_fachadas_historicas_reexportan_la_persistencia_canonica() -> None:
    assert compatibilidad_amistades.SQL_AMIGOS is amistades.SQL_AMIGOS
    assert compatibilidad_amistades.SQL_SOLICITUDES is amistades.SQL_SOLICITUDES
    assert compatibilidad_amistades.listar_amigos is amistades.listar_amigos
    assert compatibilidad_amistades.listar_solicitudes is amistades.listar_solicitudes
    assert compatibilidad_amistades.aceptar_solicitud is amistades.aceptar_solicitud
    assert compatibilidad_amistades.obtener_invitacion is amistades.obtener_invitacion
    assert compatibilidad_amistades.aceptar_invitacion is amistades.aceptar_invitacion
    assert compatibilidad_amistades.son_amigos is amistades.son_amigos

    assert compatibilidad_bloqueos.obtener_usuario is bloqueos.obtener_usuario
    assert compatibilidad_bloqueos.existe_bloqueo is bloqueos.existe_bloqueo
    assert compatibilidad_bloqueos.bloqueo_mutuo is bloqueos.bloqueo_mutuo
    assert compatibilidad_bloqueos.insertar_bloqueo is bloqueos.insertar_bloqueo
    assert compatibilidad_bloqueos.eliminar_bloqueo is bloqueos.eliminar_bloqueo

    assert compatibilidad_perfiles.obtener_persona is perfiles_publicos.obtener_persona
    assert compatibilidad_perfiles.tiene_bloqueo is perfiles_publicos.tiene_bloqueo
    assert compatibilidad_perfiles.tiene_viajes_publicados is perfiles_publicos.tiene_viajes_publicados
    assert compatibilidad_perfiles.comparte_actividad is perfiles_publicos.comparte_actividad
    assert compatibilidad_perfiles.obtener_roles is perfiles_publicos.obtener_roles
    assert compatibilidad_perfiles.conductor_verificado is perfiles_publicos.conductor_verificado
    assert compatibilidad_perfiles.contar_viajes_finalizados is perfiles_publicos.contar_viajes_finalizados
    assert compatibilidad_perfiles.obtener_valoracion is perfiles_publicos.obtener_valoracion
    assert compatibilidad_perfiles.listar_resenas is perfiles_publicos.listar_resenas
    assert compatibilidad_perfiles.obtener_vehiculo is perfiles_publicos.obtener_vehiculo
