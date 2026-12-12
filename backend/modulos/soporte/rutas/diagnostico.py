# Archivo: backend/modulos/soporte/rutas/diagnostico.py
"""Endpoints privados de diagnóstico técnico del backend."""
from __future__ import annotations

import os
import platform
import time
from datetime import datetime, timezone

from fastapi import Header, Query, Request

from compartido.persistencia import conexion
from modulos.observabilidad.solicitudes_recientes import capacidad_buffer, resumen_solicitudes
from modulos.soporte.base import router
from modulos.soporte.seguridad import _autorizar_admin


@router.get(
    "/mobile/soporte/admin/diagnostico",
    summary="Diagnóstico técnico de Ruta Compartida",
)
def admin_diagnostico(
    request: Request,
    q: str = Query(default="", max_length=160),
    limit: int = Query(default=50, ge=1, le=300),
    offset: int = Query(default=0, ge=0),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    """Comprueba persistencia y lista rutas móviles registradas."""
    _autorizar_admin(x_support_admin_token)

    inicio = time.perf_counter()
    estado_db = "ok"
    try:
        with conexion() as con:
            con.execute("SELECT 1")
    except Exception:
        estado_db = "error"
    latencia_db_ms = round((time.perf_counter() - inicio) * 1000, 2)

    rutas: list[dict[str, str]] = []
    for ruta in request.app.routes:
        path = getattr(ruta, "path", "")
        if not isinstance(path, str) or not path.startswith("/mobile/"):
            continue
        metodos = getattr(ruta, "methods", None) or set()
        etiquetas = getattr(ruta, "tags", None) or []
        nombre = str(getattr(ruta, "name", "") or "")
        for metodo in sorted(metodos - {"HEAD", "OPTIONS"}):
            rutas.append({
                "metodo": str(metodo),
                "ruta": path,
                "tags": ", ".join(str(tag) for tag in etiquetas) or "Sin categoría",
                "nombre": nombre,
            })

    rutas.sort(key=lambda item: (item["ruta"], item["metodo"]))
    termino = q.strip().casefold()
    if termino:
        rutas = [
            item for item in rutas
            if termino in " ".join(item.values()).casefold()
        ]

    total = len(rutas)
    motor_db = (
        "PostgreSQL"
        if os.getenv("DATABASE_URL", "").strip()
        or os.getenv("SUPABASE_DB_URL", "").strip()
        else "SQLite"
    )
    entorno = os.getenv("APP_ENV", "development").strip() or "development"
    comprobado_en = datetime.now(timezone.utc).isoformat(timespec="seconds")

    # La presencia de credenciales acredita configuración, no disponibilidad.
    # Los proveedores externos quedan explícitamente como no comprobados.
    push_configurado = bool(os.getenv("EXPO_ACCESS_TOKEN", "").strip())
    pagos_configurados = bool(
        os.getenv("MERCADOPAGO_ACCESS_TOKEN", "").strip()
        or os.getenv("MERCADOPAGO_CLIENT_SECRET", "").strip()
    )
    mapas_configurados = bool(
        os.getenv("GOOGLE_DIRECTIONS_API_KEY", "").strip()
        or os.getenv("GOOGLE_MAPS_API_KEY", "").strip()
    )
    servicios = {
        "api": {
            "estado": "ok",
            "comprobado_en": comprobado_en,
            "detalle": "El endpoint administrativo respondió correctamente.",
        },
        "base_datos": {
            "estado": estado_db,
            "comprobado_en": comprobado_en,
            "latencia_ms": latencia_db_ms,
            "detalle": f"{motor_db} · consulta SELECT 1",
        },
        "notificaciones_push": {
            "estado": "configurado_sin_chequeo" if push_configurado else "no_configurado",
            "comprobado_en": None,
            "detalle": "Credencial presente; envío real no comprobado." if push_configurado else "No hay credencial Expo configurada.",
        },
        "pagos": {
            "estado": "configurado_sin_chequeo" if pagos_configurados else "no_configurado",
            "comprobado_en": None,
            "detalle": "Credenciales presentes; proveedor no comprobado." if pagos_configurados else "Mercado Pago no está configurado.",
        },
        "mapas": {
            "estado": "configurado_sin_chequeo" if mapas_configurados else "no_configurado",
            "comprobado_en": None,
            "detalle": "Clave presente; proveedor no comprobado." if mapas_configurados else "No hay clave de mapas configurada en el backend.",
        },
    }
    diagnostico = {
        "entorno": entorno,
        "version_api": request.app.version or "Sin versión declarada",
        "version_app": os.getenv("RUTA_COMPARTIDA_VERSION_ACTUAL", "1.0.0").strip() or "1.0.0",
        "version_minima_app": os.getenv("RUTA_COMPARTIDA_VERSION_MINIMA", "1.0.0").strip() or "1.0.0",
        "motor_db": motor_db,
        "estado_db": estado_db,
        "latencia_db_ms": latencia_db_ms,
        "version_python": platform.python_version(),
        "rutas_registradas": sum(
            len((getattr(ruta, "methods", None) or set()) - {"HEAD", "OPTIONS"})
            for ruta in request.app.routes
            if str(getattr(ruta, "path", "")).startswith("/mobile/")
        ),
        "buffer_solicitudes_capacidad": capacidad_buffer(),
        "solicitudes_http": resumen_solicitudes(),
        "servicios": servicios,
        "comprobado_en": comprobado_en,
    }

    return {
        "diagnostico": diagnostico,
        "items": rutas[offset:offset + limit],
        "total": total,
        "limit": limit,
        "offset": offset,
    }
