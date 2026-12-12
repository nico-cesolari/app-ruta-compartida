# Archivo: backend/modulos/soporte/politicas_tickets.py
"""Políticas puras para el ciclo de vida de tickets de soporte."""

ESTADOS_RECLAMO = frozenset({
    "nuevo", "en_revision", "en_progreso", "resuelto", "no_resuelto", "cerrado",
})
ESTADOS_MEJORA = frozenset({
    "nuevo", "en_revision", "aprobada", "rechazada", "en_desarrollo",
    "implementada", "cerrado",
})

TRANSICIONES_RECLAMO = {
    "nuevo": frozenset({"en_revision", "en_progreso", "resuelto", "no_resuelto"}),
    "en_revision": frozenset({"en_progreso", "resuelto", "no_resuelto"}),
    "en_progreso": frozenset({"en_revision", "resuelto", "no_resuelto"}),
    "resuelto": frozenset({"en_revision", "cerrado"}),
    "no_resuelto": frozenset({"en_revision", "cerrado"}),
}
TRANSICIONES_MEJORA = {
    "nuevo": frozenset({"en_revision"}),
    "en_revision": frozenset({"aprobada", "rechazada"}),
    "aprobada": frozenset({"en_desarrollo", "rechazada"}),
    "en_desarrollo": frozenset({"implementada"}),
    "rechazada": frozenset({"en_revision", "cerrado"}),
    "implementada": frozenset({"cerrado"}),
    # Compatibilidad con registros creados en el flujo anterior.
    "en_progreso": frozenset({"implementada", "rechazada"}),
}


def estado_permitido(tipo: str, estado: str) -> bool:
    """Comprueba que el estado pertenezca al flujo del tipo de ticket."""
    estados = ESTADOS_MEJORA if tipo == "mejora" else ESTADOS_RECLAMO
    return estado in estados


def transicion_permitida(tipo: str, anterior: str, nuevo: str) -> bool:
    """Comprueba una transición sin modificar datos ni depender de la API."""
    if anterior == nuevo:
        return True
    transiciones = TRANSICIONES_MEJORA if tipo == "mejora" else TRANSICIONES_RECLAMO
    return nuevo in transiciones.get(anterior, frozenset())
