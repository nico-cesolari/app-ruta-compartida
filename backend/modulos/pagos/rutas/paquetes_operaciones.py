# Archivo: backend/modulos/pagos/rutas/paquetes_operaciones.py
# Archivo: backend/modulos/pagos/router_paquetes_operaciones.py
# Responsabilidad: endpoints HTTP para el ciclo operativo de paquetes.
"""Adaptadores HTTP de solicitud, listado, transición y cancelación de paquetes."""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query

from modulos.identidad.api import obtener_usuario_actual
from modulos.pagos.modelos import PaqueteBody, PaqueteEstadoBody
from modulos.pagos.casos_uso.paquetes import ErrorPaquete, GestorPaquetes


def _ejecutar(operacion: Callable[..., Any], *argumentos: Any) -> Any:
    try:
        return operacion(*argumentos)
    except ErrorPaquete as error:
        raise HTTPException(status_code=error.codigo, detail=error.mensaje) from error


def _crear_endpoints(gestor: GestorPaquetes):
    return (
        _endpoint_configuracion(gestor), _endpoint_solicitar(gestor),
        _endpoint_propios(gestor), _endpoint_recibidos(gestor),
        _endpoint_propios_pagina(gestor), _endpoint_recibidos_pagina(gestor),
        _endpoint_cambiar(gestor), _endpoint_cancelar(gestor),
        _endpoint_cambiar_individual(gestor), _endpoint_cancelar_individual(gestor),
    )


def _endpoint_configuracion(gestor):
    def endpoint():
        return gestor.configuracion()
    return endpoint


def _endpoint_solicitar(gestor):
    def endpoint(body: PaqueteBody, usuario: dict = Depends(obtener_usuario_actual)):
        return _ejecutar(gestor.solicitar, body, usuario)
    return endpoint


def _endpoint_propios(gestor):
    def endpoint(usuario: dict = Depends(obtener_usuario_actual)):
        return gestor.listar_mios(usuario)
    return endpoint


def _endpoint_recibidos(gestor):
    def endpoint(usuario: dict = Depends(obtener_usuario_actual)):
        return _ejecutar(gestor.listar_recibidos, usuario)
    return endpoint


def _endpoint_propios_pagina(gestor):
    def endpoint(
        cursor: str | None = Query(default=None, max_length=512),
        limite: int = Query(default=30, ge=1, le=100),
        usuario: dict = Depends(obtener_usuario_actual),
    ):
        return _ejecutar(
            gestor.listar_mios_pagina, usuario, cursor, limite,
        )
    return endpoint


def _endpoint_recibidos_pagina(gestor):
    def endpoint(
        cursor: str | None = Query(default=None, max_length=512),
        limite: int = Query(default=30, ge=1, le=100),
        usuario: dict = Depends(obtener_usuario_actual),
    ):
        return _ejecutar(
            gestor.listar_recibidos_pagina, usuario, cursor, limite,
        )
    return endpoint


def _endpoint_cambiar_individual(gestor):
    def endpoint(
        paquete_id: str, body: PaqueteEstadoBody,
        usuario: dict = Depends(obtener_usuario_actual),
    ):
        return _ejecutar(
            gestor.cambiar_estado_individual, paquete_id, body, usuario,
        )
    return endpoint


def _endpoint_cancelar_individual(gestor):
    def endpoint(
        paquete_id: str, usuario: dict = Depends(obtener_usuario_actual),
    ):
        return _ejecutar(gestor.cancelar_individual, paquete_id, usuario)
    return endpoint


def _endpoint_cambiar(gestor):
    def endpoint(
        paquete_id: str, body: PaqueteEstadoBody,
        usuario: dict = Depends(obtener_usuario_actual),
    ):
        return _ejecutar(gestor.cambiar_estado, paquete_id, body, usuario)
    return endpoint


def _endpoint_cancelar(gestor):
    def endpoint(paquete_id: str, usuario: dict = Depends(obtener_usuario_actual)):
        return _ejecutar(gestor.cancelar, paquete_id, usuario)
    return endpoint


def registrar_rutas_operativas(
    router: APIRouter, gestor_paquetes: GestorPaquetes | None = None
) -> None:
    gestor = gestor_paquetes or GestorPaquetes()
    endpoints = _crear_endpoints(gestor)
    rutas = _definiciones_rutas(endpoints)
    for path, endpoint, methods, nombre, status in rutas:
        router.add_api_route(path, endpoint, methods=methods, name=nombre, status_code=status)


def _definiciones_rutas(endpoints):
    (
        configuracion, solicitar, propios, recibidos,
        propios_pagina, recibidos_pagina, cambiar, cancelar,
        cambiar_individual, cancelar_individual,
    ) = endpoints
    return [
        ("/paquetes/configuracion", configuracion, ["GET"], "configuracion_paquetes", None),
        ("/paquetes", solicitar, ["POST"], "solicitar_paquete", 201),
        ("/paquetes", propios, ["GET"], "mis_paquetes", None),
        ("/paquetes/recibidos", recibidos, ["GET"], "paquetes_recibidos", None),
        ("/paquetes/pagina", propios_pagina, ["GET"], "mis_paquetes_pagina", None),
        ("/paquetes/recibidos/pagina", recibidos_pagina, ["GET"], "paquetes_recibidos_pagina", None),
        ("/paquetes/{paquete_id}/estado", cambiar, ["POST"], "cambiar_estado_paquete_recibido", None),
        ("/paquetes/{paquete_id}/cancelar", cancelar, ["POST"], "cancelar_mi_paquete", None),
        ("/paquetes/{paquete_id}/estado-individual", cambiar_individual, ["POST"], "cambiar_estado_paquete_individual", None),
        ("/paquetes/{paquete_id}/cancelar-individual", cancelar_individual, ["POST"], "cancelar_paquete_individual", None),
    ]
