# Archivo: backend/modulos/soporte/rutas/seguridad.py
"""Consulta y gestión de alertas de seguridad del panel privado."""
from __future__ import annotations

import csv
import io
import os
import re
from typing import Literal

from fastapi import Header, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from modulos.observabilidad import eventos_seguridad as eventos
from modulos.soporte.base import router
from modulos.soporte.seguridad import (
    _autorizar_admin,
    exigir_rol_operador,
    cuentas_admin_disponibles,
)


class ActualizacionGrupoAlerta(BaseModel):
    estado: Literal["nueva", "en_revision", "resuelta", "falso_positivo"] | None = None
    responsable: str | None = Field(default=None, max_length=80)
    nota: str = Field(default="", max_length=500)


class BloqueoOrigenBody(BaseModel):
    horas: int | None = Field(default=24, ge=1, le=720)
    nota: str = Field(default="", max_length=500)


class SilencioTipoBody(BaseModel):
    horas: int = Field(default=4, ge=1, le=168)
    nota: str = Field(default="", max_length=500)


def _alertas_accionables_habilitadas() -> bool:
    """Feature flag conservador para poder volver a la bandeja histórica."""
    valor = os.getenv("RUTA_COMPARTIDA_ADMIN_ALERTAS_ACCIONABLES", "true")
    return valor.strip().lower() not in {"0", "false", "no", "off"}


def _exigir_alertas_accionables() -> None:
    if not _alertas_accionables_habilitadas():
        raise HTTPException(
            status_code=404,
            detail="La bandeja de alertas accionables está deshabilitada.",
        )


def _validar_ventana(ventana: str) -> str:
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", ventana):
        raise HTTPException(status_code=422, detail="La ventana UTC no es válida.")
    return ventana


def _origen_valido(origen_hmac: str) -> str:
    if not re.fullmatch(r"[a-f0-9]{16}", origen_hmac or ""):
        raise HTTPException(status_code=422, detail="La huella de origen no es válida.")
    return origen_hmac


