# Archivo: backend/modulos/viajes/estado_asientos.py
"""Caso de uso que calcula y repara la disponibilidad de asientos."""
from __future__ import annotations
import json
import sqlite3
from dataclasses import dataclass, field
from .asientos import (
    generar_layout_asientos, modelo_para_layout, normalizar_layout_asientos,
)
from .persistencia.asientos import guardar_asientos_reserva, guardar_layout, obtener_metadatos, obtener_reservas_activas
from .estados_viaje import EstadoViaje

def _decodificar_json(valor: object, defecto: object) -> object:
    if not isinstance(valor, str):
        return defecto if valor is None else valor
    try:
        return json.loads(valor)
    except (TypeError, ValueError):
        return defecto

def _lista_ids(valor: object) -> list[str]:
    candidato = _decodificar_json(valor, [])
    if not isinstance(candidato, list):
        return []
    return list(dict.fromkeys(item for item in candidato if isinstance(item, str) and item.strip()))

def _identidad_layout(layout: object) -> set[tuple[str, str]]:
    if not isinstance(layout, list):
        return set()
    return {
        (item["id"], item["rol"]) for item in layout
        if isinstance(item, dict) and isinstance(item.get("id"), str)
        and item.get("rol") in ("conductor", "pasajero")
    }

def _geometria_desactualizada(actual: list[dict], nueva: list[dict],
                              identidad_actual: set[tuple[str, str]] | None = None) -> bool:
    identidad_actual = identidad_actual or _identidad_layout(actual)
    if identidad_actual != _identidad_layout(nueva):
        return True
    existentes = {item["id"]: item for item in actual}
    for item in nueva:
        guardado = existentes.get(item["id"])
        if guardado is None:
            return True
        if any(abs(float(guardado[campo]) - float(item[campo])) > 0.01 for campo in ("x", "y", "width", "height")):
            return True
    return False

def _layout_sin_datos(layout: object) -> bool:
    return not isinstance(layout, list) or not layout


def _layout_guardado_valido(
    valor: object, actual: list[dict], cantidad: int | None,
) -> bool:
    """Un plano íntegro y con capacidad coincidente es fuente de verdad, no una sugerencia."""
    original = _decodificar_json(valor, None)
    if (
        not isinstance(original, list)
        or not original
        or len(original) != len(actual)
        or cantidad is None
    ):
        return False
    identidad_original = _identidad_layout(original)
    if identidad_original != _identidad_layout(actual):
        return False
    conductores = sum(item["rol"] == "conductor" for item in actual)
    pasajeros = sum(item["rol"] == "pasajero" for item in actual)
    return conductores == 1 and pasajeros == int(cantidad)

def _debe_migrar_layout(valor: object, actual: list[dict], nueva: list[dict],
                        filas: list, cantidad: int | None) -> bool:
    original = _decodificar_json(valor, None)
    sin_datos = _layout_sin_datos(original)
    identidad_original = _identidad_layout(original)
    identidad_actual = identidad_original or _identidad_layout(actual)
    identidad_nueva = _identidad_layout(nueva)
    geometria = _geometria_desactualizada(actual, nueva, identidad_actual)
    plazas = sum(1 for item in actual if item["rol"] != "conductor")
    desactualizado = cantidad is not None and (plazas != cantidad or geometria)
    con_reservas = bool(filas) and identidad_actual == identidad_nueva and (geometria or sin_datos)
    return con_reservas or (not filas and (sin_datos or desactualizado))

def _ids_reserva_validos(raw: object, cantidad: int, validos: set[str],
                         bloqueados: set[str]) -> bool:
    return (
        isinstance(raw, list) and len(raw) == cantidad
        and all(isinstance(item, str) for item in raw)
        and len(set(raw)) == len(raw) and all(item in validos for item in raw)
        and not set(raw).intersection(bloqueados)
    )

@dataclass
class AcumuladorReservas:
    bloqueados: set[str]
    reservados: set[str] = field(default_factory=set)
    pendientes: set[str] = field(default_factory=set)
    aceptados: set[str] = field(default_factory=set)

    def registrar(self, asientos: list[str], estado: str) -> None:
        for seat_id in asientos:
            self.bloqueados.add(seat_id)
            self.reservados.add(seat_id)
            destino = self.aceptados if estado == "aceptada" else self.pendientes
            destino.add(seat_id)

