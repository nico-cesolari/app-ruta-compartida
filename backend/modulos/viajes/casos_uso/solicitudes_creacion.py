# Archivo: backend/modulos/viajes/casos_uso/solicitudes_creacion.py
"""Caso de uso para crear solicitudes de reserva."""
from __future__ import annotations

import hashlib
import json
import uuid
from datetime import datetime
from typing import Any

from compartido.persistencia import (
    conexion, bloquear_recurso, bloquear_recursos, IntegrityError,
)
from modulos.notificaciones.api import notificar
from modulos.mensajeria.api import asegurar_conversacion_viaje
from modulos.viajes.estado_asientos import (
    estado_asientos, sincronizar_disponibilidad_viaje,
)
from modulos.identidad.api import exigir_rol
from modulos.viajes.normalizacion_pasajeros import normalizar_pasajeros
from modulos.viajes.presentadores import presentar_solicitud
from modulos.viajes.casos_uso.actividades import registrar_actividad
from modulos.viajes.modelos import PasajeroBody, SolicitudBody
from modulos.viajes.utilidades import ahora_iso, normalizar_metodos_pago
from modulos.viajes.persistencia import solicitudes_creacion as repositorio
from modulos.viajes.persistencia import solicitudes as repositorio_reservas
from modulos.viajes.casos_uso.bloqueos import exigir_sin_bloqueo
from modulos.viajes.errores import ErrorReglaViaje
from modulos.viajes.politicas_solapamiento import (
    identidades_reserva_existente as _identidades_reserva_existente,
    identidad_guardada as _identidad_guardada,
    hash_identidad_reserva as _hash_identidad_reserva,
    instante_utc as _instante_utc,
    fecha_futura as _fecha_futura,
    intervalo_viaje as _intervalo_viaje,
    intervalos_se_superponen as _intervalos_se_superponen,
    ventana_inicios_candidatos as _ventana_inicios_candidatos,
)

_BLOQUEAR_RECURSO_POR_DEFECTO = bloquear_recurso


