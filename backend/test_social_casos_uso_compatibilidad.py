# Archivo: backend/test_social_casos_uso_compatibilidad.py
"""Verifica que los servicios históricos de Social deleguen en casos de uso."""

import modulos.social.casos_uso.amistades as compatibilidad_amistades
import modulos.social.casos_uso.bloqueos as compatibilidad_bloqueos
import modulos.social.casos_uso.conversaciones_amigos as compatibilidad_conversaciones
import modulos.social.casos_uso.perfiles_publicos as compatibilidad_perfiles
from modulos.social.casos_uso import (
    amistades,
    bloqueos,
    conversaciones_amigos,
    perfiles_publicos,
)


def test_fachadas_historicas_reexportan_casos_de_uso_canonicos() -> None:
    assert compatibilidad_amistades.ErrorSocial is amistades.ErrorSocial
    assert compatibilidad_amistades.listar_amigos is amistades.listar_amigos
    assert compatibilidad_amistades.listar_solicitudes is amistades.listar_solicitudes
    assert compatibilidad_amistades.aceptar_solicitud is amistades.aceptar_solicitud
    assert compatibilidad_amistades.rechazar_solicitud is amistades.rechazar_solicitud
    assert compatibilidad_amistades.crear_invitacion is amistades.crear_invitacion
    assert compatibilidad_amistades.aceptar_invitacion is amistades.aceptar_invitacion
    assert compatibilidad_amistades.rechazar_invitacion is amistades.rechazar_invitacion

    assert compatibilidad_bloqueos.ErrorBloqueo is bloqueos.ErrorBloqueo
    assert compatibilidad_bloqueos.bloqueo_activo is bloqueos.bloqueo_activo
    assert compatibilidad_bloqueos.estado_bloqueo is bloqueos.estado_bloqueo
    assert compatibilidad_bloqueos.bloquear_usuario is bloqueos.bloquear_usuario
    assert compatibilidad_bloqueos.desbloquear_usuario is bloqueos.desbloquear_usuario

    assert compatibilidad_conversaciones.obtener_o_crear_chat_amigos is conversaciones_amigos.obtener_o_crear_chat_amigos
    assert compatibilidad_conversaciones.son_amigos is conversaciones_amigos.son_amigos

    assert compatibilidad_perfiles.ErrorPerfilPublico is perfiles_publicos.ErrorPerfilPublico
    assert compatibilidad_perfiles.obtener_perfil_publico is perfiles_publicos.obtener_perfil_publico

def test_gestores_de_amistad_componen_el_gestor_de_conversaciones():
    assert isinstance(
        amistades.GestorAmistades()._gestor_conversaciones,
        conversaciones_amigos.GestorConversacionesAmigos,
    )
    assert isinstance(
        amistades.GestorInvitaciones()._gestor_conversaciones,
        conversaciones_amigos.GestorConversacionesAmigos,
    )
