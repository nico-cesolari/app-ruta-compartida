# Archivo: backend/modulos/soporte/presentadores.py
"""Presentación estable de tickets para la app y el panel administrativo."""
from __future__ import annotations

from modulos.identidad.api import correo_legible


def presentar_ticket(fila) -> dict:
    return {
        "id": fila["id"],
        "usuario_id": fila["usuario_id"] if "usuario_id" in fila.keys() else None,
        "nombre": fila["nombre"], "email": fila["email"],
        "tipo": fila["tipo"], "asunto": fila["asunto"],
        "descripcion": fila["descripcion"], "estado": fila["estado"],
        "prioridad": fila["prioridad"], "origen": fila["origen"],
        "notas_internas": fila["notas_internas"],
        "respuesta_usuario": fila["respuesta_usuario"] if "respuesta_usuario" in fila.keys() else "",
        "motivo_estado": fila["motivo_estado"] if "motivo_estado" in fila.keys() else "",
        "creado": fila["creado"], "actualizado": fila["actualizado"],
    }



def presentar_reporte(fila) -> dict:
    item = dict(fila)
    contenido = str(item.pop("contenido_reportado", "") or "")
    marcadores = ("live_location", "lastlat", "lastlng", "__ruta_chat_location_v1__", "__ruta_chat_live_v1__")
    # RN-042: El panel administrativo debe ocultar coordenadas y contenido de ubicación reportado.
    if any(marcador in contenido.lower() for marcador in marcadores):
        contenido = "[Contenido de ubicación oculto]"
    item["contenido_reportado"] = contenido[:500]
    return item



def presentar_usuario_admin(fila, roles_por_usuario) -> dict:
    dato = dict(fila)
    dato["roles"] = roles_por_usuario.get(dato["id"], [])
    dato["email"] = correo_legible(dato.get("email"))
    dato.pop("email_hash", None)
    dato["nombre_confirmado"] = bool(dato["nombre_confirmado"])
    return dato



def presentar_metodo_pago(fila) -> dict:
    # RN-043: Los medios de pago se presentan con los datos enmascarados almacenados (marca y últimos cuatro dígitos), nunca con el número completo.
    item = dict(fila)
    item["principal"] = bool(item["principal"])
    return item


def presentar_ticket_usuario(fila) -> dict:
    """Expone el seguimiento público sin datos internos ni identificadores privados."""
    return {
        "id": fila["id"],
        "tipo": fila["tipo"],
        "asunto": fila["asunto"],
        "descripcion": fila["descripcion"],
        "estado": fila["estado"],
        "prioridad": fila["prioridad"],
        "respuesta_usuario": fila["respuesta_usuario"],
        "motivo_estado": fila["motivo_estado"],
        "creado": fila["creado"],
        "actualizado": fila["actualizado"],
    }