class ErrorSolicitudCreacion(Exception):
    """Error de validación o conflicto al crear una reserva."""

    def __init__(self, codigo: int, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje


class GestorCreacionSolicitud:
    """Controlador GRASP que coordina la creación de una solicitud de reserva."""

    def __init__(self, abrir_conexion=None, bloquear=None, autorizar_rol=None):
        self._abrir_conexion = abrir_conexion or conexion
        self._bloquear = bloquear or bloquear_recurso
        self._autorizar_rol = autorizar_rol or exigir_rol

    # CU-006: Orquesta la creación de una solicitud de reserva para uno o más asientos.
    def ejecutar(
        self, viaje_id: str, body: SolicitudBody, usuario: dict[str, Any],
        clave_idempotencia: str | None = None,
    ) -> dict[str, Any]:
        uid, solicitud_id = usuario["google_id"], uuid.uuid4().hex
        clave_hash = _hash_clave_idempotencia(clave_idempotencia)
        huella = _huella_solicitud(viaje_id, body) if clave_hash else None
        with self._abrir_conexion() as con:
            # La baja de cuenta adquiere esta misma clave antes de limpiar sus reservas.
            # Mantener cuenta -> viaje evita insertar reservas después de anonimizar al pasajero.
            self._bloquear(con, f"cuenta:{uid}")
            self._bloquear(con, f"viaje:{viaje_id}")
            self._autorizar_rol(con, uid, "pasajero")
            if clave_hash:
                # La clave se bloquea además del viaje: dos reintentos concurrentes
                # incluso sobre viajes distintos no pueden crear dos solicitudes.
                self._bloquear(con, f"idempotencia-reserva:{uid}:{clave_hash}")
                existente = repositorio.obtener_idempotencia(con, uid, clave_hash)
                if existente:
                    if existente["huella_solicitud"] != huella:
                        raise ErrorSolicitudCreacion(
                            409, "La clave de idempotencia ya fue utilizada con otros datos.",
                        )
                    fila_existente = repositorio.obtener_solicitud(
                        con, existente["solicitud_id"],
                    )
                    if not fila_existente:
                        raise ErrorSolicitudCreacion(
                            409, "La clave de idempotencia ya fue consumida.",
                        )
                    return presentar_solicitud(fila_existente)
            viaje = _validar_viaje(con, viaje_id, uid, body)
            try:
                exigir_sin_bloqueo(con, uid, viaje["conductor_id"])
            except ErrorReglaViaje as error:
                raise ErrorSolicitudCreacion(403, error.mensaje) from error
            detalles = _detalles_acompanantes(body)
            metodo, metodos = _metodo_pago(viaje, body)
            _exigir_solicitud_inactiva(con, viaje_id, uid)
            asientos = _elegir_asientos(con, viaje, body)
            pasajeros = _preparar_pasajeros(con, usuario, body, metodos, metodo)
            identidades_hash = _bloquear_identidades_pasajeros(
                con, pasajeros, self._bloquear,
            )
            _validar_superposicion(con, viaje, pasajeros, identidades_hash)
            fila = _guardar_solicitud(
                con, viaje, body, usuario, solicitud_id, asientos, pasajeros,
                metodo, detalles, reserva_automatica=bool(dict(viaje).get("reserva_automatica", 0)),
            )
            if clave_hash and huella:
                repositorio.registrar_idempotencia(
                    con, uid, clave_hash, huella, solicitud_id, creado=ahora_iso(),
                )
        return presentar_solicitud(fila)


def solicitar_reserva(
    viaje_id: str, body: SolicitudBody, usuario: dict[str, Any],
    clave_idempotencia: str | None = None,
) -> dict[str, Any]:
    """Fachada compatible del caso de uso de creación."""
    return GestorCreacionSolicitud().ejecutar(
        viaje_id, body, usuario, clave_idempotencia,
    )

def _hash_clave_idempotencia(clave: str | None) -> str | None:
    """Valida y anonimiza la clave enviada por el cliente."""
    if clave is None:
        return None
    valor = clave.strip()
    if not 8 <= len(valor) <= 128 or any(ord(caracter) < 33 or ord(caracter) > 126 for caracter in valor):
        raise ErrorSolicitudCreacion(
            400, "La clave de idempotencia debe tener entre 8 y 128 caracteres imprimibles.",
        )
    return hashlib.sha256(valor.encode("utf-8")).hexdigest()


def _huella_solicitud(viaje_id: str, body: SolicitudBody) -> str:
    """Genera una huella estable del contenido semántico de la solicitud."""
    if hasattr(body, "model_dump"):
        contenido = body.model_dump(mode="json")
    else:
        contenido = json.loads(body.json())
    serializado = json.dumps(
        {"viaje_id": viaje_id, "body": contenido},
        sort_keys=True, ensure_ascii=False, separators=(",", ":"),
    )
    return hashlib.sha256(serializado.encode("utf-8")).hexdigest()


def _fecha_salida_futura(fecha_salida: Any, ahora: Any = None) -> bool:
    """Compara instantes reales en UTC; nunca compara timestamps ISO como texto."""
    return _fecha_futura(fecha_salida, ahora if ahora is not None else ahora_iso())


def _validar_viaje(con, viaje_id: str, uid: str, body: SolicitudBody):
    viaje = repositorio.obtener_viaje(con, viaje_id)
    if not viaje:
        raise ErrorSolicitudCreacion(404, "Viaje no encontrado.")
    # RN-060: Una persona no puede reservar ni solicitar plazas en su propio viaje.
    if viaje["conductor_id"] == uid:
        raise ErrorSolicitudCreacion(400, "No podés reservar tu propio viaje.")
    # RN-012: Comparar timestamps como instantes evita errores entre offsets distintos.
    if viaje["estado"] != "publicado" or not _fecha_salida_futura(viaje["fecha_salida"]):
        raise ErrorSolicitudCreacion(409, "Este viaje ya no acepta reservas.")
    _validar_admisiones(viaje, body)
    return viaje


def _validar_admisiones(viaje, body: SolicitudBody) -> None:
    # RN-063: El pasajero solo puede viajar con mascotas si el conductor lo habilitó en ese viaje.
    if body.viaja_con_mascota and not bool(viaje["acepta_mascotas"]):
        raise ErrorSolicitudCreacion(409, "Este conductor no acepta mascotas en este viaje.")
    # RN-063: El pasajero solo puede viajar con bebés si el conductor lo habilitó en ese viaje.
    if body.viaja_con_bebe and not bool(viaje["acepta_bebes"]):
        raise ErrorSolicitudCreacion(409, "Este conductor no acepta bebés en este viaje.")


def _detalles_acompanantes(body: SolicitudBody) -> dict[str, Any]:
    mascotas = body.cantidad_mascotas if body.viaja_con_mascota else 0
    bebes = body.cantidad_bebes if body.viaja_con_bebe else 0
    _validar_cantidades_acompanantes(body, mascotas, bebes)
    return {
        "cantidad_mascotas": mascotas,
        "cantidad_bebes": bebes,
        "detalle_mascotas": body.detalle_mascotas.strip() if mascotas else "",
        "detalle_bebes": body.detalle_bebes.strip() if bebes else "",
    }


def _validar_cantidades_acompanantes(
    body: SolicitudBody, mascotas: int, bebes: int
) -> None:
    # RN-063: Se permite como máximo una mascota por pasajero/asiento reservado.
    if mascotas > body.cantidad_asientos:
        raise ErrorSolicitudCreacion(422, "Solo se permite una mascota por pasajero reservado.")
    # RN-063: Se permite como máximo un bebé por pasajero/asiento reservado.
    if bebes > body.cantidad_asientos:
        raise ErrorSolicitudCreacion(422, "Solo se permite un bebé por pasajero reservado.")
    if body.viaja_con_mascota:
        # RN-063: Si se declara que viaja con mascota, debe indicarse al menos una.
        if mascotas < 1:
            raise ErrorSolicitudCreacion(422, "Indicá cuántas mascotas viajan.")
        # RN-063: La solicitud debe describir la mascota y cómo viajará.
        if len(body.detalle_mascotas.strip()) < 3:
            raise ErrorSolicitudCreacion(422, "Contanos qué tipo o tamaño de mascota llevás y cómo viajará.")
    if body.viaja_con_bebe:
        # RN-063: Si se declara que viaja con bebé, debe indicarse al menos uno.
        if bebes < 1:
            raise ErrorSolicitudCreacion(422, "Indicá cuántos bebés viajan.")
        # RN-063: El pasajero debe confirmar que coordinó espacio y sistema de retención infantil con el conductor.
        if not body.confirmo_condiciones_bebe:
            raise ErrorSolicitudCreacion(422, "Confirmá que coordinaste con el conductor el espacio y el sistema de retención infantil adecuado.")


def _metodo_pago(viaje, body: SolicitudBody) -> tuple[str, list[str]]:
    metodos = normalizar_metodos_pago(viaje["metodos_pago"])
    metodo = body.metodo_pago or metodos[0]
    # RN-064: Cada pasajero debe elegir un método de pago aceptado por el conductor.
    if metodo not in metodos:
        raise ErrorSolicitudCreacion(422, "Elegí un método de pago aceptado por el conductor.")
    return metodo, metodos


def _exigir_solicitud_inactiva(con, viaje_id: str, pasajero_id: str) -> None:
    # RN-023: Un pasajero no puede mantener más de una solicitud pendiente o aceptada para el mismo viaje.
    if repositorio.tiene_solicitud_activa(con, viaje_id, pasajero_id):
        raise ErrorSolicitudCreacion(409, "Ya tenés una solicitud pendiente o aceptada para este viaje.")


def _elegir_asientos(con, viaje, body: SolicitudBody) -> list[str]:
    estado = estado_asientos(con, viaje["id"], viaje["layout_asientos"])
    ids = [item["id"] for item in estado["layout_asientos"] if item["rol"] != "conductor"]
    bloqueados = set(estado["asientos_bloqueados"])
    capacidad = int(estado["asientos_disponibles"])
    # RN-022: La cantidad solicitada no puede superar los asientos actualmente disponibles.
    if body.cantidad_asientos > capacidad:
        detalle = f"Quedan {capacidad} lugares disponibles considerando lugares ocupados, bloqueados y solicitudes pendientes."
        raise ErrorSolicitudCreacion(409, detalle)
    elegidos = body.asientos_ids if body.asientos_ids is not None else [
        seat_id for seat_id in ids if seat_id not in bloqueados
    ][:body.cantidad_asientos]
    _validar_asientos_elegidos(body, ids, bloqueados, elegidos)
    return elegidos


def _validar_asientos_elegidos(
    body: SolicitudBody, ids: list[str], bloqueados: set[str], elegidos: list[str]
) -> None:
    # RN-022: La cantidad de identificadores de asiento debe coincidir con la cantidad solicitada.
    if body.asientos_ids is not None and len(elegidos) != body.cantidad_asientos:
        raise ErrorSolicitudCreacion(422, "La cantidad debe coincidir con los asientos elegidos.")
    # RN-022: Una reserva no puede asignar el mismo asiento más de una vez.
    if len(set(elegidos)) != len(elegidos):
        raise ErrorSolicitudCreacion(422, "No podés elegir el mismo asiento más de una vez.")
    # RN-022: Solo se pueden seleccionar asientos que existan en el vehículo del viaje.
    if any(item not in ids for item in elegidos):
        raise ErrorSolicitudCreacion(422, "Uno de los asientos elegidos no existe para este vehículo.")
    # RN-022: No se pueden solicitar asientos bloqueados u ocupados por otra reserva.
    if any(item in bloqueados for item in elegidos):
        raise ErrorSolicitudCreacion(409, "Uno o más asientos ya fueron solicitados. Actualizá el viaje y elegí otros.")
    # RN-022: La reserva debe contener exactamente un asiento válido por cada plaza solicitada.
    if len(elegidos) != body.cantidad_asientos:
        raise ErrorSolicitudCreacion(409, "No hay suficientes asientos libres configurados en este vehículo.")


def _preparar_pasajeros(
    con, usuario: dict[str, Any], body: SolicitudBody,
    metodos: list[str], metodo: str,
) -> list[dict[str, Any]]:
    uid = usuario["google_id"]
    entradas = _entradas_pasajeros(con, uid, body, usuario.get("nombre"))
    # RN-061: Debe identificarse a cada pasajero incluido en la cantidad de asientos reservados.
    if len(entradas) != body.cantidad_asientos:
        raise ErrorSolicitudCreacion(422, "La cantidad de pasajeros debe coincidir con la cantidad de asientos reservados.")
    pasajeros = normalizar_pasajeros(con, uid, entradas)
    _asignar_metodos_pago(entradas, pasajeros, metodos, metodo)
    _validar_identidades_unicas(pasajeros)
    return pasajeros


def _entradas_pasajeros(
    con, uid: str, body: SolicitudBody, nombre_fallback: str | None
) -> list[PasajeroBody]:
    if body.pasajeros:
        return list(body.pasajeros)
    # RN-061: Cuando se reservan varios asientos, debe identificarse a cada pasajero por separado.
    if body.cantidad_asientos != 1:
        raise ErrorSolicitudCreacion(422, "Identificá a cada pasajero de la reserva antes de enviarla.")
    nombre = repositorio.obtener_nombre_pasajero(con, uid) or nombre_fallback or "Pasajero"
    return [PasajeroBody(usuario_id=uid, nombre=nombre)]


def _asignar_metodos_pago(
    entradas: list[PasajeroBody], pasajeros: list[dict[str, Any]],
    metodos: list[str], metodo: str,
) -> None:
    for entrada, pasajero in zip(entradas, pasajeros):
        pago = entrada.metodo_pago or metodo
        # RN-064: El método elegido por cada pasajero debe estar entre los aceptados para ese viaje.
        if pago not in metodos:
            raise ErrorSolicitudCreacion(422, "Elegí un método de pago que acepte el conductor para cada pasajero.")
        pasajero["metodo_pago"] = pago


def _identidad_pasajero(pasajero: dict[str, Any]) -> tuple | None:
    """Comparte la normalización usada por persistencia y migraciones."""
    return _identidad_guardada(pasajero)


def _hashes_identidades_pasajeros(pasajeros: list[dict[str, Any]]) -> list[str]:
    """Devuelve huellas únicas y ordenadas para consultas y bloqueos."""
    return sorted({
        _hash_identidad_reserva(identidad)
        for pasajero in pasajeros
        if (identidad := _identidad_pasajero(pasajero)) is not None
    })


def _validar_identidades_unicas(pasajeros: list[dict[str, Any]]) -> None:
    identidades = [_identidad_pasajero(item) for item in pasajeros]
    # RN-061: Una misma persona no puede ocupar más de un asiento dentro de la misma solicitud.
    if len(identidades) != len(set(identidades)):
        raise ErrorSolicitudCreacion(422, "No repitas a la misma persona en una reserva.")






def _bloquear_identidades_pasajeros(
    con, pasajeros: list[dict[str, Any]], bloquear=None,
    hashes_adicionales: list[str] | None = None,
) -> list[str]:
    """Serializa por identidad en orden estable y con bloqueo inyectable."""
    adquirir = bloquear or bloquear_recurso
    hashes = sorted(set(
        _hashes_identidades_pasajeros(pasajeros) + list(hashes_adicionales or [])
    ))
    recursos = [
        f"identidad-reserva:{identidad_hash}" for identidad_hash in hashes
    ]
    if adquirir is _BLOQUEAR_RECURSO_POR_DEFECTO:
        # El adaptador PostgreSQL adquiere todos los locks en una sola consulta.
        bloquear_recursos(con, recursos)
    else:
        # Conserva la inyección usada por pruebas y adaptadores alternativos.
        for recurso in recursos:
            adquirir(con, recurso)
    return hashes


def _validar_superposicion(
    con, viaje, pasajeros: list[dict[str, Any]],
    identidades_hash: list[str] | None = None,
) -> None:
    intervalo = _intervalo_viaje(dict(viaje))
    if not intervalo:
        return
    hashes = (
        identidades_hash
        if identidades_hash is not None
        else _hashes_identidades_pasajeros(pasajeros)
    )
    if not hashes:
        return
    identidades = {
        identidad for item in pasajeros
        if (identidad := _identidad_pasajero(item)) is not None
    }
    desde, hasta = _ventana_inicios_candidatos(intervalo)
    reservas = repositorio.listar_reservas_activas_por_identidades(
        con, hashes, desde, hasta,
    )
    for reserva in reservas:
        _validar_reserva_superpuesta(reserva, identidades, intervalo, pasajeros)


def _validar_reserva_superpuesta(
    reserva, identidades: set[tuple], intervalo: tuple[datetime, datetime],
    pasajeros: list[dict[str, Any]],
) -> None:
    coincidencias = identidades.intersection(_identidades_reserva_existente(reserva))
    if not coincidencias:
        return
    existente = _intervalo_viaje(dict(reserva))
    # RN-062: Una persona no puede tener reservas activas en viajes cuyos horarios se superponen.
    if not existente or not _intervalos_se_superponen(intervalo, existente):
        return
    _rechazar_coincidencia(coincidencias, identidades, pasajeros)


def _intervalos_se_superponen(
    solicitado: tuple[datetime, datetime], existente: tuple[datetime, datetime]
) -> bool:
    return solicitado[0] < existente[1] and existente[0] < solicitado[1]


def _rechazar_coincidencia(
    coincidencias: set[tuple], identidades: set[tuple], pasajeros: list[dict[str, Any]]
) -> None:
    indice = next(
        (i for i, identidad in enumerate(map(_identidad_pasajero, pasajeros)) if identidad in coincidencias),
        0,
    )
    nombre = pasajeros[indice].get("nombre_completo") or "Este pasajero"
    mensaje = f"{nombre} ya tiene una solicitud pendiente o aceptada en un viaje que se superpone con este horario."
    raise ErrorSolicitudCreacion(409, mensaje)


def _guardar_solicitud(
    con, viaje, body, usuario, solicitud_id, asientos, pasajeros, metodo, detalles,
    *, reserva_automatica: bool = False,
):
    creado = ahora_iso()
    datos = _datos_solicitud(
        viaje, body, usuario, solicitud_id, asientos, pasajeros, metodo, detalles, creado,
        reserva_automatica=reserva_automatica,
    )
    repositorio.insertar_solicitud(con, datos)
    try:
        repositorio_reservas.registrar_asientos_activos(
            con, viaje["id"], solicitud_id, asientos,
        )
    except IntegrityError as error:
        raise ErrorSolicitudCreacion(
            409,
            "Uno o más asientos dejaron de estar disponibles. Actualizá el viaje y elegí otros.",
        ) from error
    repositorio_reservas.registrar_identidades_activas(
        con, solicitud_id, _hashes_identidades_pasajeros(pasajeros),
    )
    sincronizar_disponibilidad_viaje(con, viaje["id"])
    _asegurar_conversacion(con, viaje, usuario["google_id"], creado)
    if reserva_automatica:
        _notificar_reserva_automatica(con, viaje, body, usuario, solicitud_id)
    else:
        _notificar_solicitud_creada(con, viaje, body, usuario, solicitud_id, detalles)
    return repositorio.obtener_solicitud(con, solicitud_id)


def _datos_solicitud(
    viaje, body, usuario, solicitud_id, asientos, pasajeros, metodo, detalles, creado,
    *, reserva_automatica: bool = False,
) -> dict[str, Any]:
    return {
        "id": solicitud_id, "viaje_id": viaje["id"],
        "pasajero_id": usuario["google_id"], "cantidad_asientos": body.cantidad_asientos,
        "motivo_viaje": body.motivo_viaje,
        "detalle_motivo_viaje": body.detalle_motivo_viaje.strip() if body.motivo_viaje == "otro" else "",
        "asientos_ids": json.dumps(asientos, ensure_ascii=False), "metodo_pago": metodo,
        "pasajeros_json": json.dumps(pasajeros, ensure_ascii=False),
        "viaja_con_mascota": int(body.viaja_con_mascota),
        "cantidad_mascotas": detalles["cantidad_mascotas"],
        "detalle_mascotas": detalles["detalle_mascotas"],
        "viaja_con_bebe": int(body.viaja_con_bebe),
        "cantidad_bebes": detalles["cantidad_bebes"],
        "detalle_bebes": detalles["detalle_bebes"],
        "confirmo_condiciones_bebe": int(body.viaja_con_bebe and body.confirmo_condiciones_bebe),
        "creado": creado, "actualizado": creado,
        "estado": "aceptada" if reserva_automatica else "pendiente",
    }


def _notificar_reserva_automatica(con, viaje, body, usuario, solicitud_id: str) -> None:
    """Confirma y notifica la reserva sin generar una tarea pendiente para el conductor."""
    cantidad = _texto_asientos(body.cantidad_asientos)
    nombre_pasajero = usuario.get("nombre") or "Un pasajero"
    ruta = f"{viaje['origen']} → {viaje['destino']}"
    notificar(
        con, usuario["google_id"], "reserva_aceptada", "Reserva confirmada",
        f"Tu reserva de {cantidad} quedó confirmada automáticamente para {ruta}.",
        "solicitud", solicitud_id,
    )
    notificar(
        con, viaje["conductor_id"], "reserva_aceptada", "Nueva reserva confirmada",
        f"{nombre_pasajero} reservó {cantidad}. La confirmación fue automática.",
        "solicitud", solicitud_id,
    )
    detalle = f"{ruta} · {cantidad}"
    registrar_actividad(
        con, usuario["google_id"], "reserva_aceptada", "Tu reserva fue confirmada", detalle, solicitud_id,
    )
    registrar_actividad(
        con, viaje["conductor_id"], "reserva_aceptada", "Recibiste una reserva confirmada", detalle, solicitud_id,
    )


def _asegurar_conversacion(con, viaje, uid: str, creado: str) -> None:
    asegurar_conversacion_viaje(con, viaje, uid, creado)


def _notificar_solicitud_creada(
    con, viaje, body, usuario, solicitud_id: str, detalles: dict[str, Any],
) -> None:
    nota = _nota_acompanantes(detalles)
    cantidad = _texto_asientos(body.cantidad_asientos)
    notificar(
        con, viaje["conductor_id"], "nueva_solicitud", "Nueva solicitud de reserva",
        f"{usuario.get('nombre') or 'Un pasajero'} solicita {cantidad}.{nota}",
        "solicitud", solicitud_id,
    )
    _registrar_actividades_solicitud(con, viaje, body, usuario["google_id"], solicitud_id)


def _nota_acompanantes(detalles: dict[str, Any]) -> str:
    partes = []
    for campo, singular, plural in (
        ("cantidad_mascotas", "mascota", "mascotas"),
        ("cantidad_bebes", "bebé", "bebés"),
    ):
        cantidad = detalles[campo]
        if cantidad:
            partes.append(f"{cantidad} {singular if cantidad == 1 else plural}")
    return f" También viaja con: {', '.join(partes)}." if partes else ""


def _texto_asientos(cantidad: int) -> str:
    unidad = "asiento" if cantidad == 1 else "asientos"
    return f"{cantidad} {unidad}"


def _registrar_actividades_solicitud(
    con, viaje, body, uid: str, solicitud_id: str,
) -> None:
    ruta = f"{viaje['origen']} → {viaje['destino']}"
    cantidad = _texto_asientos(body.cantidad_asientos)
    detalle = f"{ruta} · {cantidad}"
    registrar_actividad(con, uid, "reserva_solicitada", "Solicitaste una reserva", detalle, solicitud_id)
    registrar_actividad(
        con, viaje["conductor_id"], "reserva_recibida", "Recibiste una reserva",
        detalle, solicitud_id,
    )
