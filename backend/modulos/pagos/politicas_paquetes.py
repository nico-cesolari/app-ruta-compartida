# Archivo: backend/modulos/pagos/politicas_paquetes.py
"""Reglas puras del ciclo de vida de paquetes y envíos."""
from __future__ import annotations

from datetime import datetime, timezone


def motivo_viaje_no_apto(viaje, usuario_id: str, ahora: datetime | None = None) -> tuple[int, str] | None:
    """Devuelve el motivo por el que un viaje no admite un nuevo envío."""
    if not viaje:
        return 404, "El viaje ya no existe."
    # RN-065: No se puede solicitar el envío de un paquete en un viaje propio.
    if viaje["conductor_id"] == usuario_id:
        return 400, "No podés solicitar un envío en tu propio viaje."
    # RN-065: Solo se admiten paquetes en viajes cuyo conductor habilitó los envíos.
    if not viaje["acepta_paquetes"]:
        return 409, "Este viaje no acepta envíos."
    salida = datetime.fromisoformat(str(viaje["fecha_salida"]).replace("Z", "+00:00"))
    if salida.tzinfo is None:
        salida = salida.replace(tzinfo=timezone.utc)
    referencia = ahora or datetime.now(timezone.utc)
    if referencia.tzinfo is None:
        referencia = referencia.replace(tzinfo=timezone.utc)
    # RN-065: El paquete solo puede solicitarse para un viaje publicado y con salida futura.
    if viaje["estado"] != "publicado" or salida <= referencia:
        return 409, "El viaje ya no acepta nuevos envíos."
    return None


def motivo_transicion_invalida(estado_actual: str, estado_nuevo: str) -> str | None:
    """Explica por qué una transición operativa de paquete no está permitida."""
    permitida = {"pendiente": "aceptado", "aceptado": "entregado"}
    # RN-066: Las únicas transiciones válidas son pendiente → aceptado y aceptado → entregado.
    if permitida.get(estado_actual) == estado_nuevo:
        return None
    if estado_nuevo == "aceptado":
        return "Solo podés aceptar un envío con seña pagada que siga pendiente."
    return "Para marcarlo entregado, primero tenés que aceptar el envío."
