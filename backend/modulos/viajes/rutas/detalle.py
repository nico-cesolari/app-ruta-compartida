# Archivo: backend/modulos/viajes/rutas/detalle.py
"""Endpoint de detalle de un viaje compartido."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query

from modulos.viajes.consultas_viajes import consultar_viaje
from modulos.viajes.casos_uso.busqueda_viajes import consultar_viajes
from compartido.persistencia import conexion
from modulos.viajes.persistencia.enlaces_compartidos import (
    obtener_o_crear_codigo_compartido,
    obtener_viaje_id_por_codigo,
)



_CAMPOS_VIAJE_COMPARTIDO = (
    "id",
    "origen",
    "destino",
    "fecha_salida",
    "fecha_salida_local",
    "asientos_totales",
    "asientos_disponibles",
    "precio_por_asiento",
    "moneda_codigo",
    "moneda_simbolo",
    "moneda_decimales",
    "descripcion",
    "acepta_paquetes",
    "acepta_mascotas",
    "condiciones_mascotas",
    "acepta_bebes",
    "condiciones_bebes",
    "estado",
    "conductor_nombre",
    "conductor_foto",
    "conductor_viajes",
    "conductor_verificado",
    "valoracion",
    "conductor_calificaciones",
    "vehiculo_marca_modelo",
    "tipo_vehiculo",
    "vehiculo_anio",
    "vehiculo_color",
    "vehiculo_version",
    "vehiculo_foto",
    "origen_evento_ubicacion",
    "destino_evento_ubicacion",
)


def presentar_viaje_compartido(viaje: dict) -> dict | None:
    """Publica solo información comercial del viaje; nunca patente ni IDs privados."""
    if viaje.get("estado") not in {"publicado", "completo"}:
        return None
    return {
        campo: viaje[campo]
        for campo in _CAMPOS_VIAJE_COMPARTIDO
        if campo in viaje
    }

def crear_router(usuario_actual) -> APIRouter:
    """Compone el endpoint autenticado de detalle de viaje."""
    router = APIRouter(tags=["viajes compartidos"])

    @router.get("/viajes/detalles")
    def detalles_viajes(
        ids: list[str] = Query(..., min_length=1, max_length=100),
        usuario: dict = Depends(usuario_actual),
    ):
        """Devuelve detalles de varios viajes en una sola llamada autenticada."""
        try:
            return {"viajes": consultar_viajes(ids, usuario_id=usuario["google_id"])}
        except Exception as error:
            from modulos.viajes.casos_uso.busqueda_viajes import ErrorFiltrosViaje
            if isinstance(error, ErrorFiltrosViaje):
                raise HTTPException(status_code=422, detail=str(error)) from error
            raise

    @router.get("/viajes/compartidos")
    def viajes_compartidos_publicos(
        ids: list[str] = Query(..., min_length=1, max_length=8),
    ):
        """Devuelve una ficha pública limitada para enlaces compartidos de viajes."""
        ids_unicos = list(dict.fromkeys(valor.strip() for valor in ids if valor.strip()))
        if not ids_unicos or len(ids_unicos) > 8 or any(len(valor) > 128 for valor in ids_unicos):
            raise HTTPException(status_code=422, detail="La selección de viajes no es válida.")
        try:
            # Identidad vacía = visitante anónimo: aplica el mismo filtro de visibilidad
            # de la búsqueda pública y solo deja ver eventos aprobados.
            detalles = consultar_viajes(ids_unicos, usuario_id="")
        except Exception as error:
            from modulos.viajes.casos_uso.busqueda_viajes import ErrorFiltrosViaje
            if isinstance(error, ErrorFiltrosViaje):
                raise HTTPException(status_code=422, detail=str(error)) from error
            raise
        viajes = [
            presentado
            for viaje_id in ids_unicos
            if (viaje := detalles.get(viaje_id)) is not None
            if (presentado := presentar_viaje_compartido(viaje)) is not None
        ]
        return {"viajes": viajes}

    @router.post("/viajes/{viaje_id}/enlace-compartir", status_code=201)
    def crear_enlace_compartir_viaje(
        viaje_id: str,
        usuario: dict = Depends(usuario_actual),
    ):
        """Crea o recupera un enlace corto para cualquier usuario que pueda ver el viaje."""
        try:
            detalles = consultar_viajes([viaje_id], usuario_id=usuario["google_id"])
        except Exception as error:
            from modulos.viajes.casos_uso.busqueda_viajes import ErrorFiltrosViaje
            if isinstance(error, ErrorFiltrosViaje):
                raise HTTPException(status_code=422, detail=str(error)) from error
            raise
        viaje = detalles.get(viaje_id)
        if not viaje or presentar_viaje_compartido(viaje) is None:
            raise HTTPException(status_code=404, detail="Viaje no disponible para compartir.")
        with conexion() as con:
            codigo = obtener_o_crear_codigo_compartido(con, viaje_id)
        return {"codigo": codigo}

    @router.get("/viajes/compartidos/codigo/{codigo}")
    def obtener_viaje_compartido_por_codigo(codigo: str):
        """Resuelve un código corto y devuelve únicamente la ficha pública del viaje."""
        codigo_normalizado = codigo.strip().upper()
        if len(codigo_normalizado) != 8 or not codigo_normalizado.isascii() or not codigo_normalizado.isalnum():
            raise HTTPException(status_code=404, detail="Enlace de viaje no encontrado.")
        with conexion() as con:
            viaje_id = obtener_viaje_id_por_codigo(con, codigo_normalizado)
        if not viaje_id:
            raise HTTPException(status_code=404, detail="Enlace de viaje no encontrado.")
        try:
            detalles = consultar_viajes([viaje_id], usuario_id="")
        except Exception as error:
            from modulos.viajes.casos_uso.busqueda_viajes import ErrorFiltrosViaje
            if isinstance(error, ErrorFiltrosViaje):
                raise HTTPException(status_code=422, detail=str(error)) from error
            raise
        viaje = detalles.get(viaje_id)
        presentado = presentar_viaje_compartido(viaje) if viaje else None
        if presentado is None:
            raise HTTPException(status_code=404, detail="Este viaje ya no está disponible.")
        return {"viaje": presentado}

    @router.get("/viajes/{viaje_id}")
    def detalle_viaje(viaje_id: str, usuario: dict = Depends(usuario_actual)):
        """Devuelve el detalle enriquecido del viaje solicitado."""
        return consultar_viaje(viaje_id, usuario_id=usuario["google_id"])

    return router