class ServicioEstadoAsientos:
    """Coordina migración segura del layout y reconciliación de reservas."""

    def __init__(self, con: sqlite3.Connection, viaje_id: str, layout: object,
                 cantidad: int | None, modelo: str | None,
                 persistir_reparaciones: bool = True,
                 metadatos: dict | None = None, filas_reservas: list | None = None):
        self.con, self.viaje_id, self.layout_valor = con, viaje_id, layout
        self.cantidad, self.modelo = cantidad, modelo
        self.persistir_reparaciones = persistir_reparaciones
        self.metadatos = metadatos
        self.filas_reservas = filas_reservas

    def calcular(self) -> dict:
        meta = (
            self.metadatos
            if self.metadatos is not None
            else obtener_metadatos(self.con, self.viaje_id)
        )
        self._completar_datos_vehiculo(meta)
        filas = (
            self.filas_reservas
            if self.filas_reservas is not None
            else obtener_reservas_activas(self.con, self.viaje_id)
        )
        layout = self._resolver_layout(filas)
        ids = [item["id"] for item in layout if item["rol"] != "conductor"]
        fijos = self._asientos_fijos(meta, set(ids))
        reservas = self._procesar_reservas(filas, ids, fijos)
        return _presentar_estado(layout, ids, fijos, reservas)

    def _completar_datos_vehiculo(self, meta) -> None:
        if not meta:
            return
        self.cantidad = self.cantidad or int(meta["asientos_totales"] or 4)
        try:
            tipo_vehiculo = meta["tipo_vehiculo"]
        except (KeyError, IndexError, TypeError):
            tipo_vehiculo = None
        try:
            modelo_snapshot = meta["vehiculo_marca_modelo_snapshot"]
        except (KeyError, IndexError, TypeError):
            modelo_snapshot = None
        if modelo_snapshot is None:
            try:
                modelo_snapshot = meta["vehiculo_marca_modelo"]
            except (KeyError, IndexError, TypeError):
                modelo_snapshot = None
        modelo_layout = modelo_para_layout(tipo_vehiculo, modelo_snapshot)
        if modelo_layout is not None:
            self.modelo = modelo_layout

    def _resolver_layout(self, filas: list) -> list[dict]:
        actual = normalizar_layout_asientos(self.layout_valor)
        if _layout_guardado_valido(self.layout_valor, actual, self.cantidad):
            return actual
        nueva = generar_layout_asientos(int(self.cantidad or 4), self.modelo)
        migrar = _debe_migrar_layout(self.layout_valor, actual, nueva, filas, self.cantidad)
        if migrar:
            if self.persistir_reparaciones:
                self._guardar_layout(nueva)
            return nueva
        if _layout_sin_datos(_decodificar_json(self.layout_valor, None)):
            if self.persistir_reparaciones:
                self._guardar_layout(actual)
        return actual

    def _guardar_layout(self, layout: list[dict]) -> None:
        contenido = json.dumps(layout, ensure_ascii=False)
        guardar_layout(self.con, self.viaje_id, contenido)

    def _asientos_fijos(self, meta, ids_validos: set[str]) -> tuple[list[str], list[str]]:
        bloqueados = meta["asientos_no_disponibles"] if meta else []
        ocupados = meta["asientos_ocupados_conductor"] if meta else []
        no_disponibles = [item for item in _lista_ids(bloqueados) if item in ids_validos]
        conductor = [item for item in _lista_ids(ocupados) if item in ids_validos and item not in no_disponibles]
        return no_disponibles, conductor

    def _procesar_reservas(self, filas: list, ids: list[str],
                           fijos: tuple[list[str], list[str]]) -> AcumuladorReservas:
        no_disponibles, conductor = fijos
        estado = AcumuladorReservas(set(no_disponibles) | set(conductor))
        for fila in filas:
            asientos = self._resolver_asientos_reserva(fila, ids, set(ids), estado.bloqueados)
            estado.registrar(asientos, fila["estado"])
        return estado

    def _resolver_asientos_reserva(self, fila, ids: list[str],
                                   validos: set[str], bloqueados: set[str]) -> list[str]:
        raw = _decodificar_json(fila["asientos_ids"], [])
        cantidad = int(fila["cantidad_asientos"])
        if _ids_reserva_validos(raw, cantidad, validos, bloqueados):
            return list(raw)
        libres = [item for item in ids if item not in bloqueados][:cantidad]
        if self.persistir_reparaciones:
            guardar_asientos_reserva(
                self.con, fila["id"], json.dumps(libres, ensure_ascii=False),
            )
        return libres

def _ordenar(ids: list[str], seleccionados: set[str]) -> list[str]:
    return [seat_id for seat_id in ids if seat_id in seleccionados]

def _presentar_estado(layout: list[dict], ids: list[str], fijos: tuple[list[str], list[str]],
                      reservas: AcumuladorReservas) -> dict:
    no_disponibles, conductor = fijos
    ocupados = reservas.aceptados | set(conductor)
    return {
        "layout_asientos": layout,
        "asientos_ocupados": _ordenar(ids, ocupados),
        "asientos_ocupados_conductor": _ordenar(ids, set(conductor)),
        "asientos_no_disponibles": _ordenar(ids, set(no_disponibles)),
        "asientos_reservados": _ordenar(ids, reservas.reservados),
        "asientos_reservados_pendientes": _ordenar(ids, reservas.pendientes),
        "asientos_bloqueados": _ordenar(ids, reservas.bloqueados),
        "asientos_disponibles": max(0, len(ids) - len(reservas.bloqueados)),
    }

