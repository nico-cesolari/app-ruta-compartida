# Archivo: backend/modulos/viajes/casos_uso/seguimiento.py
"""Casos de uso de autorización, inicio y lectura/escritura del seguimiento."""
from __future__ import annotations

import math
from datetime import datetime, timezone
from typing import Any

from compartido import persistencia as db
from modulos.notificaciones.api import notificar
from modulos.viajes.utilidades import ahora_iso
from modulos.viajes.casos_uso.actividades import registrar_actividad
from modulos.identidad.api import exigir_rol
from modulos.viajes.modelos import PosicionGPSBody
from modulos.viajes import proveedor_rutas
from modulos.viajes.persistencia import seguimiento as repositorio


class ErrorSeguimiento(Exception):
    """Error de autorización o estado del seguimiento."""

    def __init__(self, codigo: int, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje



class GestorSeguimientoViaje:
    """Controlador de aplicación que coordina el seguimiento GPS."""

    def __init__(
        self, abrir_conexion=None, repositorio_seguimiento=None, autorizar_rol=None,
        notificar_usuario=None, proveedor=None, reloj=None, bloquear=None,
    ):
        self._abrir_conexion = abrir_conexion or db.conexion
        self._repositorio = repositorio_seguimiento or repositorio
        self._autorizar_rol = autorizar_rol or exigir_rol
        self._notificar = notificar_usuario or notificar
        self._proveedor = proveedor or proveedor_rutas
        self._reloj = reloj or ahora_iso
        self._bloquear = bloquear or db.bloquear_recurso

    def _exigir_acceso(self, con, viaje_id: str, usuario_id: str):
        return exigir_acceso_seguimiento(
            con, viaje_id, usuario_id, self._repositorio, self._autorizar_rol
        )

    def obtener_viaje_autorizado(self, viaje_id: str, usuario: dict[str, Any]):
        with self._abrir_conexion() as con:
            viaje = self._exigir_acceso(con, viaje_id, usuario["google_id"])
        return dict(viaje)

    # CU-010: Inicia el seguimiento GPS del viaje y notifica a los pasajeros con reserva aceptada.
    def iniciar(
        self, viaje_id: str, usuario: dict[str, Any],
        prevencion: dict[str, bool],
    ) -> dict[str, Any]:
        if not _prevencion_completa(prevencion):
            raise ErrorSeguimiento(
                400, "Debés confirmar todos los controles de prevención antes de iniciar.",
            )
        uid = usuario["google_id"]
        with self._abrir_conexion() as con:
            self._bloquear(con, f"viaje:{viaje_id}")
            self._autorizar_rol(con, uid, "conductor")
            viaje = self._repositorio.obtener_viaje_propio(con, viaje_id, uid)
            _validar_inicio(viaje)
            existente = self._repositorio.obtener_estado(con, viaje_id)
            if existente and existente["iniciado"] and not existente["finalizado"]:
                # Reintentar el inicio no debe reiniciar el tracking ni duplicar push.
                return {"activo": True, **dict(existente)}
            iniciado = self._reloj()
            self._repositorio.iniciar_seguimiento(con, viaje_id, iniciado)
            _notificar_inicio(con, viaje, viaje_id, self._repositorio, self._notificar)
            seguimiento = self._repositorio.obtener_estado(con, viaje_id)
        return {"activo": True, **dict(seguimiento)}

    def actualizar_ubicacion(
        self, viaje_id: str, body: PosicionGPSBody, usuario: dict[str, Any]
    ) -> dict[str, Any]:
        uid = usuario["google_id"]
        with self._abrir_conexion() as con:
            self._bloquear(con, f"viaje:{viaje_id}")
            self._autorizar_rol(con, uid, "conductor")
            viaje, estado = _exigir_seguimiento_propio(con, viaje_id, uid, self._repositorio)
            ruta, recalcular = self._calcular_ruta(estado, viaje, body)
            actualizado = self._reloj()
            _guardar_posicion(con, viaje_id, body, ruta, recalcular, actualizado, self._repositorio)
            _notificar_proximidad_pasajeros(
                con, viaje_id, body, actualizado, self._repositorio, self._notificar,
            )
        return {"ok": True, "actualizado": actualizado, **ruta}

    def _calcular_ruta(self, estado, viaje, body):
        recalcular = _debe_recalcular_ruta(estado["ruta_actualizada"], self._reloj())
        ruta = _ruta_a_responder(estado)
        if recalcular:
            ruta = self._proveedor.calcular_ruta_restante(
                body.latitud, body.longitud, dict(viaje), body.velocidad
            )
        return ruta, recalcular

    def obtener(self, viaje_id: str, usuario: dict[str, Any]) -> dict[str, Any]:
        with self._abrir_conexion() as con:
            viaje = self._exigir_acceso(con, viaje_id, usuario["google_id"])
            fila = self._repositorio.obtener_estado(con, viaje_id)
        return _presentar_seguimiento(viaje_id, viaje, fila)



RADIO_CONDUCTOR_CERCA_METROS = 500.0
RADIO_CONDUCTOR_AFUERA_METROS = 65.0
PRECISION_MAXIMA_CERCA_METROS = 120.0
PRECISION_MAXIMA_AFUERA_METROS = 30.0
VELOCIDAD_MAXIMA_DETENIDO_M_S = 1.8


def _segundos_transcurridos(inicio: str, fin: str) -> float | None:
    """Calcula un intervalo ISO 8601 y normaliza fechas heredadas sin zona."""
    try:
        primera = datetime.fromisoformat(inicio.replace("Z", "+00:00"))
        segunda = datetime.fromisoformat(fin.replace("Z", "+00:00"))
        if primera.tzinfo is None:
            primera = primera.replace(tzinfo=timezone.utc)
        if segunda.tzinfo is None:
            segunda = segunda.replace(tzinfo=timezone.utc)
        return (segunda - primera).total_seconds()
    except (AttributeError, TypeError, ValueError):
        return None


def _notificar_proximidad_pasajeros(
    con, viaje_id: str, body: PosicionGPSBody, actualizado: str,
    repositorio_seguimiento=None, notificar_usuario=None,
) -> None:
    """Envía un aviso al acercarse y otro al llegar, una sola vez por reserva."""
    destino = repositorio if repositorio_seguimiento is None else repositorio_seguimiento
    enviar = notificar if notificar_usuario is None else notificar_usuario
    precision = body.precision_m
    if precision is None or precision > PRECISION_MAXIMA_CERCA_METROS:
        return

    for reserva in destino.listar_puntos_encuentro_aceptados(con, viaje_id):
        try:
            latitud = float(reserva["punto_encuentro_latitud"])
            longitud = float(reserva["punto_encuentro_longitud"])
            distancia = proveedor_rutas.calcular_distancia_m(
                body.latitud, body.longitud, latitud, longitud,
            )
        except (KeyError, TypeError, ValueError, OverflowError):
            continue
        if not math.isfinite(distancia):
            continue

        solicitud_id = str(reserva["id"])
        pasajero_id = str(reserva["pasajero_id"])
        punto = str(reserva["punto_encuentro"] or "tu punto de encuentro")
        cerca_en = reserva["conductor_cerca_notificada_en"]
        afuera_en = reserva["conductor_afuera_notificada_en"]

        if cerca_en is None:
            if distancia <= RADIO_CONDUCTOR_CERCA_METROS:
                if destino.marcar_conductor_cerca(con, solicitud_id, actualizado):
                    enviar(
                        con, pasajero_id, "conductor_cerca",
                        "El conductor está cerca",
                        f"El conductor se está acercando a {punto}. Preparáte para salir.",
                        "viaje_seguimiento", viaje_id,
                    )
            # La llegada se evalúa en otra lectura GPS, nunca en la misma del primer aviso.
            continue

        if afuera_en is not None or distancia > RADIO_CONDUCTOR_AFUERA_METROS:
            continue
        if precision > PRECISION_MAXIMA_AFUERA_METROS:
            continue
        if body.velocidad is not None and body.velocidad > VELOCIDAD_MAXIMA_DETENIDO_M_S:
            continue

        espera_minima = 15.0 if body.velocidad is None else 8.0
        transcurridos = _segundos_transcurridos(str(cerca_en), actualizado)
        if transcurridos is None or transcurridos < espera_minima:
            continue

        if destino.marcar_conductor_afuera(con, solicitud_id, actualizado):
            enviar(
                con, pasajero_id, "conductor_afuera",
                "El conductor está afuera",
                f"El conductor llegó a {punto}. Ya podés acercarte al vehículo.",
                "viaje_seguimiento", viaje_id,
            )



def exigir_acceso_seguimiento(
    con, viaje_id: str, usuario_id: str, repositorio_seguimiento=None, autorizar_rol=None
):
    destino = repositorio if repositorio_seguimiento is None else repositorio_seguimiento
    exigir = exigir_rol if autorizar_rol is None else autorizar_rol
    viaje = destino.obtener_viaje(con, viaje_id)
    if not viaje:
        raise ErrorSeguimiento(404, "Viaje no encontrado.")
    if viaje["conductor_id"] == usuario_id:
        exigir(con, usuario_id, "conductor")
        return viaje
    if not destino.tiene_reserva_aceptada(con, viaje_id, usuario_id):
        raise ErrorSeguimiento(
            403, "Solo el conductor y los pasajeros con reserva aceptada pueden ver el seguimiento."
        )
    return viaje


def obtener_viaje_autorizado(viaje_id: str, usuario: dict[str, Any]):
    """Fachada compatible consumida también por el transporte WebSocket."""
    return GestorSeguimientoViaje().obtener_viaje_autorizado(viaje_id, usuario)


def iniciar_seguimiento(
    viaje_id: str, usuario: dict[str, Any], prevencion: dict[str, bool],
) -> dict[str, Any]:
    """Fachada del caso de uso; exige la confirmación de seguridad del conductor."""
    return GestorSeguimientoViaje().iniciar(viaje_id, usuario, prevencion)


_CAMPOS_PREVENCION = frozenset({
    "cinturones", "documentacion", "luces", "alcohol", "menores",
    "capacidad", "velocidad", "atencion", "vehiculo",
})


def _prevencion_completa(prevencion: dict[str, bool]) -> bool:
    return (
        isinstance(prevencion, dict)
        and set(prevencion) == _CAMPOS_PREVENCION
        and all(valor is True for valor in prevencion.values())
    )


def _validar_inicio(viaje) -> None:
    if not viaje:
        raise ErrorSeguimiento(404, "No se encontró un viaje propio.")
    if viaje["estado"] in ("cancelado", "finalizado"):
        raise ErrorSeguimiento(409, "Este viaje no se puede iniciar.")


def _notificar_inicio(
    con, viaje, viaje_id: str, repositorio_seguimiento=None, notificar_usuario=None
) -> None:
    destino = repositorio if repositorio_seguimiento is None else repositorio_seguimiento
    enviar = notificar if notificar_usuario is None else notificar_usuario
    detalle = f"El conductor inició el viaje {viaje['origen']} → {viaje['destino']}."
    for pasajero in destino.listar_pasajeros_aceptados(con, viaje_id):
        registrar_actividad(
            con, pasajero["pasajero_id"], "viaje_en_curso",
            "Tu viaje comenzó", detalle, viaje_id,
        )
        enviar(
            con, pasajero["pasajero_id"], "viaje_en_curso", "Tu viaje comenzó",
            detalle, "viaje_seguimiento", viaje_id,
        )


def actualizar_ubicacion_viaje(
    viaje_id: str, body: PosicionGPSBody, usuario: dict[str, Any]
) -> dict[str, Any]:
    """Fachada compatible del caso de uso de actualización GPS."""
    return GestorSeguimientoViaje().actualizar_ubicacion(viaje_id, body, usuario)


def _exigir_seguimiento_propio(con, viaje_id: str, uid: str, repositorio_seguimiento=None):
    destino = repositorio if repositorio_seguimiento is None else repositorio_seguimiento
    viaje = destino.obtener_viaje_propio(con, viaje_id, uid)
    if not viaje:
        raise ErrorSeguimiento(404, "No se encontró un viaje propio.")
    if viaje["estado"] in ("cancelado", "finalizado"):
        raise ErrorSeguimiento(409, "El viaje ya fue cerrado y no admite nuevas posiciones GPS.")
    seguimiento = destino.obtener_estado(con, viaje_id)
    if not seguimiento or seguimiento["finalizado"]:
        raise ErrorSeguimiento(409, "Iniciá el seguimiento antes de enviar coordenadas GPS.")
    return viaje, seguimiento


def _debe_recalcular_ruta(
    ultima_ruta: str | None, ahora: str | datetime | None = None,
) -> bool:
    """Recalcula ETA con un reloj inyectable y tolera timestamps heredados."""
    if not ultima_ruta:
        return True
    try:
        ultima = datetime.fromisoformat(ultima_ruta.replace("Z", "+00:00"))
        referencia = (
            ahora if isinstance(ahora, datetime)
            else datetime.fromisoformat(ahora.replace("Z", "+00:00"))
            if isinstance(ahora, str)
            else datetime.now(timezone.utc)
        )
        if ultima.tzinfo is None:
            ultima = ultima.replace(tzinfo=timezone.utc)
        if referencia.tzinfo is None:
            referencia = referencia.replace(tzinfo=timezone.utc)
        return (referencia - ultima).total_seconds() >= 45
    except (TypeError, ValueError):
        return True


def _ruta_a_responder(estado) -> dict[str, Any]:
    return {
        "eta_segundos": estado["eta_segundos"],
        "distancia_restante_m": estado["distancia_restante_m"],
        "polyline": estado["polyline"],
        "fuente_eta": "estimacion_anterior",
    }


def _guardar_posicion(
    con, viaje_id: str, body: PosicionGPSBody, ruta: dict[str, Any],
    recalcular: bool, actualizado: str, repositorio_seguimiento=None,
) -> None:
    destino = repositorio if repositorio_seguimiento is None else repositorio_seguimiento
    destino.guardar_posicion(con, viaje_id, {
        "latitud": body.latitud, "longitud": body.longitud,
        "rumbo": body.rumbo, "velocidad": body.velocidad,
        "precision_m": body.precision_m, "actualizado": actualizado,
        "eta_segundos": ruta["eta_segundos"],
        "distancia_restante_m": ruta["distancia_restante_m"],
        "polyline": ruta["polyline"], "recalcular": int(recalcular),
    })


def obtener_seguimiento(viaje_id: str, usuario: dict[str, Any]) -> dict[str, Any]:
    """Fachada compatible del caso de uso de lectura."""
    return GestorSeguimientoViaje().obtener(viaje_id, usuario)


def _presentar_seguimiento(viaje_id: str, viaje, fila) -> dict[str, Any]:
    if not fila:
        return _seguimiento_sin_iniciar(viaje_id, viaje)
    estado = dict(fila)
    return {
        "viaje_id": viaje_id,
        "activo": bool(fila["iniciado"] and not fila["finalizado"] and viaje["estado"] != "finalizado"),
        **{campo: estado.get(campo) for campo in (
            "latitud", "longitud", "rumbo", "velocidad", "precision_m",
            "actualizado", "iniciado", "finalizado", "eta_segundos",
            "distancia_restante_m", "polyline",
        )},
        "fuente_eta": "google_directions" if fila["polyline"] else "estimacion_en_linea_recta",
        "destino_latitud": viaje["destino_latitud"],
        "destino_longitud": viaje["destino_longitud"],
        "estado_viaje": viaje["estado"],
    }


def _seguimiento_sin_iniciar(viaje_id: str, viaje) -> dict[str, Any]:
    return {
        "viaje_id": viaje_id, "activo": False, "latitud": None, "longitud": None,
        "eta_segundos": None, "distancia_restante_m": None, "polyline": None,
        "actualizado": None, "iniciado": None, "finalizado": None,
        "destino_latitud": viaje["destino_latitud"],
        "destino_longitud": viaje["destino_longitud"],
        "estado_viaje": viaje["estado"], "fuente_eta": "sin_iniciar",
    }
