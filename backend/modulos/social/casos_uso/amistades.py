# Archivo: backend/modulos/social/casos_uso/amistades.py
"""Casos de uso de amistades e invitaciones."""
from __future__ import annotations

import secrets
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

from compartido.persistencia import bloquear_recurso, conexion
from modulos.notificaciones.api import notificar
from modulos.social.casos_uso.conversaciones_amigos import GestorConversacionesAmigos
from modulos.social.persistencia import amistades as repositorio
from modulos.viajes.api import ahora_iso
from modulos.identidad.api import presentar_foto_id


class ErrorSocial(Exception):
    """Error de negocio de amistades e invitaciones."""

    def __init__(self, codigo: int, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje


def listar_amigos(usuario: dict[str, Any]) -> dict[str, list[dict[str, Any]]]:
    """Fachada compatible de consulta de amistades."""
    return GestorAmistades().listar_amigos(usuario)

def listar_solicitudes(usuario: dict[str, Any]) -> dict[str, list[dict[str, Any]]]:
    """Fachada compatible de consulta de solicitudes recibidas."""
    return GestorAmistades().listar_solicitudes(usuario)

def aceptar_solicitud(solicitud_id: str, usuario: dict[str, Any]) -> dict[str, bool]:
    """Fachada compatible de aceptación de una solicitud."""
    return GestorAmistades().aceptar_solicitud(solicitud_id, usuario)

def _validar_solicitud_recibida(fila, usuario_id: str) -> None:
    if not fila:
        raise ErrorSocial(404, "La solicitud ya no existe o fue respondida.")
    # RN-074: Una persona no puede aceptar ni rechazar una solicitud de amistad que ella misma envió.
    if fila["solicitante_id"] == usuario_id:
        raise ErrorSocial(403, "No podés aceptar una solicitud que enviaste.")


def _notificar_solicitud_aceptada(con, usuario, otro: str, notificar_usuario=None) -> None:
    enviar = notificar if notificar_usuario is None else notificar_usuario
    nombre = usuario.get("nombre") or "Una persona"
    enviar(
        con, otro, "solicitud_amistad_aceptada", "Solicitud aceptada",
        f"{nombre} aceptó tu solicitud de amistad.", "amigo", usuario["google_id"],
    )


def rechazar_solicitud(solicitud_id: str, usuario: dict[str, Any]) -> dict[str, bool]:
    """Fachada compatible de rechazo de una solicitud."""
    return GestorAmistades().rechazar_solicitud(solicitud_id, usuario)

def _validar_rechazo_solicitud(fila, usuario_id: str) -> None:
    if not fila:
        raise ErrorSocial(404, "La solicitud ya no existe o fue respondida.")
    # RN-074: Una persona no puede aceptar ni rechazar una solicitud de amistad que ella misma envió.
    if fila["solicitante_id"] == usuario_id:
        raise ErrorSocial(403, "No podés rechazar una solicitud que enviaste.")


def ver_invitacion(codigo: str, usuario: dict[str, Any]) -> dict[str, Any]:
    """Fachada compatible de consulta de invitaciones."""
    return GestorInvitaciones().ver(codigo, usuario)

def _estado_invitacion(fila, usuario_id: str, reloj=None) -> str:
    ahora = ahora_iso if reloj is None else reloj
    if not fila:
        raise ErrorSocial(404, "El enlace de invitación no es válido.")
    # RN-074: No se puede utilizar ni responder una invitación de amistad propia.
    if fila["creador_id"] == usuario_id:
        raise ErrorSocial(400, "Este es tu propio enlace de invitación.")
    # RN-074: Una invitación ya utilizada por otra cuenta no puede volver a asignarse.
    if fila["usado_por"] and fila["usado_por"] != usuario_id:
        raise ErrorSocial(409, "Este enlace ya fue utilizado.")
    # RN-074: Una invitación que el usuario ya rechazó no puede aceptarse después.
    if fila["rechazado_por"] == usuario_id:
        return "rechazada"
    if fila["usado_por"] == usuario_id:
        return "aceptada"
    # RN-074: Una invitación rechazada no puede ser aceptada posteriormente.
    if fila["rechazado_por"]:
        return "rechazada"
    # RN-074: Una invitación deja de estar disponible cuando alcanza su fecha de vencimiento.
    return "vencida" if fila["expira"] <= ahora() else "pendiente"


def _presentar_invitacion(fila, estado: str, presentar_foto=None) -> dict[str, Any]:
    foto = presentar_foto_id if presentar_foto is None else presentar_foto
    nombre = fila["creador_nombre"] or "Una persona"
    return {
        "codigo": fila["codigo"], "nombre_invitador": nombre,
        "foto_invitador": foto(fila["creador_foto"]), "expira": fila["expira"],
        "estado": estado,
        "mensaje": f"{nombre} quiere ser tu amigo en Ruta Compartida.",
    }


def crear_invitacion(usuario: dict[str, Any]) -> dict[str, str]:
    """Fachada compatible de creación de invitaciones."""
    return GestorInvitaciones().crear(usuario)

def _presentar_invitacion_creada(codigo: str, expira: str) -> dict[str, str]:
    enlace = f"rutacompartida://amigos/invitacion/{codigo}"
    return {
        "codigo": codigo, "url": enlace, "expira": expira,
        "mensaje": f"¡Sumate a Ruta Compartida! Abrí el enlace para agregarnos como amigos: {enlace}",
    }


def rechazar_invitacion(body, usuario: dict[str, Any]) -> dict[str, str]:
    """Fachada compatible de rechazo de invitaciones."""
    return GestorInvitaciones().rechazar(body, usuario)

def _validar_rechazo_invitacion(fila, usuario_id: str, ahora: str | None = None) -> None:
    instante = ahora_iso() if ahora is None else ahora
    if not fila:
        raise ErrorSocial(404, "El enlace de invitación no es válido.")
    # RN-074: No se puede utilizar ni responder una invitación de amistad propia.
    if fila["creador_id"] == usuario_id:
        raise ErrorSocial(400, "No podés rechazar tu propia invitación.")
    # RN-074: Una invitación aceptada no puede volver a responderse.
    if fila["usado_por"]:
        raise ErrorSocial(409, "Esta invitación ya fue aceptada.")
    # RN-074: Solo se pueden aceptar o rechazar invitaciones que todavía estén vigentes.
    if fila["expira"] <= instante:
        raise ErrorSocial(410, "El enlace de invitación venció.")
    # RN-074: Una invitación respondida por otra cuenta no puede volver a modificarse.
    if fila["rechazado_por"] and fila["rechazado_por"] != usuario_id:
        raise ErrorSocial(409, "Esta invitación ya fue respondida.")


def aceptar_invitacion(body, usuario: dict[str, Any]) -> dict[str, Any]:
    """Fachada compatible de aceptación de invitaciones."""
    return GestorInvitaciones().aceptar(body, usuario)

def _validar_aceptacion_invitacion(
    fila, usuario_id: str, ahora: str | None = None,
) -> str:
    instante = ahora_iso() if ahora is None else ahora
    if not fila:
        raise ErrorSocial(404, "El enlace de invitación no es válido.")
    # RN-074: No se puede utilizar ni responder una invitación de amistad propia.
    if fila["creador_id"] == usuario_id:
        raise ErrorSocial(400, "No podés usar tu propia invitación.")
    # RN-074: Una invitación aceptada no puede volver a responderse.
    if fila["usado_por"]:
        if fila["usado_por"] == usuario_id:
            return "aceptada"
        raise ErrorSocial(409, "Este enlace ya fue utilizado.")
    # RN-074: Una invitación rechazada no puede ser aceptada posteriormente.
    if fila["rechazado_por"]:
        raise ErrorSocial(409, "Esta invitación ya fue rechazada.")
    # RN-074: Solo se pueden aceptar o rechazar invitaciones que todavía estén vigentes.
    if fila["expira"] <= instante:
        raise ErrorSocial(410, "El enlace de invitación venció. Pedí uno nuevo.")
    return "pendiente"


def _resultado_invitacion_repetida(con, usuario_id: str, creador_id: str):
    chat = GestorConversacionesAmigos().obtener_o_crear(con, usuario_id, creador_id)
    return {"ok": True, "amigo_id": creador_id, "conversacion_id": chat}


def _notificar_nuevo_amigo(
    con, usuario: dict[str, Any], creador_id: str, notificar_usuario=None,
) -> None:
    enviar = notificar if notificar_usuario is None else notificar_usuario
    nombre = usuario.get("nombre") or "Una persona"
    enviar(
        con, creador_id, "nuevo_amigo", "Nueva amistad",
        f"{nombre} se unió usando tu invitación.", "amigo", usuario["google_id"],
    )


def _bloquear_operacion(con, recurso: str, bloquear=None) -> None:
    """Adquiere el bloqueo transaccional del recurso que se va a modificar."""
    adquirir = bloquear_recurso if bloquear is None else bloquear
    adquirir(con, recurso)

    

def _presentar_foto_usuario(fila, presentar_foto=None) -> dict[str, Any]:
    """Entrega URLs temporales en lugar de claves internas de Storage."""
    presentar = presentar_foto_id if presentar_foto is None else presentar_foto
    usuario = dict(fila)
    usuario["foto"] = presentar(usuario.get("foto"))
    return usuario

class GestorAmistades:
    """Controlador del ciclo de amistades y solicitudes entre usuarios."""

    def __init__(
        self, abrir_conexion=None, repositorio_amistades=None, bloquear=None,
        notificar_usuario=None, crear_chat=None, presentar_foto=None,
        gestor_conversaciones=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_amistades or repositorio
        self._bloquear = bloquear or bloquear_recurso
        self._notificar = notificar_usuario or notificar
        self._gestor_conversaciones = gestor_conversaciones or GestorConversacionesAmigos()
        self._crear_chat = crear_chat or self._gestor_conversaciones.obtener_o_crear
        self._presentar_foto = presentar_foto or presentar_foto_id

    def listar_amigos(self, usuario: dict[str, Any]) -> dict[str, list[dict[str, Any]]]:
        with self._abrir_conexion() as con:
            filas = self._repositorio.listar_amigos(con, usuario["google_id"])
        return {"amigos": [_presentar_foto_usuario(f, self._presentar_foto) for f in filas]}

    def listar_solicitudes(
        self, usuario: dict[str, Any],
    ) -> dict[str, list[dict[str, Any]]]:
        with self._abrir_conexion() as con:
            filas = self._repositorio.listar_solicitudes(con, usuario["google_id"])
        return {"solicitudes": [_presentar_foto_usuario(f, self._presentar_foto) for f in filas]}

    def aceptar_solicitud(self, solicitud_id: str, usuario: dict[str, Any]) -> dict[str, bool]:
        uid = usuario["google_id"]
        with self._abrir_conexion() as con:
            _bloquear_operacion(con, f"solicitud:{solicitud_id}", self._bloquear)
            fila = self._repositorio.obtener_solicitud_pendiente(con, solicitud_id, uid)
            _validar_solicitud_recibida(fila, uid)
            otro = str(fila["solicitante_id"])
            self._repositorio.aceptar_solicitud(con, solicitud_id)
            self._crear_chat(con, uid, otro)
            _notificar_solicitud_aceptada(con, usuario, otro, self._notificar)
        return {"ok": True}

    def rechazar_solicitud(self, solicitud_id: str, usuario: dict[str, Any]) -> dict[str, bool]:
        uid = usuario["google_id"]
        with self._abrir_conexion() as con:
            _bloquear_operacion(con, f"solicitud:{solicitud_id}", self._bloquear)
            fila = self._repositorio.obtener_solicitud_pendiente(con, solicitud_id, uid)
            _validar_rechazo_solicitud(fila, uid)
            self._repositorio.eliminar_solicitud(con, solicitud_id)
        return {"ok": True}


class GestorInvitaciones:
    """Controlador de creación, consulta y respuesta de invitaciones."""

    def __init__(
        self, abrir_conexion=None, repositorio_amistades=None, bloquear=None,
        notificar_usuario=None, crear_chat=None, reloj=None, generar_codigo=None,
        generar_id=None, presentar_foto=None, fecha_expiracion=None,
        gestor_conversaciones=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_amistades or repositorio
        self._bloquear = bloquear or bloquear_recurso
        self._notificar = notificar_usuario or notificar
        self._gestor_conversaciones = gestor_conversaciones or GestorConversacionesAmigos()
        self._crear_chat = crear_chat or self._gestor_conversaciones.obtener_o_crear
        self._reloj = reloj or ahora_iso
        self._generar_codigo = generar_codigo or (lambda: secrets.token_urlsafe(12))
        self._generar_id = generar_id or (lambda: uuid.uuid4().hex)
        self._presentar_foto = presentar_foto or presentar_foto_id
        self._fecha_expiracion = fecha_expiracion or (
            lambda: (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
        )

    def ver(self, codigo: str, usuario: dict[str, Any]) -> dict[str, Any]:
        with self._abrir_conexion() as con:
            fila = self._repositorio.obtener_invitacion(con, codigo)
            estado = _estado_invitacion(fila, usuario["google_id"], self._reloj)
        return _presentar_invitacion(fila, estado, self._presentar_foto)

    def crear(self, usuario: dict[str, Any]) -> dict[str, str]:
        codigo, creado, expira = self._generar_codigo(), self._reloj(), self._fecha_expiracion()
        with self._abrir_conexion() as con:
            self._repositorio.insertar_invitacion(
                con, self._generar_id(), codigo, usuario["google_id"], creado, expira,
            )
        return _presentar_invitacion_creada(codigo, expira)

    def rechazar(self, body, usuario: dict[str, Any]) -> dict[str, str]:
        uid, codigo = usuario["google_id"], body.codigo.strip()
        with self._abrir_conexion() as con:
            _bloquear_operacion(con, f"invitacion:{codigo}", self._bloquear)
            fila = self._repositorio.obtener_invitacion(con, codigo)
            _validar_rechazo_invitacion(fila, uid, self._reloj())
            self._repositorio.rechazar_invitacion(con, fila["id"], uid, self._reloj())
        return {"ok": True, "estado": "rechazada"}

    def aceptar(self, body, usuario: dict[str, Any]) -> dict[str, Any]:
        uid, codigo = usuario["google_id"], body.codigo.strip()
        with self._abrir_conexion() as con:
            _bloquear_operacion(con, f"invitacion:{codigo}", self._bloquear)
            fila = self._repositorio.obtener_invitacion(con, codigo)
            estado = _validar_aceptacion_invitacion(fila, uid, self._reloj())
            # RN-074: Repetir la aceptación de la misma invitación devuelve la amistad existente sin duplicarla.
            if estado == "aceptada":
                return self._resultado_repetido(con, uid, fila["creador_id"])
            self._repositorio.aceptar_invitacion(
                con, self._generar_id(), fila, uid, self._reloj(),
            )
            chat = self._crear_chat(con, uid, fila["creador_id"])
            _notificar_nuevo_amigo(con, usuario, fila["creador_id"], self._notificar)
        return {"ok": True, "amigo_id": fila["creador_id"], "conversacion_id": chat}

    def _resultado_repetido(self, con, usuario_id: str, creador_id: str):
        chat = self._crear_chat(con, usuario_id, creador_id)
        return {"ok": True, "amigo_id": creador_id, "conversacion_id": chat}
