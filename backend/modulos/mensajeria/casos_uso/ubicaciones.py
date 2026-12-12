# Archivo: backend/modulos/mensajeria/casos_uso/ubicaciones.py
"""Casos de uso y ciclo de vida de la ubicación compartida."""
from __future__ import annotations

import json
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Literal

from compartido.persistencia import bloquear_recurso, conexion
from modulos.mensajeria.persistencia import ubicaciones as repositorio
from modulos.notificaciones.api import notificar
from modulos.social.api import bloqueo_activo, son_amigos
from modulos.mensajeria.modelos_ubicaciones import (
    ActualizarLiveBody, IniciarLiveBody, UbicacionFijaBody,
)

MARCADOR_UBICACION = "__RUTA_CHAT_LOCATION_V1__:"
MARCADOR_LIVE = "__RUTA_CHAT_LIVE_V1__:"
MAX_HORAS = 8


class ErrorUbicacion(Exception):
    """Error de autorización o ciclo de vida de la ubicación."""

    def __init__(self, codigo: int, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje


def ahora() -> datetime:
    return datetime.now(timezone.utc)


def iso(fecha: datetime) -> str:
    return fecha.astimezone(timezone.utc).isoformat()


def enviar_ubicacion_fija(
    tipo: Literal["viaje", "amigo"], conversacion_id: str,
    body: UbicacionFijaBody, usuario: dict[str, Any],
) -> dict[str, Any]:
    """Fachada compatible de envío de ubicación fija."""
    return GestorUbicacionesChat().enviar_fija(tipo, conversacion_id, body, usuario)

def _datos_ubicacion_fija(body: UbicacionFijaBody, reloj=None):
    actual = ahora if reloj is None else reloj
    return uuid.uuid4().hex, {
        "type": "location", "lat": body.lat, "lng": body.lng,
        "address": body.address.strip(), "createdAt": iso(actual()),
    }


def _json_compacto(datos: dict[str, Any]) -> str:
    return json.dumps(datos, ensure_ascii=False, separators=(",", ":"))


def iniciar_ubicacion_tiempo_real(
    tipo: Literal["viaje", "amigo"], conversacion_id: str,
    body: IniciarLiveBody, usuario: dict[str, Any],
) -> dict[str, Any]:
    """Fachada compatible del inicio de ubicación en tiempo real."""
    return GestorUbicacionesChat().iniciar(tipo, conversacion_id, body, usuario)

def _validar_viaje_live(con, tipo: str, chat, repositorio_ubicaciones=None):
    destino = repositorio if repositorio_ubicaciones is None else repositorio_ubicaciones
    # RN-068: La ubicación en tiempo real solo se habilita para conversaciones asociadas a un viaje.
    if tipo != "viaje":
        raise ErrorUbicacion(403, "La ubicación en tiempo real requiere una reserva confirmada.")
    viaje = destino.obtener_viaje(con, chat["viaje_id"])
    reserva = destino.tiene_reserva_aceptada(con, chat["viaje_id"], chat["pasajero_id"])
    # RN-068: Solo los participantes con una reserva aceptada pueden compartir ubicación en un viaje activo.
    if not viaje or viaje["estado"] in ("cancelado", "finalizado") or not reserva:
        raise ErrorUbicacion(403, "Solo está disponible para participantes con reserva confirmada en un viaje activo.")
    salida = _fecha_salida(viaje["fecha_salida"])
    return viaje, salida


def _fecha_salida(valor: str) -> datetime:
    salida = datetime.fromisoformat(str(valor).replace("Z", "+00:00"))
    return salida.replace(tzinfo=timezone.utc) if salida.tzinfo is None else salida


def _validar_ventana_salida(salida: datetime, actual: datetime) -> None:
    # RN-068: La ubicación en tiempo real solo puede iniciarse desde dos horas antes de la salida y hasta ocho horas después.
    if actual < salida - timedelta(hours=2) or actual >= salida + timedelta(hours=MAX_HORAS):
        raise ErrorUbicacion(409, "La ubicación en tiempo real está disponible cerca de la hora del viaje.")


def _exigir_sin_sesion_activa(
    con, tipo: str, conversacion_id: str, uid: str, actual: datetime,
    repositorio_ubicaciones=None,
):
    destino = repositorio if repositorio_ubicaciones is None else repositorio_ubicaciones
    activa = destino.buscar_sesion_activa(con, tipo, conversacion_id, uid, iso(actual))
    # RN-068: Un participante no puede mantener dos sesiones activas de ubicación en la misma conversación.
    if activa:
        raise ErrorUbicacion(409, "Ya estás compartiendo tu ubicación en este chat.")


def _crear_datos_sesion(
    tipo: str, conversacion_id: str, uid: str, otro: str,
    body: IniciarLiveBody, salida: datetime, actual: datetime,
) -> dict[str, Any]:
    fin = _calcular_expiracion(body.duracion, actual, salida)
    return {
        "id": uuid.uuid4().hex, "chat_tipo": tipo, "conversacion_id": conversacion_id,
        "sender_id": uid, "destinatario_id": otro, "started_at": iso(actual),
        "expires_at": iso(fin), "last_lat": body.lat, "last_lng": body.lng,
        "last_updated_at": iso(actual), "status": "active", "created_at": iso(actual),
    }


def _calcular_expiracion(duracion: str, actual: datetime, salida: datetime) -> datetime:
    if duracion == "15m":
        return actual + timedelta(minutes=15)
    if duracion == "1h":
        return actual + timedelta(hours=1)
    return min(salida + timedelta(hours=MAX_HORAS), actual + timedelta(hours=MAX_HORAS))


def _insertar_mensaje_live(con, datos, repositorio_ubicaciones=None) -> str:
    destino = repositorio if repositorio_ubicaciones is None else repositorio_ubicaciones
    mensaje_id = uuid.uuid4().hex
    payload = {
        "type": "live_location", "sessionId": datos["id"],
        **_presentar_sesion(datos),
    }
    contenido = MARCADOR_LIVE + _json_compacto(payload)
    destino.insertar_mensaje(
        con, mensaje_id, datos["chat_tipo"], datos["conversacion_id"],
        datos["sender_id"], "live_location", contenido, datos["started_at"],
        sesion_id=datos["id"],
    )
    return mensaje_id


def _presentar_sesion(datos: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": datos["id"], "chatId": datos["conversacion_id"],
        "senderId": datos["sender_id"], "startedAt": datos["started_at"],
        "expiresAt": datos["expires_at"], "lastLat": datos["last_lat"],
        "lastLng": datos["last_lng"], "lastUpdatedAt": datos["last_updated_at"],
        "status": datos["status"],
    }


def actualizar_ubicacion_tiempo_real(
    tipo: Literal["viaje", "amigo"], conversacion_id: str, sesion_id: str,
    body: ActualizarLiveBody, usuario: dict[str, Any],
) -> dict[str, Any]:
    """Fachada compatible de actualización de coordenadas."""
    return GestorUbicacionesChat().actualizar(tipo, conversacion_id, sesion_id, body, usuario)

def _obtener_sesion_propia(
    con, tipo: str, conversacion_id: str, sesion_id: str, uid: str,
    repositorio_ubicaciones=None,
):
    destino = repositorio if repositorio_ubicaciones is None else repositorio_ubicaciones
    sesion = destino.obtener_sesion(con, tipo, conversacion_id, sesion_id)
    if not sesion:
        raise ErrorUbicacion(404, "La sesión de ubicación no existe.")
    # RN-068: Solo quien inició la sesión puede actualizar sus coordenadas o detener la ubicación compartida.
    if sesion["sender_id"] != uid:
        raise ErrorUbicacion(403, "Solo quien comparte puede actualizar esta ubicación.")
    # RN-068: Una sesión finalizada o vencida ya no puede actualizarse.
    if sesion["status"] != "active":
        raise ErrorUbicacion(409, "La sesión de ubicación ya terminó.")
    return sesion


def _validar_estado_sesion(con, tipo: str, chat, repositorio_ubicaciones=None, reloj=None):
    destino = repositorio if repositorio_ubicaciones is None else repositorio_ubicaciones
    actual = ahora if reloj is None else reloj
    # RN-068: La ubicación en tiempo real solo se habilita para conversaciones asociadas a un viaje.
    if tipo != "viaje":
        return None
    viaje = destino.obtener_viaje(con, chat["viaje_id"])
    # RN-068: Al cancelar o finalizar el viaje, la sesión de ubicación deja de estar disponible.
    if not viaje or viaje["estado"] in ("cancelado", "finalizado"):
        return "La ubicación en tiempo real terminó porque finalizó el viaje."
    salida = _fecha_salida(viaje["fecha_salida"])
    # RN-068: La sesión deja de estar vigente al cumplirse ocho horas desde la salida del viaje.
    if actual() >= salida + timedelta(hours=MAX_HORAS):
        return "La sesión de ubicación ya expiró."
    return None


def _finalizar_por_causa(
    con, sesion, tipo: str, conversacion_id: str, motivo: str, actualizado: str,
    repositorio_ubicaciones=None, notificar_usuario=None,
) -> None:
    destino = repositorio if repositorio_ubicaciones is None else repositorio_ubicaciones
    estado = "expired" if "expiró" in motivo else "ended"
    destino.actualizar_estado_sesion(con, sesion["id"], estado, actualizado)
    _actualizar_mensaje_live(
        con, tipo, conversacion_id, sesion["id"], {"status": estado}, destino,
    )
    if estado == "ended":
        _notificar_ubicacion(
            con, sesion["destinatario_id"], sesion["sender_id"],
            "dejó de compartir", sesion["id"],
            motivo_finalizacion="finalizó el viaje" in motivo,
            repositorio_ubicaciones=destino, notificar_usuario=notificar_usuario,
        )


def _guardar_nueva_posicion(
    con, tipo: str, conversacion_id: str, sesion_id: str,
    body: ActualizarLiveBody, actualizado: str, repositorio_ubicaciones=None,
) -> None:
    destino = repositorio if repositorio_ubicaciones is None else repositorio_ubicaciones
    # Las coordenadas frecuentes viven en la fila de sesión; el mensaje del chat
    # es un evento de inicio/cierre y no se reescribe por cada actualización GPS.
    destino.actualizar_coordenadas(con, sesion_id, body.lat, body.lng, actualizado)


def obtener_ubicaciones_tiempo_real(
    tipo: Literal["viaje", "amigo"], conversacion_id: str,
    usuario: dict[str, Any],
) -> dict[str, list[dict[str, Any]]]:
    """Fachada compatible de consulta de sesiones de ubicación."""
    return GestorUbicacionesChat().obtener(tipo, conversacion_id, usuario)

def detener_ubicacion_tiempo_real(
    tipo: Literal["viaje", "amigo"], conversacion_id: str,
    sesion_id: str, usuario: dict[str, Any],
) -> dict[str, Any]:
    """Fachada compatible de detención manual de una sesión."""
    return GestorUbicacionesChat().detener(tipo, conversacion_id, sesion_id, usuario)

def _obtener_sesion(
    con, tipo: str, conversacion_id: str, sesion_id: str, repositorio_ubicaciones=None,
):
    destino = repositorio if repositorio_ubicaciones is None else repositorio_ubicaciones
    sesion = destino.obtener_sesion(con, tipo, conversacion_id, sesion_id)
    if not sesion:
        raise ErrorUbicacion(404, "La sesión de ubicación no existe.")
    return sesion


def _validar_propietario_sesion(sesion, uid: str) -> None:
    # RN-068: Solo quien inició la sesión puede detener la ubicación compartida.
    if sesion["sender_id"] != uid:
        raise ErrorUbicacion(403, "Solo quien inició la ubicación puede detenerla.")


def _finalizar_sesion_manual(
    con, tipo: str, conversacion_id: str, sesion,
    repositorio_ubicaciones=None, notificar_usuario=None, reloj=None,
) -> None:
    destino = repositorio if repositorio_ubicaciones is None else repositorio_ubicaciones
    actual = ahora if reloj is None else reloj
    if sesion["status"] != "active":
        return
    fin = iso(actual())
    destino.actualizar_estado_sesion(con, sesion["id"], "ended", fin)
    _actualizar_mensaje_live(
        con, tipo, conversacion_id, sesion["id"], {"status": "ended"}, destino,
    )
    _notificar_ubicacion(
        con, sesion["destinatario_id"], sesion["sender_id"],
        "dejó de compartir", sesion["id"],
        repositorio_ubicaciones=destino, notificar_usuario=notificar_usuario,
    )


def _participantes(
    con, tipo: str, conversacion_id: str, uid: str,
    repositorio_ubicaciones=None, consultar_bloqueo=None, consultar_amistad=None,
):
    destino = repositorio if repositorio_ubicaciones is None else repositorio_ubicaciones
    chat = destino.obtener_conversacion(con, tipo, conversacion_id)
    if not chat:
        raise ErrorUbicacion(404, "Conversación no encontrada.")
    ids = _ids_participantes(chat, tipo)
    # RN-040: Solo los participantes de la conversación pueden acceder a sus ubicaciones.
    if uid not in ids:
        raise ErrorUbicacion(403, "No tenés acceso a esta conversación.")
    otro = ids[1] if uid == ids[0] else ids[0]
    _validar_bloqueo_y_amistad(
        con, tipo, uid, otro, consultar_bloqueo, consultar_amistad,
    )
    return chat, ids, otro


def _ids_participantes(chat, tipo: str) -> tuple[str, str]:
    if tipo == "amigo":
        return chat["usuario_1_id"], chat["usuario_2_id"]
    return chat["pasajero_id"], chat["conductor_id"]


def _validar_bloqueo_y_amistad(
    con, tipo: str, uid: str, otro: str, consultar_bloqueo=None, consultar_amistad=None,
) -> None:
    bloqueado = bloqueo_activo if consultar_bloqueo is None else consultar_bloqueo
    amigos = son_amigos if consultar_amistad is None else consultar_amistad
    # RN-041: Un bloqueo entre las cuentas impide compartir ubicación.
    if bloqueado(con, uid, otro):
        raise ErrorUbicacion(403, "No podés compartir ubicación porque existe un bloqueo entre las cuentas.")
    # RN-041: Compartir ubicación en un chat de amistad requiere una amistad activa.
    if tipo == "amigo" and not amigos(con, uid, otro):
        raise ErrorUbicacion(403, "Solo podés compartir ubicación en una amistad activa.")


def _notificar_ubicacion(
    con, receptor: str, autor: str, accion: str, referencia: str,
    motivo_finalizacion: bool = False, enviar_push: bool = True,
    creado: str | None = None, repositorio_ubicaciones=None, notificar_usuario=None,
) -> None:
    destino = repositorio if repositorio_ubicaciones is None else repositorio_ubicaciones
    enviar = notificar if notificar_usuario is None else notificar_usuario
    nombre = destino.obtener_nombre_usuario(con, autor)
    titulo, cuerpo = _mensaje_notificacion(nombre, accion, motivo_finalizacion)
    enviar(
        con, receptor, "mensaje", titulo, cuerpo, "ubicacion_chat", referencia,
        enviar_push=enviar_push, creado=creado,
    )


def _mensaje_notificacion(
    nombre: str, accion: str, motivo_finalizacion: bool = False
) -> tuple[str, str]:
    if accion == "compartió una ubicación fija":
        return "Nuevo mensaje", f"{nombre} te envió: Ubicación."
    if accion == "empezó a compartir":
        return "Ubicación en tiempo real", f"{nombre} compartió su ubicación en tiempo real."
    detalle = " porque finalizó el viaje" if motivo_finalizacion else ""
    return "Ubicación en tiempo real", f"{nombre} dejó de compartir su ubicación en tiempo real{detalle}."


def _actualizar_mensaje_live(
    con, tipo: str, conversacion_id: str, sesion_id: str, cambios: dict[str, Any],
    repositorio_ubicaciones=None,
) -> None:
    destino = repositorio if repositorio_ubicaciones is None else repositorio_ubicaciones
    buscar_por_sesion = getattr(destino, "obtener_mensaje_live_por_sesion", None)
    if callable(buscar_por_sesion):
        fila = buscar_por_sesion(con, sesion_id)
        filas = [fila] if fila else []
    else:
        # Compatibilidad con dobles/repositorios externos aún sin índice por sesión.
        filas = destino.listar_mensajes_live(con, tipo, conversacion_id)
    for fila in filas:
        contenido = fila["contenido"]
        datos = _leer_payload_live(contenido)
        if datos and _sesion_coincide(datos, sesion_id):
            _guardar_payload_live(
                con, tipo, conversacion_id, fila["id"], datos, cambios, destino,
            )
            return


def _leer_payload_live(contenido: str) -> dict[str, Any] | None:
    if not contenido.startswith(MARCADOR_LIVE):
        return None
    try:
        return json.loads(contenido[len(MARCADOR_LIVE):])
    except (ValueError, TypeError):
        return None


def _sesion_coincide(datos: dict[str, Any], sesion_id: str) -> bool:
    return datos.get("sessionId") == sesion_id or datos.get("id") == sesion_id


def _guardar_payload_live(
    con, tipo: str, conversacion_id: str, mensaje_id: str,
    datos: dict[str, Any], cambios: dict[str, Any], repositorio_ubicaciones=None,
) -> None:
    destino = repositorio if repositorio_ubicaciones is None else repositorio_ubicaciones
    datos.update(cambios)
    contenido = MARCADOR_LIVE + _json_compacto(datos)
    destino.guardar_contenido_live(con, tipo, conversacion_id, mensaje_id, contenido)


def expirar_sesiones() -> None:
    """Fachada compatible para la tarea periódica de expiración y purga."""
    GestorUbicacionesChat().expirar_sesiones()

def _expirar_sesiones_vencidas(
    con, actual_texto: str, repositorio_ubicaciones=None, notificar_usuario=None,
) -> None:
    destino = repositorio if repositorio_ubicaciones is None else repositorio_ubicaciones
    for sesion in destino.listar_sesiones_vencidas(con, actual_texto):
        _actualizar_mensaje_live_de_sesion(
            con, sesion["id"], {"status": "expired"}, destino,
        )
        _notificar_expiracion(con, sesion, actual_texto, destino, notificar_usuario)
    destino.marcar_vencidas(con, actual_texto)


def _actualizar_mensaje_live_de_sesion(
    con, sesion_id: str, cambios: dict[str, Any], repositorio_ubicaciones=None,
) -> None:
    fila = _obtener_tipo_conversacion_sesion(con, sesion_id)
    if fila:
        _actualizar_mensaje_live(
            con, fila["chat_tipo"], fila["conversacion_id"], sesion_id, cambios,
            repositorio_ubicaciones,
        )


def _obtener_tipo_conversacion_sesion(con, sesion_id: str):
    return con.execute(
        "SELECT chat_tipo, conversacion_id FROM sesiones_ubicacion_chat WHERE id = ?",
        (sesion_id,),
    ).fetchone()


def _notificar_expiracion(
    con, sesion, actual_texto: str, repositorio_ubicaciones=None, notificar_usuario=None,
) -> None:
    destino = repositorio if repositorio_ubicaciones is None else repositorio_ubicaciones
    enviar = notificar if notificar_usuario is None else notificar_usuario
    nombre = destino.obtener_nombre_usuario(con, sesion["sender_id"])
    enviar(
        con, sesion["destinatario_id"], "mensaje", "Ubicación en tiempo real",
        f"{nombre} dejó de compartir su ubicación en tiempo real.",
        "ubicacion_chat", sesion["id"], enviar_push=False, creado=actual_texto,
    )


def _purgar_coordenadas_antiguas(
    con, limite: str, repositorio_ubicaciones=None,
) -> None:
    destino = repositorio if repositorio_ubicaciones is None else repositorio_ubicaciones
    for sesion in destino.listar_sesiones_a_purgar(con, limite):
        _actualizar_mensaje_live(
            con, sesion["chat_tipo"], sesion["conversacion_id"], sesion["id"],
            {"lastLat": None, "lastLng": None, "lastUpdatedAt": None, "status": "expired"},
            destino,
        )
    destino.purgar_coordenadas(con, limite)


def finalizar_sesiones_de_viaje(viaje_id: str) -> None:
    """Fachada pública consumida por el caso de uso de cierre de viaje."""
    GestorUbicacionesChat().finalizar_sesiones_de_viaje(viaje_id)

def _finalizar_sesion_viaje(
    con, sesion, actual: str, repositorio_ubicaciones=None, notificar_usuario=None,
) -> None:
    destino = repositorio if repositorio_ubicaciones is None else repositorio_ubicaciones
    destino.actualizar_estado_sesion(con, sesion["id"], "ended", actual)
    _actualizar_mensaje_live_de_sesion(con, sesion["id"], {"status": "ended"}, destino)
    _notificar_ubicacion(
        con, sesion["destinatario_id"], sesion["sender_id"],
        "dejó de compartir", sesion["id"], motivo_finalizacion=True,
        enviar_push=False, creado=actual,
        repositorio_ubicaciones=destino, notificar_usuario=notificar_usuario,
    )

class GestorUbicacionesChat:
    """Controlador del ciclo de vida de ubicación fija y compartida en tiempo real."""

    def __init__(
        self, abrir_conexion=None, repositorio_ubicaciones=None,
        notificar_usuario=None, consultar_bloqueo=None, consultar_amistad=None,
        reloj=None, bloquear=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_ubicaciones or repositorio
        self._notificar = notificar_usuario or notificar
        self._consultar_bloqueo = consultar_bloqueo or bloqueo_activo
        self._consultar_amistad = consultar_amistad or son_amigos
        self._reloj = reloj or ahora
        self._bloquear = bloquear or bloquear_recurso

    def _participantes(self, con, tipo, conversacion_id, uid):
        return _participantes(
            con, tipo, conversacion_id, uid, self._repositorio,
            self._consultar_bloqueo, self._consultar_amistad,
        )

    def enviar_fija(
        self, tipo: str, conversacion_id: str, body: UbicacionFijaBody,
        usuario: dict[str, Any],
    ) -> dict[str, Any]:
        uid = usuario["google_id"]
        with self._abrir_conexion() as con:
            _, _, otro = self._participantes(con, tipo, conversacion_id, uid)
            mensaje_id, datos = _datos_ubicacion_fija(body, self._reloj)
            self._repositorio.insertar_mensaje(
                con, mensaje_id, tipo, conversacion_id, uid, "location",
                MARCADOR_UBICACION + _json_compacto(datos), iso(self._reloj()),
            )
            _notificar_ubicacion(
                con, otro, uid, "compartió una ubicación fija", mensaje_id,
                repositorio_ubicaciones=self._repositorio, notificar_usuario=self._notificar,
            )
        return {"id": mensaje_id, **datos, "senderId": uid, "status": "sent"}

    def iniciar(
        self, tipo: str, conversacion_id: str, body: IniciarLiveBody,
        usuario: dict[str, Any],
    ) -> dict[str, Any]:
        uid, actual = usuario["google_id"], self._reloj()
        with self._abrir_conexion() as con:
            chat, _, otro = self._participantes(con, tipo, conversacion_id, uid)
            _, salida = _validar_viaje_live(con, tipo, chat, self._repositorio)
            _validar_ventana_salida(salida, actual)
            _exigir_sin_sesion_activa(con, tipo, conversacion_id, uid, actual, self._repositorio)
            datos = _crear_datos_sesion(tipo, conversacion_id, uid, otro, body, salida, actual)
            self._repositorio.insertar_sesion(con, datos)
            _insertar_mensaje_live(con, datos, self._repositorio)
            _notificar_ubicacion(
                con, otro, uid, "empezó a compartir", datos["id"],
                repositorio_ubicaciones=self._repositorio, notificar_usuario=self._notificar,
            )
        return _presentar_sesion(datos)

    def actualizar(
        self, tipo: str, conversacion_id: str, sesion_id: str,
        body: ActualizarLiveBody, usuario: dict[str, Any],
    ) -> dict[str, Any]:
        uid, actualizado = usuario["google_id"], iso(self._reloj())
        with self._abrir_conexion() as con:
            chat, _, _ = self._participantes(con, tipo, conversacion_id, uid)
            sesion = _obtener_sesion_propia(
                con, tipo, conversacion_id, sesion_id, uid, self._repositorio,
            )
            error = _validar_estado_sesion(
                con, tipo, chat, self._repositorio, self._reloj,
            )
            self._actualizar_o_finalizar(con, tipo, conversacion_id, sesion, body, actualizado, error)
        if error:
            raise ErrorUbicacion(409, error)
        return {"ok": True, "lastLat": body.lat, "lastLng": body.lng, "lastUpdatedAt": actualizado}

    def _actualizar_o_finalizar(self, con, tipo, conversacion_id, sesion, body, actualizado, error):
        if error:
            return _finalizar_por_causa(
                con, sesion, tipo, conversacion_id, error, actualizado,
                self._repositorio, self._notificar,
            )
        _guardar_nueva_posicion(
            con, tipo, conversacion_id, sesion["id"], body, actualizado, self._repositorio,
        )

    def obtener(
        self, tipo: str, conversacion_id: str, usuario: dict[str, Any],
    ) -> dict[str, list[dict[str, Any]]]:
        uid = usuario["google_id"]
        with self._abrir_conexion() as con:
            self._participantes(con, tipo, conversacion_id, uid)
            filas = self._repositorio.listar_sesiones_usuario(
                con, tipo, conversacion_id, uid,
            )
        return {"sesiones": [_presentar_sesion(dict(fila)) for fila in filas]}

    def detener(
        self, tipo: str, conversacion_id: str, sesion_id: str,
        usuario: dict[str, Any],
    ) -> dict[str, Any]:
        uid = usuario["google_id"]
        with self._abrir_conexion() as con:
            self._participantes(con, tipo, conversacion_id, uid)
            sesion = _obtener_sesion(
                con, tipo, conversacion_id, sesion_id, self._repositorio,
            )
            _validar_propietario_sesion(sesion, uid)
            _finalizar_sesion_manual(
                con, tipo, conversacion_id, sesion, self._repositorio,
                self._notificar, self._reloj,
            )
        return {"ok": True, "status": "ended"}

    def expirar_sesiones(self) -> None:
        """Expira y purga bajo un bloqueo transaccional compartido entre procesos."""
        with self._abrir_conexion() as con:
            self._bloquear(con, "worker:limpieza_ubicaciones_chat")
            # Calcular el instante después de obtener el lock para que los lotes
            # que esperaron por otra réplica usen una referencia temporal actual.
            actual = self._reloj()
            texto = iso(actual)
            _expirar_sesiones_vencidas(
                con, texto, self._repositorio, self._notificar,
            )
            _purgar_coordenadas_antiguas(
                con, iso(actual - timedelta(hours=24)), self._repositorio,
            )

    def finalizar_sesiones_de_viaje(self, viaje_id: str) -> None:
        actual = iso(self._reloj())
        with self._abrir_conexion() as con:
            sesiones = self._repositorio.listar_sesiones_activas_de_viaje(con, viaje_id)
            for sesion in sesiones:
                _finalizar_sesion_viaje(
                    con, sesion, actual, self._repositorio, self._notificar,
                )
