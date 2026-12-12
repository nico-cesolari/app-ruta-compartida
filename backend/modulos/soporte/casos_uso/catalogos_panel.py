# Archivo: backend/modulos/soporte/casos_uso/catalogos_panel.py
"""Casos de uso de consulta de catálogos administrativos."""
from __future__ import annotations

from typing import Any

from compartido.persistencia import conexion
from modulos.soporte.seguridad import (
    _autorizar_admin, exigir_rol_finanzas, exigir_rol_operador,
)
from modulos.soporte.persistencia import catalogos_panel as repositorio
from modulos.soporte.utilidades import normalizar_paginacion
from modulos.soporte.presentadores import presentar_metodo_pago
from modulos.identidad.api import correo_legible, presentar_foto_id, revisar_licencia_conducir


class GestorCatalogosPanel:
    """Controlador de lectura de catálogos operativos para administración."""

    def __init__(
        self, abrir_conexion=None, repositorio_catalogos=None,
        autorizar_admin=None, normalizar=None, presentar_pago=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_catalogos or repositorio
        self._autorizar = autorizar_admin or _autorizar_admin
        self._normalizar = normalizar or normalizar_paginacion
        self._presentar_pago = presentar_pago or presentar_metodo_pago

    def moderar_evento(self, evento_id, estado, token):
        admin = self._autorizar(token)
        exigir_rol_operador(admin)
        actor_id = str(admin.get("sub") or "").strip()
        if not actor_id:
            from fastapi import HTTPException
            raise HTTPException(
                status_code=403,
                detail="La sesión administrativa no tiene un identificador de operador válido.",
            )
        from modulos.viajes.api import ErrorEvento, moderar_evento
        try:
            return moderar_evento(evento_id, estado, actor_id)
        except ErrorEvento as error:
            from fastapi import HTTPException
            codigos = {
                "no_encontrado": 404,
                "dato_invalido": 422,
                "conflicto": 409,
            }
            raise HTTPException(
                status_code=codigos[error.codigo],
                detail=error.mensaje,
            ) from error

    def listar_eventos(self, consulta, limite, offset, token):
        return self._listar(self._repositorio.listar_eventos, consulta, limite, offset, token)

    def listar_metodos_pago(self, consulta, limite, offset, token):
        resultado = self._listar(
            self._repositorio.listar_metodos_pago, consulta, limite, offset, token,
        )
        resultado["items"] = [self._presentar_pago(fila) for fila in resultado["items"]]
        return resultado

    def listar_paquetes(self, consulta, limite, offset, token):
        return self._listar(self._repositorio.listar_paquetes, consulta, limite, offset, token)

    def listar_pagos_sena_excedentes(self, consulta, limite, offset, token):
        return self._listar(
            self._repositorio.listar_pagos_sena_excedentes,
            consulta, limite, offset, token,
        )

    def listar_pagos_sena_reintegros(
        self, consulta, limite, offset, token, estado=None,
    ):
        estados_validos = {
            None, "pendiente", "solicitando", "en_proceso",
            "error_reintento", "requiere_revision", "reintegrado",
        }
        if estado not in estados_validos:
            from fastapi import HTTPException
            raise HTTPException(status_code=422, detail="El estado de reintegro no es válido.")
        def consultar_reintegros(con, q, limite_pagina, offset_pagina):
            return self._repositorio.listar_pagos_sena_reintegros(
                con, q, limite_pagina, offset_pagina, estado,
            )

        resultado = self._listar(
            consultar_reintegros, consulta, limite, offset, token,
        )
        with self._abrir_conexion() as con:
            resultado["resumen"] = self._repositorio.resumen_pagos_sena_reintegros(
                con, consulta,
            )
        from compartido.moneda import obtener_adaptador
        for fila in resultado["items"]:
            try:
                fila["moneda_decimales"] = obtener_adaptador(
                    str(fila.get("moneda_codigo") or ""),
                ).decimales
            except ValueError:
                # No se inventa una conversión si un adapter histórico ya no
                # está registrado; el panel muestra el código y el importe menor.
                fila["moneda_decimales"] = None
        return resultado

    def solicitar_reintegro_sena(self, reintegro_id, token):
        admin = self._autorizar(token)
        exigir_rol_finanzas(admin)
        actor_id = str(admin.get("sub") or "").strip()
        if not actor_id:
            from fastapi import HTTPException
            raise HTTPException(
                status_code=403,
                detail="La sesión administrativa no tiene un identificador de operador válido.",
            )
        from modulos.pagos.api import solicitar_reintegro_sena
        return solicitar_reintegro_sena(reintegro_id, actor_id)

    def listar_historial_reintegro_sena(self, reintegro_id, token):
        self._autorizar(token)
        from modulos.pagos.api import (
            listar_historial_reintegro_sena, existe_reintegro_sena,
        )
        if not existe_reintegro_sena(reintegro_id):
            from fastapi import HTTPException
            raise HTTPException(status_code=404, detail="No se encontró el reintegro solicitado.")
        historial = listar_historial_reintegro_sena(reintegro_id)
        return {"reintegro_id": reintegro_id, "items": historial}

    def listar_licencias(self, consulta, limite, offset, token):
        resultado = self._listar(
            self._repositorio.listar_licencias, consulta, limite, offset, token,
        )
        for fila in resultado["items"]:
            fila["documento_url"] = presentar_foto_id(fila.pop("imagen_privada", None))
        return resultado

    def revisar_licencia(self, usuario_id, aprobada, motivo, token):
        admin = self._autorizar(token)
        try:
            return revisar_licencia_conducir(
                usuario_id, aprobada, motivo, str(admin.get("sub") or ""),
            )
        except ValueError as error:
            from fastapi import HTTPException
            raise HTTPException(status_code=409, detail=str(error)) from error

    def _listar(self, consulta_repo, consulta, limite, offset, token) -> dict[str, Any]:
        self._autorizar(token)
        limite, offset = self._normalizar(limite, offset)
        with self._abrir_conexion() as con:
            filas, total = consulta_repo(con, consulta, limite, offset)
        items = []
        for fila in filas:
            item = dict(fila)
            if "email" in item:
                item["email"] = correo_legible(item.get("email"))
            item.pop("email_hash", None)
            items.append(item)
        return {
            "items": items,
            "total": total, "limit": limite, "offset": offset,
        }


def listar_eventos(consulta, limite, offset, token):
    """Fachada compatible del catálogo de eventos."""
    return GestorCatalogosPanel().listar_eventos(consulta, limite, offset, token)


def listar_metodos_pago(consulta, limite, offset, token):
    """Fachada compatible del catálogo de medios de pago."""
    return GestorCatalogosPanel().listar_metodos_pago(consulta, limite, offset, token)


def listar_pagos_sena_reintegros(consulta, limite, offset, token):
    """Fachada compatible de la cola de reintegros pendientes."""
    return GestorCatalogosPanel().listar_pagos_sena_reintegros(
        consulta, limite, offset, token,
    )


def listar_pagos_sena_excedentes(consulta, limite, offset, token):
    """Fachada compatible del catálogo de pagos excedentes de señas."""
    return GestorCatalogosPanel().listar_pagos_sena_excedentes(
        consulta, limite, offset, token,
    )


def listar_paquetes(consulta, limite, offset, token):
    """Fachada compatible del catálogo de paquetes."""
    return GestorCatalogosPanel().listar_paquetes(consulta, limite, offset, token)


def listar_licencias(consulta, limite, offset, token):
    """Fachada compatible del catálogo de licencias."""
    return GestorCatalogosPanel().listar_licencias(consulta, limite, offset, token)
