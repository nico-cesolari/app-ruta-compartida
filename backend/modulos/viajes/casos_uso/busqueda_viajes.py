# Archivo: backend/modulos/viajes/casos_uso/busqueda_viajes.py
"""Casos de uso de búsqueda y consulta de viajes del conductor."""
from __future__ import annotations

import base64
import hashlib
import json
import os
from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

from fastapi import HTTPException

from compartido.dinero import centavos_o_legacy, desde_centavos
from compartido.moneda import obtener_adaptador
from compartido.persistencia import conexion
from modulos.viajes.utilidades import (
    ahora_iso, estimar_duracion_minutos_viaje, normalizar_metodos_pago, validar_dia,
)
from modulos.identidad.api import exigir_rol
from modulos.viajes.consultas_viajes import obtener_viaje, obtener_viajes
from modulos.viajes.persistencia import busqueda_viajes as repositorio
from modulos.viajes.persistencia import paradas as persistencia_paradas
from modulos.viajes.persistencia.viajes import obtener_permisos_detalle_viajes
from modulos.viajes.presentadores import presentar_fotos_viaje, presentar_fotos_viajes

ZONA_HORARIA_ARGENTINA = ZoneInfo("America/Argentina/Cordoba")


class ErrorFiltrosViaje(Exception):
    """Error de filtros traducido a HTTP por el router."""


