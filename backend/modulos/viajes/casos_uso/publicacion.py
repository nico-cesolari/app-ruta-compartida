# Archivo: backend/modulos/viajes/casos_uso/publicacion.py
"""Caso de uso para publicar un viaje y preparar sus recursos iniciales."""
from __future__ import annotations

import json
import unicodedata
import uuid
from typing import Any

from compartido.dinero import a_centavos, desde_centavos
from compartido.moneda import obtener_adaptador
from compartido.persistencia import conexion, bloquear_recurso
from compartido.fechas import fecha_local_calendario
from modulos.viajes.utilidades import ahora_iso, normalizar_metodos_pago, validar_fecha
from modulos.identidad.api import exigir_rol
from modulos.viajes.consultas_viajes import obtener_viaje
from modulos.viajes.casos_uso.actividades import registrar_actividad
from modulos.viajes.estrategias_extremos import validar_extremo
from modulos.viajes.asientos import (
    clasificar_tipo_vehiculo, generar_layout_asientos, modelo_para_layout, normalizar_layout_asientos,
)
from modulos.viajes.estados_viaje import EstadoViaje
from modulos.viajes.modelos import ViajeBody
from modulos.viajes.persistencia import publicacion as repositorio
from modulos.identidad.api import obtener_vehiculo_activo_para_publicacion


class ErrorPublicacion(ValueError):
    """Error de validación del caso de uso de publicación."""


class ConflictoMonedaPublicacion(ErrorPublicacion):
    """La moneda cambió desde que el cliente presentó el precio."""


