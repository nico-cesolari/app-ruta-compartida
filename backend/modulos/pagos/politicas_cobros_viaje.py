# Archivo: backend/modulos/pagos/politicas_cobros_viaje.py
"""Reglas puras de interpretación y validación de cobros por asiento."""
from __future__ import annotations


def parsear_asiento(identificador: str) -> tuple[str, int]:
    """Interpreta el identificador histórico de solicitud o de asiento."""
    separador = ":asiento:"
    if separador not in identificador:
        if not identificador:
            raise ValueError("El pasajero o asiento indicado no es válido.")
        return identificador, 1
    solicitud_id, texto = identificador.rsplit(separador, 1)
    try:
        asiento = int(texto)
    except ValueError as error:
        raise ValueError("El asiento indicado no es válido.") from error
    if not solicitud_id or asiento < 1:
        raise ValueError("El pasajero o asiento indicado no es válido.")
    return solicitud_id, asiento


def validar_asiento(asiento_numero: int, cantidad: int) -> str | None:
    """Devuelve el error si el asiento excede los lugares de la reserva."""
    # RN-030: El número del asiento debe estar dentro de las plazas incluidas en la reserva.
    if asiento_numero < 1 or asiento_numero > int(cantidad):
        return "El asiento no pertenece a esta reserva."
    return None


def estados_cobro(confirmaciones) -> dict[str, str]:
    """Construye el mapa público de pagos y reintegros por asiento."""
    estados = {}
    for fila in confirmaciones:
        numero = int(fila["asiento_numero"])
        clave = fila["solicitud_id"] if numero == 1 else f"{fila['solicitud_id']}:asiento:{numero}"
        try:
            estado = str(fila["estado_pago"] or "pagado")
        except (KeyError, IndexError, TypeError):
            estado = "pagado"
        estados[clave] = "reintegrado" if estado == "reintegrado" else "pagado"
    return estados