def estado_asientos(con: sqlite3.Connection, viaje_id: str, layout_valor: object,
                    cantidad_pasajeros: int | None = None,
                    modelo_vehiculo: str | None = None,
                    persistir_reparaciones: bool = True) -> dict:
    servicio = ServicioEstadoAsientos(
        con, viaje_id, layout_valor, cantidad_pasajeros, modelo_vehiculo,
        persistir_reparaciones,
    )
    return servicio.calcular()


def estados_asientos_lote(con: sqlite3.Connection, viajes: list[dict]) -> dict[str, dict]:
    """Calcula disponibilidad de hasta 100 viajes consultando reservas en lote.

    No persiste reparaciones: este camino se utiliza en listados de lectura.
    """
    ids = list(dict.fromkeys(
        str(viaje.get("id") or "").strip()
        for viaje in viajes
        if isinstance(viaje, dict) and str(viaje.get("id") or "").strip()
    ))
    if len(ids) > 100:
        raise ValueError("Se pueden calcular asientos de hasta 100 viajes por lote.")
    if not ids:
        return {}

    marcadores = ", ".join("?" for _ in ids)
    filas = con.execute(
        f"""SELECT id, viaje_id,
                   CASE
                       WHEN estado = 'pendiente'
                            AND propuesta_cantidad_asientos IS NOT NULL
                       THEN propuesta_cantidad_asientos
                       ELSE cantidad_asientos
                   END AS cantidad_asientos,
                   estado,
                   CASE
                       WHEN estado = 'pendiente'
                            AND propuesta_cantidad_asientos IS NOT NULL
                       THEN propuesta_asientos_ids
                       ELSE asientos_ids
                   END AS asientos_ids,
                   creado
            FROM solicitudes_reserva
            WHERE viaje_id IN ({marcadores})
              AND estado IN ('pendiente', 'aceptada')
            ORDER BY viaje_id,
              CASE WHEN estado = 'aceptada' THEN 0 ELSE 1 END, creado, id""",
        tuple(ids),
    ).fetchall()
    por_viaje: dict[str, list] = {viaje_id: [] for viaje_id in ids}
    for fila in filas:
        por_viaje.setdefault(str(fila["viaje_id"]), []).append(fila)

    resultado = {}
    for viaje in viajes:
        viaje_id = str(viaje.get("id") or "").strip()
        if not viaje_id:
            continue
        meta = {
            "asientos_totales": viaje.get("asientos_totales"),
            "asientos_no_disponibles": viaje.get("asientos_no_disponibles"),
            "asientos_ocupados_conductor": viaje.get("asientos_ocupados_conductor"),
            "tipo_vehiculo": viaje.get("tipo_vehiculo"),
            "vehiculo_marca_modelo_snapshot": (
                viaje.get("vehiculo_marca_modelo_snapshot")
                or viaje.get("vehiculo_marca_modelo")
            ),
        }
        servicio = ServicioEstadoAsientos(
            con,
            viaje_id,
            viaje.get("layout_asientos"),
            viaje.get("asientos_totales"),
            viaje.get("vehiculo_marca_modelo"),
            persistir_reparaciones=False,
            metadatos=meta,
            filas_reservas=por_viaje.get(viaje_id, []),
        )
        resultado[viaje_id] = servicio.calcular()
    return resultado


def sincronizar_disponibilidad_viaje(
    con: sqlite3.Connection, viaje_id: str,
) -> int | None:
    """Recalcula el contador persistido desde plazas fijas y reservas activas.

    Las solicitudes pendientes ya bloquean sus plazas; aceptarlas no consume
    capacidad adicional. Rechazar o cancelar libera la plaza al salir del
    conjunto de reservas activas.
    """
    viaje = con.execute(
        """SELECT estado, layout_asientos, asientos_totales
           FROM viajes WHERE id = ?""",
        (viaje_id,),
    ).fetchone()
    if viaje is None:
        return None

    estado_real = estado_asientos(
        con, viaje_id, viaje["layout_asientos"], viaje["asientos_totales"],
    )
    disponibles = int(estado_real["asientos_disponibles"])
    nuevo_estado = EstadoViaje.desde(viaje["estado"]).ajustar_disponibilidad(
        disponibles,
    ).valor
    con.execute(
        """UPDATE viajes
           SET asientos_disponibles = ?, estado = ?
           WHERE id = ?""",
        (disponibles, nuevo_estado, viaje_id),
    )
    return disponibles