class GestorPublicacionViaje:
    """Controlador GRASP que coordina el caso de uso publicar viaje."""

    def __init__(
        self, abrir_conexion=None, repositorio_publicacion=None,
        autorizar_rol=None, bloquear=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_publicacion or repositorio
        self._autorizar_rol = autorizar_rol or exigir_rol
        self._bloquear = bloquear or bloquear_recurso

    # CU-005: Coordina la validación y publicación de un viaje ofrecido por el conductor.
    def ejecutar_lote(
        self, body: ViajeBody, fechas_salida: list[str], usuario: dict[str, Any],
    ) -> list[dict[str, Any]]:
        """Publica varias salidas individuales en una única transacción."""
        fechas = list(dict.fromkeys(str(fecha).strip() for fecha in fechas_salida))
        if not 1 <= len(fechas) <= 31 or any(not fecha for fecha in fechas):
            raise ErrorPublicacion("Seleccioná entre 1 y 31 fechas de salida válidas.")
        sufijo_horario = body.fecha_salida[10:]
        if not sufijo_horario.startswith("T"):
            raise ErrorPublicacion("La publicación por varias fechas requiere una hora de salida válida.")
        cuerpos = [
            body.model_copy(update={"fecha_salida": fecha + sufijo_horario})
            for fecha in fechas
        ]
        instantes = [_validar_publicacion(item) for item in cuerpos]
        if len(set(instantes)) != len(instantes):
            raise ErrorPublicacion("No repitas una fecha y hora de salida.")
        viajes: list[dict[str, Any]] = []
        with self._abrir_conexion() as con:
            for item, fecha in zip(cuerpos, instantes):
                viaje_id = uuid.uuid4().hex
                self._bloquear(con, f"cuenta:{usuario['google_id']}")
                self._autorizar_rol(con, usuario["google_id"], "conductor")
                vehiculo = obtener_vehiculo_activo_para_publicacion(con, usuario["google_id"], item.vehiculo_id)
                item = item.model_copy(update={"tipo_vehiculo": vehiculo["tipo_vehiculo"]})
                modelo = vehiculo["marca_modelo"]
                _validar_capacidad_vehiculo(item, modelo, vehiculo.get("asientos_pasajeros"))
                origen, destino = _resolver_extremos(con, item)
                datos = _datos_viaje(item, usuario["google_id"], viaje_id, fecha, origen, destino)
                datos.update({
                    "vehiculo_id": vehiculo.get("id"),
                    "vehiculo_marca_modelo_snapshot": vehiculo.get("marca_modelo"),
                    "vehiculo_anio_snapshot": vehiculo.get("anio"),
                    "vehiculo_patente_snapshot": vehiculo.get("patente"),
                    "vehiculo_color_snapshot": vehiculo.get("color"),
                    "vehiculo_foto_snapshot": vehiculo.get("foto_vehiculo"),
                    "vehiculo_version_snapshot": vehiculo.get("version"),
                })
                self._repositorio.insertar_viaje(con, datos)
                layout, bloqueados, ocupados_conductor, disponibles, estado = _preparar_asientos(item, modelo)
                _guardar_asientos(con, viaje_id, layout, bloqueados, disponibles, estado, self._repositorio, ocupados_conductor)
                self._repositorio.insertar_paradas(con, _datos_paradas(item.paradas, viaje_id, usuario["google_id"]))
                registrar_actividad(con, usuario["google_id"], "viaje_publicado", "Publicaste un viaje", f"{origen[0]} → {destino[0]}", viaje_id)
                viajes.append(obtener_viaje(con, viaje_id))
        return viajes

    def ejecutar(self, body: ViajeBody, usuario: dict[str, Any]) -> dict[str, Any]:
        fecha = _validar_publicacion(body)
        viaje_id = uuid.uuid4().hex
        with self._abrir_conexion() as con:
            # La misma clave que usa Identidad al dar de baja impide publicar
            # un viaje después de que la cuenta haya sido anonimizada.
            self._bloquear(con, f"cuenta:{usuario['google_id']}")
            self._autorizar_rol(con, usuario["google_id"], "conductor")
            vehiculo = obtener_vehiculo_activo_para_publicacion(
                con, usuario["google_id"], body.vehiculo_id,
            )
            # El tipo que determina el layout se toma del vehículo registrado,
            # nunca de un valor libre enviado por el cliente.
            body = body.model_copy(update={"tipo_vehiculo": vehiculo["tipo_vehiculo"]})
            modelo = vehiculo["marca_modelo"]
            _validar_capacidad_vehiculo(body, modelo, vehiculo.get('asientos_pasajeros'))
            origen, destino = _resolver_extremos(con, body)
            datos = _datos_viaje(body, usuario["google_id"], viaje_id, fecha, origen, destino)
            if vehiculo:
                datos.update({
                    "vehiculo_id": vehiculo.get("id"),
                    "vehiculo_marca_modelo_snapshot": vehiculo.get("marca_modelo"),
                    "vehiculo_anio_snapshot": vehiculo.get("anio"),
                    "vehiculo_patente_snapshot": vehiculo.get("patente"),
                    "vehiculo_color_snapshot": vehiculo.get("color"),
                    "vehiculo_foto_snapshot": vehiculo.get("foto_vehiculo"),
                    "vehiculo_version_snapshot": vehiculo.get("version"),
                })
            self._repositorio.insertar_viaje(con, datos)
            layout, bloqueados, ocupados_conductor, disponibles, estado = _preparar_asientos(body, modelo)
            _guardar_asientos(
                con, viaje_id, layout, bloqueados, disponibles, estado,
                self._repositorio, ocupados_conductor,
            )
            self._repositorio.insertar_paradas(con, _datos_paradas(body.paradas, viaje_id, usuario["google_id"]))
            registrar_actividad(con, usuario["google_id"], "viaje_publicado",
                                "Publicaste un viaje", f"{origen[0]} → {destino[0]}", viaje_id)
            return obtener_viaje(con, viaje_id)


def publicar_viaje(body: ViajeBody, usuario: dict[str, Any]) -> dict[str, Any]:
    """Fachada compatible; delega la coordinación al gestor del caso de uso."""
    return GestorPublicacionViaje().ejecutar(body, usuario)


def _validar_publicacion(body: ViajeBody) -> str:
    fecha = validar_fecha(body.fecha_salida, "fecha_salida")
    # RN-010: Un viaje solo puede publicarse con una fecha y hora de salida futuras.
    if fecha <= ahora_iso():
        raise ErrorPublicacion("La salida debe ser una fecha futura.")
    _validar_condiciones(body)
    return fecha


def _contar_caracteres_alfanumericos_unicode(texto: str) -> int:
    """Cuenta letras y números Unicode sin considerar emojis ni puntuación."""
    return sum(
        unicodedata.category(caracter)[0] in {"L", "N"}
        for caracter in texto
    )


def _validar_condiciones(body: ViajeBody) -> None:
    # RN-063: Las condiciones deben contener texto comprensible, no solo símbolos.
    if body.acepta_mascotas and _contar_caracteres_alfanumericos_unicode(body.condiciones_mascotas) < 3:
        raise ErrorPublicacion(
            "Si aceptás mascotas, describí las condiciones con al menos tres letras o números."
        )
    # RN-063: Se aplica la misma regla al coordinar el traslado de bebés.
    if body.acepta_bebes and _contar_caracteres_alfanumericos_unicode(body.condiciones_bebes) < 3:
        raise ErrorPublicacion(
            "Si aceptás bebés, indicá las condiciones con al menos tres letras o números."
        )


def _validar_capacidad_vehiculo(
    body: ViajeBody,
    modelo: str | None,
    capacidad_registrada: int | None = None,
) -> None:
    """Evita publicar más plazas que las registradas para el vehículo."""
    tipo = clasificar_tipo_vehiculo(modelo_para_layout(body.tipo_vehiculo, modelo))

    if capacidad_registrada is not None:
        capacidad = int(capacidad_registrada)
        if body.asientos_totales > capacidad:
            raise ErrorPublicacion(
                f"Este vehículo tiene {capacidad} asientos para pasajeros registrados. "
                "Reducí la cantidad de asientos del viaje."
            )

    if tipo == "camion" and body.asientos_totales > 2:
        raise ErrorPublicacion(
            "La cabina de un camión admite hasta dos plazas para pasajeros, además del conductor."
        )


def _resolver_extremos(con, body: ViajeBody):
    origen = validar_extremo(con, body.origen_tipo, body.origen, body.origen_evento_id, "el origen")
    destino = validar_extremo(con, body.destino_tipo, body.destino, body.destino_evento_id, "el destino")
    _validar_extremos_distintos(body, origen, destino)
    return origen, destino


def _validar_extremos_distintos(body: ViajeBody, origen, destino) -> None:
    son_lugares_iguales = (
        body.origen_tipo == "lugar" and body.destino_tipo == "lugar"
        and origen[0].strip().casefold() == destino[0].strip().casefold()
    )
    # RN-010: El origen y el destino de un viaje deben ser diferentes.
    if son_lugares_iguales:
        raise ErrorPublicacion("El origen y el destino no pueden ser el mismo lugar.")
    son_eventos_iguales = (
        body.origen_tipo == "evento" and body.destino_tipo == "evento"
        and origen[1] == destino[1]
    )
    # RN-010: Un viaje no puede tener el mismo evento como origen y destino.
    if son_eventos_iguales:
        raise ErrorPublicacion("El origen y destino no pueden ser el mismo evento.")


def _datos_viaje(body, conductor_id: str, viaje_id: str, fecha: str, origen, destino):
    datos = _datos_recorrido(body, conductor_id, viaje_id, fecha, origen, destino)
    datos.update(_datos_capacidad(body))
    datos.update(_datos_condiciones(body))
    datos.update(_datos_coordenadas(body))
    datos["reserva_automatica"] = int(body.reserva_automatica)
    datos["polyline_ruta"] = body.polyline_ruta
    return datos


def _datos_recorrido(body, conductor_id: str, viaje_id: str, fecha: str, origen, destino):
    return {
        "id": viaje_id, "conductor_id": conductor_id, "fecha_salida": fecha,
        "fecha_salida_local": fecha_local_calendario(fecha),
        "origen_tipo": body.origen_tipo, "origen": origen[0], "origen_evento_id": origen[1],
        "destino_tipo": body.destino_tipo, "destino": destino[0], "destino_evento_id": destino[1],
        "estado": "publicado", "creado": ahora_iso(),
    }


def _datos_capacidad(body: ViajeBody) -> dict[str, Any]:
    moneda_codigo = obtener_adaptador().codigo
    moneda_cliente = (getattr(body, "moneda_codigo", None) or "").strip().upper()
    if moneda_cliente and moneda_cliente != moneda_codigo:
        raise ConflictoMonedaPublicacion(
            "La moneda habilitada cambió mientras preparabas el viaje. Volvé al precio y revisá el importe antes de publicar."
        )
    precio_centavos = a_centavos(
        body.precio_por_asiento, codigo=moneda_codigo,
    )
    return {
        "asientos_totales": body.asientos_totales,
        "asientos_disponibles": body.asientos_totales,
        "precio_por_asiento": desde_centavos(precio_centavos, codigo=moneda_codigo),
        "precio_por_asiento_centavos": precio_centavos,
        "moneda_precio_codigo": moneda_codigo,
        "descripcion": body.descripcion.strip(),
        "tipo_vehiculo": body.tipo_vehiculo,
        "metodos_pago": json.dumps(normalizar_metodos_pago(body.metodos_pago), ensure_ascii=False),
    }


def _datos_condiciones(body: ViajeBody) -> dict[str, Any]:
    return {
        "acepta_paquetes": int(body.acepta_paquetes),
        "acepta_equipaje": int(body.acepta_equipaje),
        "acepta_mascotas": int(body.acepta_mascotas),
        "condiciones_mascotas": body.condiciones_mascotas.strip() if body.acepta_mascotas else "",
        "acepta_bebes": int(body.acepta_bebes),
        "condiciones_bebes": body.condiciones_bebes.strip() if body.acepta_bebes else "",
    }


def _datos_coordenadas(body: ViajeBody) -> dict[str, Any]:
    return {
        "origen_latitud": body.origen_latitud, "origen_longitud": body.origen_longitud,
        "destino_latitud": body.destino_latitud, "destino_longitud": body.destino_longitud,
    }


def _preparar_asientos(body: ViajeBody, modelo: str | None):
    modelo_layout = modelo_para_layout(body.tipo_vehiculo, modelo)
    layout = _resolver_layout(body, modelo_layout)
    bloqueados = _validar_asientos_iniciales(layout, body.asientos_no_disponibles)
    ocupados_conductor = _validar_asientos_iniciales(
        layout, body.asientos_ocupados_conductor, etiqueta="ocupado",
    )
    if set(bloqueados).intersection(ocupados_conductor):
        raise ErrorPublicacion("Un asiento no puede estar deshabilitado y ocupado a la vez.")
    disponibles = body.asientos_totales - len(bloqueados) - len(ocupados_conductor)
    estado = EstadoViaje.desde("publicado").ajustar_disponibilidad(disponibles)
    return layout, bloqueados, ocupados_conductor, disponibles, estado.valor


def _resolver_layout(body: ViajeBody, modelo: str | None) -> list[dict]:
    if not body.layout_asientos:
        return generar_layout_asientos(body.asientos_totales, modelo)
    candidato = normalizar_layout_asientos(body.layout_asientos)
    cantidad = sum(1 for asiento in candidato if asiento["rol"] != "conductor")
    if cantidad == body.asientos_totales:
        return candidato
    return generar_layout_asientos(body.asientos_totales, modelo)


def _validar_asientos_iniciales(
    layout: list[dict], identificadores: list[str], etiqueta: str = "no disponibles",
) -> list[str]:
    ids_pasajeros = {asiento["id"] for asiento in layout if asiento.get("rol") == "pasajero"}
    if len(set(identificadores)) != len(identificadores):
        raise ErrorPublicacion(f"Hay asientos {etiqueta} repetidos.")
    if any(asiento_id not in ids_pasajeros for asiento_id in identificadores):
        raise ErrorPublicacion(f"Uno de los asientos {etiqueta} no pertenece al plano de este vehículo.")
    return identificadores


def _guardar_asientos(
    con, viaje_id: str, layout, bloqueados, disponibles: int, estado: str,
    repositorio_publicacion=None, ocupados_conductor: list[str] | None = None,
) -> None:
    destino = repositorio if repositorio_publicacion is None else repositorio_publicacion
    destino.guardar_asientos_iniciales(
        con, viaje_id, json.dumps(layout, ensure_ascii=False),
        json.dumps(bloqueados, ensure_ascii=False), disponibles, estado,
        json.dumps(ocupados_conductor or [], ensure_ascii=False),
    )


def _normalizar_paradas(paradas: list[str]) -> list[str]:
    nombres = []
    for nombre in paradas:
        normalizado = nombre.strip()
        if len(normalizado) < 2 or len(normalizado) > 160:
            raise ErrorPublicacion("Cada parada debe tener entre 2 y 160 caracteres.")
        if normalizado.casefold() not in {item.casefold() for item in nombres}:
            nombres.append(normalizado)
    return nombres


def _datos_paradas(paradas: list[str], viaje_id: str, conductor_id: str) -> list[dict[str, Any]]:
    return [
        _datos_parada(nombre, viaje_id, conductor_id, orden)
        for orden, nombre in enumerate(_normalizar_paradas(paradas), start=1)
    ]


def _datos_parada(nombre: str, viaje_id: str, conductor_id: str, orden: int) -> dict[str, Any]:
    return {
        "id": uuid.uuid4().hex, "viaje_id": viaje_id, "conductor_id": conductor_id,
        "orden": orden, "nombre": nombre, "creado": ahora_iso(), "actualizado": ahora_iso(),
    }