@router.get(
    "/mobile/soporte/admin/seguridad",
    summary="Alertas de actividad inusual",
)
def admin_alertas_seguridad(
    q: str = Query(default="", max_length=160),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    """Devuelve ocurrencias individuales para clientes administrativos anteriores."""
    _autorizar_admin(x_support_admin_token)
    items, total = eventos.listar_alertas_seguridad(q, limit, offset)
    return {
        "items": items,
        "total": total,
        "limit": limit,
        "offset": offset,
        "resumen": eventos.resumen_alertas_seguridad(),
    }


@router.get(
    "/mobile/soporte/admin/seguridad/grupos",
    summary="Alertas agrupadas por tipo, origen y ventana UTC",
)
def admin_grupos_seguridad(
    q: str = Query(default="", max_length=160),
    severidad: str = Query(default="todas", max_length=12),
    estado: str = Query(default="todos", max_length=20),
    desde: str | None = Query(default=None, max_length=10),
    hasta: str | None = Query(default=None, max_length=10),
    orden: str = Query(default="reciente", max_length=12),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    """Lista grupos paginados y filtros; los grupos pueden expandirse."""
    _autorizar_admin(x_support_admin_token)
    _exigir_alertas_accionables()
    if desde and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", desde):
        raise HTTPException(status_code=422, detail="La fecha desde no es válida.")
    if hasta and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", hasta):
        raise HTTPException(status_code=422, detail="La fecha hasta no es válida.")
    if desde and hasta and desde > hasta:
        raise HTTPException(status_code=422, detail="El rango de fechas está invertido.")
    items, total = eventos.listar_alertas_agrupadas(
        consulta=q,
        severidad=severidad,
        estado=estado,
        fecha_desde=desde,
        fecha_hasta=hasta,
        orden=orden,
        limite=limit,
        offset=offset,
    )
    return {
        "items": items,
        "total": total,
        "limit": limit,
        "offset": offset,
        "resumen": eventos.resumen_alertas_seguridad(),
        "responsables": cuentas_admin_disponibles(),
    }


@router.get(
    "/mobile/soporte/admin/seguridad/ocurrencias",
    summary="Detalle de ocurrencias de un grupo de alertas",
)
def admin_ocurrencias_grupo(
    tipo: str = Query(min_length=1, max_length=60),
    origen_hmac: str = Query(min_length=16, max_length=16),
    ventana: str = Query(min_length=10, max_length=10),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    _autorizar_admin(x_support_admin_token)
    _exigir_alertas_accionables()
    items = eventos.listar_ocurrencias_grupo(
        tipo, _origen_valido(origen_hmac), _validar_ventana(ventana),
    )
    return {"items": items, "total": len(items)}


@router.patch(
    "/mobile/soporte/admin/seguridad/grupos",
    summary="Actualizar estado, responsable y nota de un grupo de alertas",
)
def actualizar_grupo_seguridad(
    body: ActualizacionGrupoAlerta,
    tipo: str = Query(min_length=1, max_length=60),
    origen_hmac: str = Query(min_length=16, max_length=16),
    ventana: str = Query(min_length=10, max_length=10),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    admin = _autorizar_admin(x_support_admin_token)
    _exigir_alertas_accionables()
    exigir_rol_operador(admin)
    if body.estado is None and body.responsable is None and not body.nota.strip():
        raise HTTPException(status_code=422, detail="Indicá un cambio o una nota para guardar.")
    if body.estado in {"resuelta", "falso_positivo"} and not body.nota.strip():
        raise HTTPException(status_code=422, detail="Agregá una nota para resolver o descartar la alerta.")
    responsables_validos = {cuenta["usuario"] for cuenta in cuentas_admin_disponibles()}
    if body.responsable and body.responsable not in responsables_validos:
        raise HTTPException(status_code=422, detail="El responsable no es una cuenta administrativa configurada.")
    try:
        cantidad = eventos.actualizar_grupo_alertas(
            tipo,
            _origen_valido(origen_hmac),
            _validar_ventana(ventana),
            str(admin.get("sub") or "admin"),
            estado=body.estado,
            responsable=body.responsable,
            nota=body.nota,
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if not cantidad:
        raise HTTPException(status_code=404, detail="El grupo ya no existe.")
    return {"ok": True, "actualizadas": cantidad, "resumen": eventos.resumen_alertas_seguridad()}


@router.post(
    "/mobile/soporte/admin/seguridad/origenes/{origen_hmac}/bloquear",
    summary="Bloquear temporalmente una huella de origen",
)
def bloquear_origen(
    origen_hmac: str,
    body: BloqueoOrigenBody,
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    admin = _autorizar_admin(x_support_admin_token)
    _exigir_alertas_accionables()
    exigir_rol_operador(admin)
    try:
        eventos.bloquear_origen_seguridad(
            _origen_valido(origen_hmac), str(admin.get("sub") or "admin"),
            body.horas, body.nota,
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return {"ok": True, "estado": "bloqueado", "horas": body.horas}


@router.post(
    "/mobile/soporte/admin/seguridad/origenes/{origen_hmac}/desbloquear",
    summary="Revocar un bloqueo de origen",
)
def desbloquear_origen(
    origen_hmac: str,
    body: SilencioTipoBody,
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    admin = _autorizar_admin(x_support_admin_token)
    _exigir_alertas_accionables()
    exigir_rol_operador(admin)
    actualizado = eventos.desbloquear_origen_seguridad(
        _origen_valido(origen_hmac), str(admin.get("sub") or "admin"),
        body.nota,
    )
    return {"ok": actualizado, "estado": "desbloqueado" if actualizado else "sin_bloqueo"}


@router.post(
    "/mobile/soporte/admin/seguridad/tipos/{tipo}/silenciar",
    summary="Silenciar temporalmente un tipo de alerta",
)
def silenciar_tipo(
    tipo: str,
    body: SilencioTipoBody,
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    admin = _autorizar_admin(x_support_admin_token)
    _exigir_alertas_accionables()
    exigir_rol_operador(admin)
    try:
        hasta = eventos.silenciar_tipo_alerta(
            tipo, str(admin.get("sub") or "admin"), body.horas, body.nota,
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return {"ok": True, "silenciado_hasta": hasta}


@router.get(
    "/mobile/soporte/admin/seguridad/auditoria",
    summary="Auditoría de acciones sobre alertas de seguridad",
)
def admin_auditoria_seguridad(
    limit: int = Query(default=100, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    _autorizar_admin(x_support_admin_token)
    _exigir_alertas_accionables()
    items, total = eventos.listar_auditoria_alertas(limit, offset)
    return {"items": items, "total": total, "limit": limit, "offset": offset}


@router.get(
    "/mobile/soporte/admin/seguridad/exportar.csv",
    summary="Exportar grupos de alertas a CSV",
)
def exportar_alertas_csv(
    severidad: str = Query(default="todas", max_length=12),
    estado: str = Query(default="todos", max_length=20),
    desde: str | None = Query(default=None, max_length=10),
    hasta: str | None = Query(default=None, max_length=10),
    q: str = Query(default="", max_length=160),
    orden: str = Query(default="reciente", max_length=12),
    x_support_admin_token: str | None = Header(default=None),
) -> StreamingResponse:
    admin = _autorizar_admin(x_support_admin_token)
    _exigir_alertas_accionables()
    if desde and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", desde):
        raise HTTPException(status_code=422, detail="La fecha desde no es válida.")
    if hasta and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", hasta):
        raise HTTPException(status_code=422, detail="La fecha hasta no es válida.")
    if desde and hasta and desde > hasta:
        raise HTTPException(status_code=422, detail="El rango de fechas está invertido.")
    eventos.registrar_accion_auditoria_seguridad(
        str(admin.get("sub") or "admin"),
        "exportar_csv",
        "alertas_seguridad",
        "grupos",
        f"severidad={severidad};estado={estado};desde={desde or ''};hasta={hasta or ''}",
    )

    def generar_csv():
        salida_inicial = io.StringIO()
        escritor = csv.writer(salida_inicial)
        escritor.writerow([
            "tipo", "titulo", "severidad", "estado", "responsable",
            "origen_hmac", "cantidad_eventos", "ocurrencias",
            "primera_aparicion_utc", "ultima_aparicion_utc",
        ])
        yield "\ufeff" + salida_inicial.getvalue()
        offset = 0
        while True:
            filas, total = eventos.listar_alertas_agrupadas(
                consulta=q,
                severidad=severidad, estado=estado,
                fecha_desde=desde, fecha_hasta=hasta, orden=orden,
                limite=100, offset=offset,
            )
            if not filas:
                break
            salida = io.StringIO()
            escritor = csv.writer(salida)
            for fila in filas:
                escritor.writerow([
                    fila["tipo"], fila["titulo"], fila["severidad"], fila["estado"],
                    fila.get("responsable") or "", fila["origen_hmac"],
                    fila["cantidad"], fila["ocurrencias"],
                    fila["primera_aparicion"], fila["ultima_aparicion"],
                ])
            yield salida.getvalue()
            offset += len(filas)
            if offset >= total:
                break

    return StreamingResponse(
        generar_csv(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="alertas-seguridad.csv"'},
    )


@router.post(
    "/mobile/soporte/admin/seguridad/{evento_id}/revisar",
    summary="Marcar una alerta individual como revisada (compatibilidad)",
)
def revisar_alerta_seguridad(
    evento_id: str,
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    """Conserva el endpoint anterior para clientes administrativos existentes."""
    admin = _autorizar_admin(x_support_admin_token)
    exigir_rol_operador(admin)
    if eventos.marcar_alerta_revisada(evento_id, str(admin.get("sub") or "admin")):
        eventos.registrar_accion_auditoria_seguridad(
            str(admin.get("sub") or "admin"),
            "revisar_alerta_individual",
            "alerta_seguridad",
            evento_id,
        )
        return {"ok": True, "estado": "revisada"}
    if eventos.obtener_alerta_seguridad(evento_id) is None:
        raise HTTPException(status_code=404, detail="La alerta ya no existe.")
    return {"ok": True, "estado": "revisada"}
