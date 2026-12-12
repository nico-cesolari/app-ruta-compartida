# Archivo: backend/app.py
"""Punto de entrada del monolito modular de Ruta Compartida.

Se despliega como un único servicio FastAPI dentro de un contenedor. Gunicorn
puede ejecutar varios workers ASGI: la persistencia, el bus PostgreSQL de chat
y la telemetría HTTP reciente comparten estado entre ellos. La app móvil
consume /mobile/*; Mercado Pago llega a /webhooks/mercadopago.

Los módulos de negocio conservan sus endpoints y reglas:
- composicion_api.py: raíz canónica de rutas y adaptadores HTTP de dominio.
- modulos/<dominio>: identidad, viajes, mensajería, pagos, social, historial y notificaciones.
- modulos/soporte: administración y soporte.
- compartido.persistencia: inicialización y acceso a la base de datos.
"""
from __future__ import annotations

import os
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware

from compartido.moneda import obtener_adaptador, moneda_activa, validar_moneda_activa
from compartido.modo_piloto import modo_piloto_activo
from compartido.persistencia import (
    cerrar as cerrar_persistencia,
    conexion,
    inicializar as inicializar_persistencia,
)
from modulos.enrutamiento import crear_router_modular
from modulos.pagos.rutas.checkout_paquetes import registrar_rutas_de_cobro
from composicion_api import crear_router_api, registrar_manejadores_api
from modulos.notificaciones.observadores import registrar_observadores
from modulos.observabilidad.middleware_request_id import MiddlewareRequestId
from modulos.observabilidad.middleware_seguridad import (
    MiddlewareCabecerasSeguridad,
    validar_hosts_permitidos,
)
from modulos.observabilidad.middleware_seguridad_p1 import MiddlewareSeguridadP1
from modulos.observabilidad.middleware_modo_piloto import MiddlewareModoPiloto
from modulos.observabilidad.eventos_seguridad import inicializar_tabla_eventos_seguridad
from modulos.observabilidad.esquema import inicializar_tabla_solicitudes_http
from modulos.soporte.api import (
    inicializar_tablas_admin,
    instalar_auditoria,
    router as router_soporte,
)
from lifespan import lifespan_aplicacion


@asynccontextmanager
async def lifespan_api(app: FastAPI):
    """Valida el esquema y la configuración monetaria antes de atender tráfico."""
    entorno = os.getenv("APP_ENV", "production").strip().lower()
    # Impide iniciar con una moneda activa que el backend no sepa convertir.
    # Los snapshots históricos siguen usando su adapter explícito y no cambian.
    validar_moneda_activa()
    try:
        if entorno in {"development", "test"}:
            # Mantiene un inicio cómodo para desarrollo y tests aislados.
            inicializar_persistencia()
            inicializar_tablas_admin()
            inicializar_tabla_eventos_seguridad()
            inicializar_tabla_solicitudes_http()
        else:
            # En producción el servicio 'migraciones' debe completar antes de
            # arrancar la API. Nunca se ejecuta DDL ni re-cifrado por worker HTTP.
            with conexion() as con:
                con.execute("SELECT 1 FROM usuarios LIMIT 1")
                con.execute("SELECT 1 FROM sesiones_admin LIMIT 1")
                con.execute("SELECT 1 FROM eventos_seguridad LIMIT 1")
                con.execute("SELECT 1 FROM solicitudes_http_recientes LIMIT 1")
                con.execute("SELECT 1 FROM solicitudes_http_metricas_minuto LIMIT 1")
                con.execute("SELECT 1 FROM versiones_app_metricas_minuto LIMIT 1")
        registrar_observadores()
        async with lifespan_aplicacion(app):
            yield
    finally:
        cerrar_persistencia()


_entorno = os.getenv("APP_ENV", "production").strip().lower()
_documentacion_habilitada = _entorno in {"development", "test"}

app = FastAPI(
    title="Ruta Compartida API",
    version="1.0.0",
    lifespan=lifespan_api,
    docs_url="/docs" if _documentacion_habilitada else None,
    redoc_url="/redoc" if _documentacion_habilitada else None,
    openapi_url="/openapi.json" if _documentacion_habilitada else None,
    description=(
        "API única de Ruta Compartida. Los módulos de dominio se componen "
        "en el mismo servicio y comparten configuración y persistencia entre workers."
    ),
)

registrar_manejadores_api(app)
app.add_middleware(MiddlewareRequestId)
app.add_middleware(MiddlewareCabecerasSeguridad)
app.add_middleware(MiddlewareSeguridadP1)
app.add_middleware(MiddlewareModoPiloto)

