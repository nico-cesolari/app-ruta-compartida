# Archivo: backend/modulos/soporte/casos_uso/tickets.py
"""Casos de uso de creación y gestión administrativa de tickets."""
from __future__ import annotations

import hmac
import uuid
from datetime import datetime, timezone
from typing import Any

import jwt
from modulos.identidad.api import autenticar_usuario_por_token
from compartido.persistencia import bloquear_recurso, conexion
from modulos.soporte.seguridad import _autorizar_admin
from modulos.soporte.persistencia import tickets as repositorio
from modulos.soporte.persistencia.actividad import insertar_actividad
from modulos.soporte.presentadores import presentar_ticket, presentar_ticket_usuario
from modulos.soporte.politicas_tickets import estado_permitido, transicion_permitida
from modulos.soporte.utilidades import normalizar_paginacion
from modulos.soporte.modelos import TicketActualizacion, TicketNuevo
from modulos.notificaciones.api import notificar as notificar_usuario


class ErrorTicket(Exception):
    """Error de identidad o de ciclo de vida de un ticket."""

    def __init__(self, codigo: int, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje


def autenticar_usuario_movil(authorization: str | None) -> str:
    return GestorTickets().autenticar_movil(authorization)

def crear_ticket(body: TicketNuevo, authorization: str | None) -> dict[str, Any]:
    return GestorTickets().crear_desde_token(body, authorization)

def crear_ticket_autenticado(body: TicketNuevo, usuario_id: str) -> dict[str, Any]:
    return GestorTickets().crear_autenticado(body, usuario_id)

def _usuario_movil(authorization: str | None) -> str:
    # RN-001: La creación de reclamos requiere una sesión móvil vigente.
    if not authorization or not authorization.lower().startswith("bearer "):
        raise ErrorTicket(401, "Iniciá sesión en Ruta Compartida para enviar el reclamo.")

    token = authorization[7:].strip()
    usuario, motivo = autenticar_usuario_por_token(token)
    if usuario is None:
        # Una sesión administrativa válida no representa una cuenta móvil.
        if motivo == "Usuario no encontrado":
            raise ErrorTicket(
                403,
                "La sesión no corresponde a una cuenta de la aplicación móvil.",
            )
        raise ErrorTicket(
            401,
            motivo or "La sesión no es válida. Iniciá sesión de nuevo.",
        )

    # La firma, expiración y token_version ya fueron verificados por Identidad.
    # Solo inspeccionamos el claim de rol luego de esa validación confiable.
    try:
        datos = jwt.decode(
            token,
            options={"verify_signature": False, "verify_exp": False},
            algorithms=["HS256"],
        )
    except jwt.InvalidTokenError as error:
        raise ErrorTicket(
            401, "La sesión no es válida. Iniciá sesión de nuevo.",
        ) from error
    if datos.get("role") == "dashboard_admin":
        raise ErrorTicket(
            403,
            "La sesión no corresponde a una cuenta de la aplicación móvil.",
        )

    usuario_id = str(usuario.get("google_id") or "").strip()
    if not usuario_id:
        raise ErrorTicket(403, "La sesión no corresponde a una cuenta móvil.")
    return usuario_id


def _validar_cuenta_movil(usuario, email: str) -> None:
    # RN-070: Solo una cuenta móvil existente puede crear un reclamo.
    if not usuario:
        raise ErrorTicket(401, "La cuenta de Ruta Compartida ya no está disponible.")
    correo = str(usuario["email"] or "").strip().lower()
    # RN-070: El correo informado en el reclamo debe coincidir con el de la cuenta autenticada.
    if not correo or not hmac.compare_digest(email.strip().lower(), correo):
        raise ErrorTicket(403, "El correo no coincide con la cuenta autenticada.")


def _datos_ticket(body, usuario, identificador: str, ahora: str) -> dict[str, Any]:
    return {
        "id": identificador, "usuario_id": usuario["google_id"],
        "nombre": str(usuario["nombre"] or "").strip() or body.nombre,
        "email": str(usuario["email"]).strip().lower(),
        "tipo": body.tipo, "asunto": body.asunto,
        "descripcion": body.descripcion, "origen": body.origen, "creado": ahora, "actualizado": ahora,
    }


def _registrar_creacion(con, ticket: dict[str, Any], registrar=None, generar_id=None) -> None:
    guardar = insertar_actividad if registrar is None else registrar
    crear_id = (lambda: uuid.uuid4().hex) if generar_id is None else generar_id
    guardar(con, {
        "id": crear_id(), "usuario_id": ticket["usuario_id"],
        "metodo": "POST", "ruta": "/mobile/soporte/tickets",
        "accion": f"Ticket creado desde la {'web' if ticket.get('origen') == 'web' else 'app'}: {ticket['id']} ({ticket['tipo']})",
        "estado_http": 201, "creado": ticket["creado"],
    })


def listar_tickets(
    estado: str, consulta: str, limite: int, offset: int, admin_token: str | None,
) -> dict[str, Any]:
    return GestorTickets().listar(estado, consulta, limite, offset, admin_token)

def listar_mis_tickets(authorization: str | None) -> dict[str, Any]:
    return GestorTickets().listar_propios(authorization)

def _presentar_ticket_usuario(fila) -> dict[str, Any]:
    """Mantiene la fachada histórica del presentador público."""
    return presentar_ticket_usuario(fila)


def _validar_estado_por_tipo(tipo: str, estado: str) -> None:
    """Traduce la política del dominio a un error del caso de uso."""
    if not estado_permitido(tipo, estado):
        raise ErrorTicket(422, "Ese estado no corresponde al tipo de solicitud.")


def _validar_transicion(tipo: str, estado_anterior: str, estado_nuevo: str) -> None:
    """Traduce una transición inválida al contrato de error del servicio."""
    if not transicion_permitida(tipo, estado_anterior, estado_nuevo):
        raise ErrorTicket(
            409,
            f"No se puede pasar de {estado_anterior} a {estado_nuevo}. Revisá el estado actual del caso.",
        )


def _registrar_historial_admin(
    con, ticket_id: str, anterior, cambios: dict, admin, ahora: str,
    repositorio_tickets=None, generar_id=None,
) -> None:
    destino = repositorio if repositorio_tickets is None else repositorio_tickets
    if not _cambio_visible_para_usuario(anterior, cambios):
        return
    evento = _datos_historial_admin(ticket_id, anterior, cambios, admin, ahora, generar_id)
    destino.insertar_historial_ticket(con, evento)


def _cambio_visible_para_usuario(anterior, cambios: dict) -> bool:
    return (
        cambios.get("estado", anterior["estado"]) != anterior["estado"]
        or "respuesta_usuario" in cambios
        or "motivo_estado" in cambios
    )


def _datos_historial_admin(ticket_id, anterior, cambios, admin, ahora, generar_id=None):
    crear_id = (lambda: uuid.uuid4().hex) if generar_id is None else generar_id
    return {
        "id": crear_id(), "ticket_id": ticket_id,
        "estado_anterior": anterior["estado"],
        "estado_nuevo": cambios.get("estado", anterior["estado"]),
        "respuesta_usuario": cambios.get("respuesta_usuario", ""),
        "motivo_estado": cambios.get("motivo_estado", ""),
        "actor_id": str(admin.get("sub") or "admin"),
        "actor_tipo": "administracion", "creado": ahora,
    }

def actualizar_ticket(
    ticket_id: str, body: TicketActualizacion, admin_token: str | None,
) -> dict[str, Any]:
    return GestorTickets().actualizar(ticket_id, body, admin_token)

def _actualizar_ticket_y_auditar(
    ticket_id: str, cambios: dict, admin: dict, abrir_conexion=None,
    repositorio_tickets=None, registrar=None, notificar=None,
    reloj=None, generar_id=None, bloquear=None,
):
    abrir = conexion if abrir_conexion is None else abrir_conexion
    destino = repositorio if repositorio_tickets is None else repositorio_tickets
    adquirir = bloquear_recurso if bloquear is None else bloquear
    with abrir() as con:
        # Serializa las transiciones del mismo reclamo antes de leer su estado actual.
        adquirir(con, f"ticket:{ticket_id}")
        # El horario se obtiene después de esperar el bloqueo para preservar la cronología.
        ahora = (reloj or _ahora)()
        return _procesar_actualizacion_ticket(
            con, ticket_id, cambios, admin, ahora, destino,
            registrar, notificar, generar_id,
        )


def _procesar_actualizacion_ticket(
    con, ticket_id, cambios, admin, ahora, destino,
    registrar, notificar, generar_id,
):
    anterior = destino.obtener_estado_ticket(con, ticket_id)
    if not anterior:
        raise ErrorTicket(404, "No encontramos ese reclamo.")
    ticket = destino.obtener_ticket(con, ticket_id)
    _validar_cambios_estado_ticket(ticket, cambios)
    destino.actualizar_ticket(con, ticket_id, cambios, ahora)
    _registrar_historial_admin(
        con, ticket_id, anterior, cambios, admin, ahora, destino, generar_id,
    )
    _notificar_actualizacion(con, ticket, cambios, ahora, notificar)
    _auditar_cambios(con, ticket_id, anterior, cambios, admin, ahora, registrar, generar_id)
    return destino.obtener_ticket(con, ticket_id)


def _validar_cambios_estado_ticket(ticket, cambios: dict) -> None:
    if "estado" not in cambios:
        return
    tipo, nuevo = ticket["tipo"], cambios["estado"]
    _validar_estado_por_tipo(tipo, nuevo)
    _validar_transicion(tipo, ticket["estado"], nuevo)
    exige_motivo = tipo != "mejora" and nuevo == "no_resuelto"
    exige_rechazo = tipo == "mejora" and nuevo == "rechazada"
    if (exige_motivo or exige_rechazo) and not (
        cambios.get("motivo_estado") or ticket["motivo_estado"]
    ):
        raise ErrorTicket(422, "Indicá el motivo requerido para resolver esta solicitud.")

def _notificar_actualizacion(
    con, ticket: dict, cambios: dict, ahora: str, notificar=None,
) -> None:
    enviar = notificar_usuario if notificar is None else notificar
    usuario_id = str(ticket["usuario_id"] or "").strip()
    if usuario_id and _hay_novedad_publica(ticket, cambios):
        titulo, cuerpo = _mensaje_actualizacion_ticket(ticket, cambios)
        enviar(
            con, usuario_id, "soporte_actualizacion", titulo, cuerpo,
            "ticket_soporte", ticket["id"], creado=ahora,
        )


def _hay_novedad_publica(ticket: dict, cambios: dict) -> bool:
    estado_cambio = cambios.get("estado", ticket["estado"]) != ticket["estado"]
    respuesta = str(cambios.get("respuesta_usuario") or "").strip()
    motivo = str(cambios.get("motivo_estado") or "").strip()
    respuesta_cambio = "respuesta_usuario" in cambios and respuesta != str(ticket["respuesta_usuario"] or "").strip()
    motivo_cambio = "motivo_estado" in cambios and motivo != str(ticket["motivo_estado"] or "").strip()
    return estado_cambio or respuesta_cambio or motivo_cambio


def _mensaje_actualizacion_ticket(ticket: dict, cambios: dict) -> tuple[str, str]:
    tipo_mejora = ticket["tipo"] == "mejora"
    titulo = "Actualización de tu solicitud de mejora" if tipo_mejora else "Actualización de tu reclamo"
    respuesta = str(cambios.get("respuesta_usuario") or "").strip()
    motivo = str(cambios.get("motivo_estado") or "").strip()
    if respuesta:
        return titulo, respuesta
    if motivo:
        return titulo, motivo
    estado = cambios.get("estado", ticket["estado"])
    return titulo, _detalle_estado_ticket(ticket["asunto"], estado)


def _detalle_estado_ticket(asunto: str, estado: str) -> str:
    etiquetas = {
        "nuevo": "recibido", "en_revision": "en revisión",
        "en_progreso": "en gestión", "resuelto": "resuelto",
        "no_resuelto": "no resuelto", "cerrado": "cerrado",
        "aprobada": "aprobada", "rechazada": "rechazada",
        "en_desarrollo": "en desarrollo", "implementada": "implementada",
    }
    return f"El estado de ‘{asunto}’ cambió a {etiquetas.get(estado, estado)}."

def _auditar_cambios(
    con, ticket_id: str, anterior, cambios: dict, admin, ahora: str,
    registrar=None, generar_id=None,
) -> None:
    guardar = insertar_actividad if registrar is None else registrar
    crear_id = (lambda: uuid.uuid4().hex) if generar_id is None else generar_id
    detalles = _cambios_auditados(anterior, cambios)
    if detalles:
        guardar(con, {
            "id": crear_id(), "usuario_id": None, "metodo": "PATCH",
            "ruta": "/mobile/soporte/tickets/admin/{ticket_id}",
            "accion": (
                f"Administración ({admin.get('sub', 'admin')}): reclamo "
                f"{ticket_id}; " + "; ".join(detalles)
            ),
            "estado_http": 200, "creado": ahora,
        })


def _cambios_auditados(anterior, cambios: dict) -> list[str]:
    detalles = [
        f"{campo}: {anterior[campo]} → {cambios[campo]}"
        for campo in ("estado", "prioridad")
        if campo in cambios and anterior[campo] != cambios[campo]
    ]
    if "notas_internas" in cambios:
        detalles.append("nota interna actualizada")
    return detalles


def _ahora() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _normalizar_cambios_ticket(body: TicketActualizacion) -> dict[str, Any]:
    cambios = body.model_dump(exclude_unset=True)
    nulos = (
        campo for campo in ("estado", "prioridad")
        if campo in cambios and cambios[campo] is None
    )
    if next(nulos, None):
        raise ErrorTicket(422, "El estado y la prioridad no pueden ser nulos.")
    for campo in ("respuesta_usuario", "motivo_estado", "notas_internas"):
        if campo in cambios and cambios[campo] is None:
            cambios[campo] = ""
    if not cambios:
        raise ErrorTicket(422, "Indicá al menos un campo para actualizar.")
    return cambios



class GestorTickets:
    """Controlador GRASP de creación, consulta y administración de tickets."""

    def __init__(
        self, abrir_conexion=None, repositorio_tickets=None, autorizar_admin=None,
        registrar_actividad=None, notificar_usuario=None, reloj=None,
        generar_id=None, presentar=None, presentar_usuario=None, normalizar=None,
        bloquear=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_tickets or repositorio
        self._autorizar = autorizar_admin or _autorizar_admin
        self._registrar = registrar_actividad or insertar_actividad
        self._notificar = notificar_usuario or globals()["notificar_usuario"]
        self._reloj = reloj or _ahora
        self._generar_id = generar_id or (lambda: uuid.uuid4().hex)
        self._presentar = presentar or presentar_ticket
        self._presentar_usuario = presentar_usuario or presentar_ticket_usuario
        self._normalizar = normalizar or normalizar_paginacion
        self._bloquear = bloquear or bloquear_recurso

    def autenticar_movil(self, authorization: str | None) -> str:
        return _usuario_movil(authorization)

    def crear_desde_token(self, body: TicketNuevo, authorization: str | None):
        return self.crear_autenticado(body, self.autenticar_movil(authorization))

    # CU-013: Registra un reclamo asociado a una cuenta móvil existente.
    def crear_autenticado(self, body: TicketNuevo, usuario_id: str) -> dict[str, Any]:
        ahora = self._reloj()
        identificador = "SP-" + self._generar_id()[:8].upper()
        with self._abrir_conexion() as con:
            usuario = self._repositorio.obtener_usuario(con, usuario_id)
            _validar_cuenta_movil(usuario, body.email)
            ticket = _datos_ticket(body, usuario, identificador, ahora)
            self._repositorio.insertar_ticket(con, ticket)
            self._guardar_historial_creacion(con, identificador, usuario_id, ahora)
            _registrar_creacion(con, ticket, self._registrar, self._generar_id)
        return {"id": identificador, "estado": "nuevo", "creado": ahora}

    def _guardar_historial_creacion(self, con, ticket_id: str, usuario_id: str, ahora: str):
        self._repositorio.insertar_historial_ticket(con, {
            "id": self._generar_id(), "ticket_id": ticket_id,
            "estado_anterior": None, "estado_nuevo": "nuevo",
            "respuesta_usuario": "", "motivo_estado": "",
            "actor_id": usuario_id, "actor_tipo": "usuario", "creado": ahora,
        })

    def listar(
        self, estado: str, consulta: str, limite: int, offset: int,
        admin_token: str | None,
    ) -> dict[str, Any]:
        self._autorizar(admin_token)
        limite, offset = self._normalizar(limite, offset)
        with self._abrir_conexion() as con:
            filas, total = self._repositorio.listar_tickets(
                con, estado, consulta, limite, offset,
            )
            consultar_resumen = getattr(self._repositorio, "resumen_tickets", None)
            resumen = consultar_resumen(con) if callable(consultar_resumen) else {}
        return {
            "tickets": [self._presentar(f) for f in filas],
            "total": total,
            "resumen": resumen,
        }

    def listar_propios(self, authorization: str | None) -> dict[str, Any]:
        uid = self.autenticar_movil(authorization)
        with self._abrir_conexion() as con:
            filas = self._repositorio.listar_tickets_usuario(con, uid)
            items = [self._presentar_ticket_con_historial(con, f) for f in filas]
        return {"tickets": items, "total": len(items)}

    def _presentar_ticket_con_historial(self, con, fila):
        item = self._presentar_usuario(fila)
        item["historial"] = [
            dict(evento) for evento in self._repositorio.listar_historial_ticket(con, fila["id"])
        ]
        return item

    # CU-014: Administra el estado, la prioridad, la respuesta y las notas internas de un reclamo.
    def actualizar(
        self, ticket_id: str, body: TicketActualizacion, admin_token: str | None,
    ) -> dict[str, Any]:
        admin = self._autorizar(admin_token)
        cambios = _normalizar_cambios_ticket(body)
        fila = _actualizar_ticket_y_auditar(
            ticket_id, cambios, admin, self._abrir_conexion, self._repositorio,
            self._registrar, self._notificar, self._reloj, self._generar_id,
            self._bloquear,
        )
        return self._presentar(fila)