class GestorBusquedaViajes:
    """Controlador del caso de uso de búsqueda paginada de viajes."""

    def __init__(
        self, abrir_conexion=None, repositorio_busqueda=None, reloj=None,
        presentar_imagenes=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_busqueda or repositorio
        self._reloj = reloj or ahora_iso
        self._presentar_imagenes = presentar_imagenes

    # CU-003: Ejecuta la búsqueda paginada de viajes según el trayecto, las fechas y los filtros elegidos.
    def ejecutar(
        self, fecha: str | None, desde: str | None, hasta: str | None,
        origen: str | None, destino: str | None, evento: str | None,
        incluir_completos: bool, cursor: str | None = None, limite: int = 200,
        asientos_minimos: int | None = None,
        franja_horaria: str | None = None,
        tipo_vehiculo: str | None = None,
        acepta_mascotas: bool = False,
        acepta_paquetes: bool = False,
        usuario_id: str | None = None,
    ) -> dict[str, Any]:
        filtros = _normalizar_filtros(
            fecha, desde, hasta, origen, destino, evento,
            asientos_minimos, franja_horaria, tipo_vehiculo,
            acepta_mascotas, acepta_paquetes,
        )
        limite = max(1, min(limite, 200))
        huella_contexto = _huella_contexto_busqueda(
            filtros, incluir_completos, usuario_id,
        )
        posicion = _decodificar_cursor(cursor, huella_contexto)
        with self._abrir_conexion() as con:
            filas = self._repositorio.buscar_viajes(
                con, filtros, incluir_completos,
                datetime.now(ZONA_HORARIA_ARGENTINA).date().isoformat(),
                self._reloj(), cursor=posicion, limite=limite,
                usuario_id=usuario_id,
            )
            pagina = filas[:limite]
            paradas_por_viaje = persistencia_paradas.listar_por_viajes(
                con, [str(fila["id"]) for fila in pagina],
            )
            viajes = [
                _presentar_viaje(
                    con, fila, firmar_fotos=False,
                    paradas=paradas_por_viaje.get(str(fila["id"]), []),
                )
                for fila in pagina
            ]
        # La firma de Storage se ejecuta una vez por lote y fuera de la conexión
        # SQL para no mantener transacciones abiertas durante llamadas de red.
        viajes = presentar_fotos_viajes(
            viajes, presentar_imagenes=self._presentar_imagenes,
        )
        siguiente = (
            _codificar_cursor(pagina[-1], huella_contexto)
            if len(filas) > limite and pagina else None
        )
        return {"viajes": viajes, "siguiente_cursor": siguiente}


def buscar_viajes(
    fecha: str | None, desde: str | None, hasta: str | None,
    origen: str | None, destino: str | None, evento: str | None,
    incluir_completos: bool, cursor: str | None = None, limite: int = 200,
    asientos_minimos: int | None = None,
    franja_horaria: str | None = None,
    tipo_vehiculo: str | None = None,
    acepta_mascotas: bool = False,
    acepta_paquetes: bool = False,
    usuario_id: str | None = None,
) -> dict[str, Any]:
    """Fachada compatible del caso de uso."""
    return GestorBusquedaViajes().ejecutar(
        fecha, desde, hasta, origen, destino, evento, incluir_completos, cursor, limite,
        asientos_minimos, franja_horaria, tipo_vehiculo, acepta_mascotas, acepta_paquetes,
        usuario_id,
    )


def _huella_contexto_busqueda(
    filtros: dict[str, Any], incluir_completos: bool,
    usuario_id: str | None = None,
) -> str:
    """Identifica los filtros que determinan el conjunto y el orden de resultados."""
    contexto = {
        "fecha": filtros.get("fecha"),
        "desde": filtros.get("desde"),
        "hasta": filtros.get("hasta"),
        "origen": filtros.get("origen"),
        "destino": filtros.get("destino"),
        "evento": filtros.get("evento"),
        "asientos_minimos": filtros.get("asientos_minimos"),
        "franja_horaria": filtros.get("franja_horaria"),
        "tipo_vehiculo": filtros.get("tipo_vehiculo"),
        "acepta_mascotas": bool(filtros.get("acepta_mascotas")),
        "acepta_paquetes": bool(filtros.get("acepta_paquetes")),
        "incluir_completos": bool(incluir_completos),
        "usuario_id": usuario_id,
    }
    contenido = json.dumps(
        contexto, ensure_ascii=False, sort_keys=True, separators=(",", ":"),
    ).encode("utf-8")
    return hashlib.sha256(contenido).hexdigest()


def _decodificar_cursor(
    cursor: str | None, huella_contexto: str | None = None,
) -> tuple[str, str] | None:
    if not cursor:
        return None
    if not isinstance(cursor, str) or len(cursor) > 512:
        raise ErrorFiltrosViaje("El cursor de búsqueda no es válido.")
    try:
        relleno = cursor + "=" * (-len(cursor) % 4)
        contenido = base64.b64decode(relleno, altchars=b"-_", validate=True)
        datos = json.loads(contenido.decode("utf-8"))
        if not isinstance(datos, dict):
            raise ValueError("el contenido debe ser un objeto")
        if huella_contexto is not None and (
            datos.get("version") != 2
            or datos.get("contexto") != huella_contexto
        ):
            raise ValueError("el cursor pertenece a otra búsqueda")
        fecha_salida = datos["fecha_salida"]
        viaje_id = datos["id"]
        if not isinstance(fecha_salida, str) or not fecha_salida or len(fecha_salida) > 40:
            raise ValueError("fecha inválida")
        instante = datetime.fromisoformat(fecha_salida.replace("Z", "+00:00"))
        if instante.tzinfo is None or instante.utcoffset() is None:
            raise ValueError("la fecha debe incluir zona horaria")
        if not isinstance(viaje_id, str) or not viaje_id or len(viaje_id) > 128:
            raise ValueError("identificador inválido")
        return fecha_salida, viaje_id
    except (KeyError, TypeError, ValueError, UnicodeDecodeError):
        raise ErrorFiltrosViaje("El cursor de búsqueda no es válido.")


def _codificar_cursor(fila, huella_contexto: str | None = None) -> str:
    datos = {"fecha_salida": str(fila["fecha_salida"]), "id": str(fila["id"])}
    if huella_contexto is not None:
        datos["version"] = 2
        datos["contexto"] = huella_contexto
    contenido = json.dumps(datos, separators=(",", ":")).encode("utf-8")
    return base64.urlsafe_b64encode(contenido).decode("ascii").rstrip("=")


def _decodificar_cursor_viajes_conductor(cursor: str | None):
    if cursor is None or cursor == "":
        return None
    if not isinstance(cursor, str) or len(cursor) > 512:
        raise ErrorFiltrosViaje("El cursor de viajes del conductor no es válido.")
    try:
        relleno = cursor + "=" * (-len(cursor) % 4)
        contenido = base64.b64decode(relleno, altchars=b"-_", validate=True)
        datos = json.loads(contenido.decode("utf-8"))
        grupo = datos["grupo"]
        fecha_salida = datos["fecha_salida"]
        viaje_id = datos["id"]
        if type(grupo) is not int or grupo not in (0, 1):
            raise ValueError("grupo inválido")
        if not isinstance(fecha_salida, str) or not fecha_salida or len(fecha_salida) > 40:
            raise ValueError("fecha inválida")
        instante = datetime.fromisoformat(fecha_salida.replace("Z", "+00:00"))
        if instante.tzinfo is None or instante.utcoffset() is None:
            raise ValueError("la fecha debe incluir zona horaria")
        if not isinstance(viaje_id, str) or not viaje_id or len(viaje_id) > 128:
            raise ValueError("identificador inválido")
        return grupo, fecha_salida, viaje_id
    except (KeyError, TypeError, ValueError, UnicodeDecodeError):
        raise ErrorFiltrosViaje("El cursor de viajes del conductor no es válido.")


def _codificar_cursor_viajes_conductor(posicion: tuple[int, str, str]) -> str:
    grupo, fecha_salida, viaje_id = posicion
    contenido = json.dumps(
        {"grupo": grupo, "fecha_salida": fecha_salida, "id": viaje_id},
        separators=(",", ":"),
    ).encode("utf-8")
    return base64.urlsafe_b64encode(contenido).decode("ascii").rstrip("=")


def _normalizar_filtros(
    fecha, desde, hasta, origen, destino, evento,
    asientos_minimos=None, franja_horaria=None, tipo_vehiculo=None,
    acepta_mascotas=False, acepta_paquetes=False,
):
    filtros = {
        "fecha": validar_dia(fecha, "fecha") if fecha else None,
        "desde": validar_dia(desde, "desde") if desde else None,
        "hasta": validar_dia(hasta, "hasta") if hasta else None,
        "origen": origen, "destino": destino, "evento": evento,
        "asientos_minimos": asientos_minimos,
        "franja_horaria": franja_horaria,
        "tipo_vehiculo": tipo_vehiculo,
        "acepta_mascotas": bool(acepta_mascotas),
        "acepta_paquetes": bool(acepta_paquetes),
    }
    if filtros["desde"] and filtros["hasta"] and filtros["desde"] > filtros["hasta"]:
        raise ErrorFiltrosViaje("'desde' no puede ser posterior a 'hasta'.")
    if asientos_minimos is not None and not 1 <= asientos_minimos <= 20:
        raise ErrorFiltrosViaje("La cantidad mínima de asientos debe estar entre 1 y 20.")
    if franja_horaria not in (None, "manana", "tarde", "noche"):
        raise ErrorFiltrosViaje("La franja horaria no es válida.")
    if tipo_vehiculo not in (None, "auto", "colectivo", "trafic", "camion"):
        raise ErrorFiltrosViaje("El tipo de vehículo no es válido.")
    return filtros


def _normalizar_indicadores_conductor_demo(viaje: dict[str, Any]) -> None:
    """Evita presentar verificaciones y métricas inventadas como reales."""
    if not bool(viaje.get("es_demo")):
        return
    viaje["conductor_verificado"] = False
    viaje["conductor_viajes"] = 0
    viaje["valoracion"] = None
    viaje["conductor_calificaciones"] = 0


def _presentar_viaje(
    con, fila, presentar_foto=None, *, firmar_fotos: bool = True,
    paradas: list[str] | None = None,
) -> dict[str, Any]:
    viaje = dict(fila)
    viaje["paradas"] = list(paradas or [])
    _normalizar_indicadores_conductor_demo(viaje)
    if (os.getenv("APP_ENV") or "production").strip().lower() not in {"development", "test"}:
        viaje.pop("es_demo", None)
    _normalizar_extremos(viaje)
    _normalizar_duracion(viaje)
    _normalizar_condiciones(viaje)
    _normalizar_precio_por_asiento(viaje)
    _normalizar_pagos(viaje)
    if firmar_fotos:
        viaje = presentar_fotos_viaje(viaje, presentar_foto)
    viaje["asientos_disponibles"] = max(0, int(viaje.get("asientos_disponibles") or 0))
    for campo in (
        "layout_asientos", "asientos_no_disponibles",
        "asientos_ocupados_conductor",
    ):
        viaje.pop(campo, None)
    return viaje


def _normalizar_extremos(viaje: dict[str, Any]) -> None:
    viaje["origen"] = viaje.pop("origen_evento_nombre") or viaje["origen"]
    viaje["destino"] = viaje.pop("destino_evento_nombre") or viaje["destino"]


def _normalizar_duracion(viaje: dict[str, Any]) -> None:
    coordenadas = (
        viaje.get("origen_latitud"), viaje.get("origen_longitud"),
        viaje.get("destino_latitud"), viaje.get("destino_longitud"),
    )
    viaje["duracion_minutos"] = estimar_duracion_minutos_viaje(*coordenadas)


def _normalizar_precio_por_asiento(viaje: dict[str, Any]) -> None:
    moneda_codigo = str(
        viaje.get("moneda_precio_codigo") or "ARS"
    ).strip().upper()
    try:
        adaptador = obtener_adaptador(moneda_codigo)
    except ValueError as error:
        raise HTTPException(
            status_code=409,
            detail=f"No está disponible el adapter de la moneda histórica {moneda_codigo} del viaje.",
        ) from error
    centavos = centavos_o_legacy(
        viaje.get("precio_por_asiento_centavos"),
        viaje.get("precio_por_asiento", 0),
        codigo=moneda_codigo,
    )
    viaje["precio_por_asiento"] = desde_centavos(
        centavos, codigo=moneda_codigo,
    )
    viaje["moneda_codigo"] = moneda_codigo
    viaje["moneda_simbolo"] = adaptador.simbolo
    viaje["moneda_decimales"] = adaptador.decimales
    viaje.pop("moneda_precio_codigo", None)
    viaje.pop("precio_por_asiento_centavos", None)


def _normalizar_condiciones(viaje: dict[str, Any]) -> None:
    for campo in ("acepta_paquetes", "acepta_mascotas", "acepta_bebes"):
        viaje[campo] = bool(viaje.get(campo, 0))
    for campo in ("condiciones_mascotas", "condiciones_bebes"):
        viaje[campo] = str(viaje.get(campo) or "")


def _normalizar_pagos(viaje: dict[str, Any]) -> None:
    viaje["metodos_pago"] = normalizar_metodos_pago(viaje.get("metodos_pago"))
    viaje["metodo_pago"] = viaje["metodos_pago"][0]


def consultar_viajes(
    viaje_ids: list[str], usuario_id: str | None = None,
) -> dict[str, dict[str, Any]]:
    """Consulta hasta 100 viajes y, en HTTP, limita resultados a los visibles."""
    ids = list(dict.fromkeys(
        str(viaje_id).strip()
        for viaje_id in viaje_ids
        if isinstance(viaje_id, str) and str(viaje_id).strip()
    ))
    if len(ids) > 100:
        raise ErrorFiltrosViaje("Se pueden consultar hasta 100 viajes por solicitud.")
    if not ids:
        return {}
    with conexion() as con:
        permisos = (
            obtener_permisos_detalle_viajes(con, usuario_id, ids)
            if usuario_id is not None else {viaje_id: True for viaje_id in ids}
        )
        ids_visibles = [
            viaje_id for viaje_id in ids if viaje_id in permisos
        ]
        ids_con_patente = {
            viaje_id for viaje_id, permitido in permisos.items() if permitido
        }
        detalles = obtener_viajes(con, ids_visibles)
        ids_visibles = [
            viaje_id for viaje_id in ids_visibles if viaje_id in detalles
        ]
        viajes_sin_firmar = []
        for viaje_id in ids_visibles:
            detalle = detalles[viaje_id]
            if viaje_id not in ids_con_patente:
                detalle.pop("vehiculo_patente", None)
            viajes_sin_firmar.append(detalle)
    # No mantener un snapshot SQL abierto mientras Storage firma los objetos.
    viajes_presentados = presentar_fotos_viajes(viajes_sin_firmar)
    return dict(zip(ids_visibles, viajes_presentados))


class GestorViajesDelConductor:
    """Controlador del caso de uso de consulta de los viajes del conductor."""

    def __init__(self, abrir_conexion=None, repositorio_busqueda=None, autorizar_rol=None, consultar_viaje=None):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_busqueda or repositorio
        self._autorizar_rol = autorizar_rol or exigir_rol
        self._consultar_viaje = consultar_viaje or obtener_viaje
        self._consultar_viajes_lote = obtener_viajes if consultar_viaje is None else None

    def ejecutar(self, usuario: dict[str, Any]) -> dict[str, list[dict[str, Any]]]:
        with self._abrir_conexion() as con:
            self._autorizar_rol(con, usuario["google_id"], "conductor")
            filas = self._repositorio.obtener_ids_viajes_conductor(con, usuario["google_id"])
            ids = [str(fila["id"]) for fila in filas]
            if self._consultar_viajes_lote is not None:
                detalles = {}
                for inicio in range(0, len(ids), 100):
                    detalles.update(
                        self._consultar_viajes_lote(con, ids[inicio:inicio + 100])
                    )
                viajes = [
                    detalles[viaje_id]
                    for viaje_id in ids
                    if viaje_id in detalles
                ]
            else:
                viajes = [self._consultar_viaje(con, viaje_id) for viaje_id in ids]
        # Presenta las imágenes de todos los viajes en un único lote.
        viajes = presentar_fotos_viajes(viajes)
        return {"viajes": viajes}


    def ejecutar_pagina(
        self, usuario: dict[str, Any], cursor: str | None = None,
        limite: int = 30,
    ) -> dict[str, Any]:
        """Consulta viajes del conductor por páginas sin perder el orden operativo."""
        posicion = _decodificar_cursor_viajes_conductor(cursor)
        cantidad = max(1, min(int(limite), 100))
        with self._abrir_conexion() as con:
            self._autorizar_rol(con, usuario["google_id"], "conductor")
            resultado = self._repositorio.obtener_ids_viajes_conductor_pagina(
                con, usuario["google_id"], posicion, cantidad,
            )
            ids = [str(fila["id"]) for fila in resultado["filas"]]
            if self._consultar_viajes_lote is not None:
                detalles = self._consultar_viajes_lote(con, ids) if ids else {}
                viajes = [
                    detalles[viaje_id]
                    for viaje_id in ids
                    if viaje_id in detalles
                ]
            else:
                viajes = [
                    self._consultar_viaje(con, viaje_id)
                    for viaje_id in ids
                ]
        viajes = presentar_fotos_viajes(viajes)
        siguiente = resultado["siguiente_posicion"]
        return {
            "viajes": viajes,
            "siguiente_cursor": (
                _codificar_cursor_viajes_conductor(siguiente)
                if siguiente is not None else None
            ),
        }


def mis_viajes_conductor(usuario: dict[str, Any]) -> dict[str, list[dict[str, Any]]]:
    """Fachada compatible del caso de uso."""
    return GestorViajesDelConductor().ejecutar(usuario)