# El panel React puede estar en otro origen; no se habilitan comodines con credenciales.
_origenes_cors = [
    origen.strip().rstrip("/")
    for origen in os.getenv("CORS_ALLOWED_ORIGINS", "").split(",")
    if origen.strip()
]
if "*" in _origenes_cors:
    raise RuntimeError("CORS_ALLOWED_ORIGINS debe contener orígenes concretos; no se permite '*'.")
if _origenes_cors:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=_origenes_cors,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=[
            "Authorization", "Content-Type", "X-Request-ID",
            "X-Support-Admin-Token", "X-App-Version", "X-App-Platform",
        ],
        expose_headers=["X-Request-ID", "Retry-After"],
        max_age=600,
    )

# En producción los hosts son obligatorios y nunca se aceptan comodines.
# En desarrollo/test se mantiene opcional para facilitar el uso de localhost.
_hosts_permitidos = validar_hosts_permitidos(
    os.getenv("ALLOWED_HOSTS"),
    _entorno,
)
if _hosts_permitidos:
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=_hosts_permitidos)

# La API móvil y la fachada histórica usan exactamente la misma composición de dominios.
app.include_router(crear_router_api(), prefix="/mobile")

# Mercado Pago llama al webhook sin el prefijo /mobile.
# El router auxiliar registra las rutas de cobro, pero solo se publica en raíz
# el endpoint del proveedor; el resto permanece disponible bajo /mobile.
rutas_pago_para_webhook = APIRouter(tags=["pagos"])
registrar_rutas_de_cobro(rutas_pago_para_webhook)
app.include_router(
    crear_router_modular(
        rutas_pago_para_webhook.routes,
        selector=lambda path, metodos: path == "/webhooks/mercadopago",
    )
)

# API privada de administración; los reclamos de usuarios entran desde la app móvil.
app.include_router(router_soporte)

# Las escrituras exitosas de la app móvil se reflejan en el panel sin guardar cuerpos sensibles.
instalar_auditoria(app)


@app.get("/mobile/piloto/estado", tags=["configuracion"], summary="Estado público del período piloto")
def estado_periodo_piloto() -> dict:
    """Expone las funciones habilitadas sin revelar configuración interna."""
    activo = modo_piloto_activo()
    return {
        "modo_piloto": activo,
        "datos_demo": activo,
        "datos_personales_persistentes": [
            "cuenta", "perfil", "roles", "vehiculos", "preferencias",
        ],
        "operaciones_suspendidas": [
            "recorridos", "viajes", "eventos", "reservas", "mensajes",
            "pagos", "seguimiento", "actividad", "tickets",
        ] if activo else [],
    }


@app.get("/health", tags=["infraestructura"], summary="Salud del backend")
def estado_backend() -> dict[str, str]:
    try:
        with conexion() as con:
            con.execute("SELECT 1")
    except Exception as error:
        raise HTTPException(status_code=503, detail="Base de datos no disponible.") from error
    return {"estado": "ok", "servicio": "ruta-compartida-api"}


@app.get("/mobile/health", tags=["infraestructura"], summary="Salud de la API móvil")
def estado_api_movil() -> dict[str, str]:
    try:
        with conexion() as con:
            con.execute("SELECT 1")
    except Exception as error:
        raise HTTPException(status_code=503, detail="Base de datos no disponible.") from error
    return {"estado": "ok", "servicio": "ruta-compartida-api", "modulo": "mobile"}


@app.get(
    "/mobile/configuracion/moneda",
    tags=["configuracion"],
    summary="Configuración monetaria pública para operaciones nuevas",
)
def configuracion_moneda() -> dict[str, str | int]:
    """Expone solo metadatos públicos del adapter activo; nunca importes ni secretos."""
    adaptador = obtener_adaptador(moneda_activa())
    return {
        "codigo": adaptador.codigo,
        "nombre": adaptador.nombre,
        "simbolo": adaptador.simbolo,
        "decimales": adaptador.decimales,
    }


@app.get("/mobile/app-version", tags=["infraestructura"], summary="Versión disponible para la app móvil")
def version_app_movil() -> dict[str, str]:
    """Publica la versión de la app y el destino de actualización configurados en el servidor."""
    return {
        "version_actual": os.getenv("RUTA_COMPARTIDA_VERSION_ACTUAL", "1.0.0").strip() or "1.0.0",
        "version_minima": os.getenv("RUTA_COMPARTIDA_VERSION_MINIMA", "1.0.0").strip() or "1.0.0",
        "url_actualizacion": os.getenv("RUTA_COMPARTIDA_URL_ACTUALIZACION", "").strip(),
    }
