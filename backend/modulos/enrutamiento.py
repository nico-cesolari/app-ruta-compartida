# Archivo: backend/modulos/enrutamiento.py
"""Composición de módulos de dominio en routers FastAPI.

Este módulo clona la superficie HTTP/WebSocket ya registrada en los módulos de
autenticación, viajes y chat, para montar una sola API sin mantener gateways BFF
independientes. No contiene reglas de negocio.
"""
from __future__ import annotations

from collections.abc import Callable, Iterable

from fastapi import APIRouter
from fastapi.routing import APIWebSocketRoute, APIRoute

SelectorRuta = Callable[[str, frozenset[str]], bool]
PREFIJOS_NO_RECURSIVOS = ("/mobile", "/web", "/public")


def obtener_rutas_fuente(
    rutas_aplicacion: Iterable[object],
    router_viajes: object,
    *routers_adicionales: object,
) -> list[object]:
    """Recopila rutas directas y routers de dominio, incluso con registro diferido."""
    tipos_ruta = (APIRoute, APIWebSocketRoute)
    directas = [ruta for ruta in rutas_aplicacion if isinstance(ruta, tipos_ruta)]
    de_modulos: list[object] = []
    for router in (router_viajes, *routers_adicionales):
        de_modulos.extend(getattr(router, "routes", ()))
    return obtener_rutas_unicas([*directas, *de_modulos])


def obtener_rutas_unicas(rutas: Iterable[object]) -> list[object]:
    """Conserva rutas HTTP/WebSocket válidas y descarta duplicados."""
    resultado = []
    vistas: set[tuple[str, tuple[str, ...]]] = set()
    for ruta in rutas:
        clave = _clave_ruta(ruta)
        if clave is not None and clave not in vistas:
            vistas.add(clave)
            resultado.append(ruta)
    return resultado


def _clave_ruta(ruta: object) -> tuple[str, tuple[str, ...]] | None:
    if not isinstance(ruta, (APIRoute, APIWebSocketRoute)) or _ruta_excluida(ruta.path):
        return None
    metodos = _metodos_ruta(ruta)
    return ruta.path, metodos


def _ruta_excluida(path: str) -> bool:
    return any(path == prefijo or path.startswith(prefijo + "/") for prefijo in PREFIJOS_NO_RECURSIVOS)


def _metodos_ruta(ruta: object) -> tuple[str, ...]:
    if isinstance(ruta, APIWebSocketRoute):
        return ("WEBSOCKET",)
    return tuple(sorted(ruta.methods or []))


def clonar_ruta_http(ruta: APIRoute) -> APIRoute:
    """Copia la definición HTTP conservando dependencias y metadatos."""
    return APIRoute(**_parametros_ruta_http(ruta))


def _parametros_ruta_http(ruta: APIRoute) -> dict:
    parametros = _parametros_basicos(ruta)
    parametros.update(_parametros_respuesta(ruta))
    parametros.update(_parametros_openapi(ruta))
    return parametros


def _parametros_basicos(ruta: APIRoute) -> dict:
    return {
        "path": ruta.path,
        "endpoint": ruta.endpoint,
        "status_code": ruta.status_code,
        "tags": list(ruta.tags or []),
        "dependencies": ruta.dependencies,
        "methods": sorted(ruta.methods or []),
        "name": ruta.name,
    }


def _parametros_respuesta(ruta: APIRoute) -> dict:
    return {
        "response_model": ruta.response_model,
        "response_model_include": ruta.response_model_include,
        "response_model_exclude": ruta.response_model_exclude,
        "response_model_by_alias": ruta.response_model_by_alias,
        "response_model_exclude_unset": ruta.response_model_exclude_unset,
        "response_model_exclude_defaults": ruta.response_model_exclude_defaults,
        "response_model_exclude_none": ruta.response_model_exclude_none,
        "response_class": ruta.response_class,
        "responses": ruta.responses,
        "response_description": ruta.response_description,
    }


def _parametros_openapi(ruta: APIRoute) -> dict:
    return {
        "summary": ruta.summary,
        "description": ruta.description,
        "deprecated": ruta.deprecated,
        "operation_id": ruta.operation_id,
        "include_in_schema": ruta.include_in_schema,
        "openapi_extra": ruta.openapi_extra,
        "generate_unique_id_function": ruta.generate_unique_id_function,
    }


def crear_router_modular(
    rutas_fuente: Iterable[object],
    selector: SelectorRuta,
) -> APIRouter:
    """Incluye rutas seleccionadas en un router para componerlas en la API única."""
    router = APIRouter()
    for ruta in rutas_fuente:
        if isinstance(ruta, APIWebSocketRoute):
            if selector(ruta.path, frozenset({"WEBSOCKET"})):
                router.routes.append(
                    APIWebSocketRoute(
                        path=ruta.path,
                        endpoint=ruta.endpoint,
                        name=ruta.name,
                        dependencies=getattr(ruta, "dependencies", None),
                        dependency_overrides_provider=getattr(
                            ruta, "dependency_overrides_provider", None
                        ),
                    )
                )
            continue
        if isinstance(ruta, APIRoute):
            metodos = frozenset(ruta.methods or [])
            if selector(ruta.path, metodos):
                router.routes.append(clonar_ruta_http(ruta))
    return router
