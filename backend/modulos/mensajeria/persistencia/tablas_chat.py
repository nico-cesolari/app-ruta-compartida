# Archivo: backend/modulos/mensajeria/persistencia/tablas_chat.py
"""Definición única de tablas para chats de viaje y amistad."""

from __future__ import annotations

# Nombres de tablas constantes: nunca deben derivarse de datos de entrada.
TABLAS_CHAT: dict[str, tuple[str, str, str]] = {
    "viaje": ("conversaciones", "mensajes", "mensaje"),
    "amigo": ("conversaciones_amigos", "mensajes_amigos", "amigo_mensaje"),
}

# Nombre histórico: conserva el par de tablas esperado por consumidores antiguos.
TABLAS: dict[str, tuple[str, str]] = {
    tipo: (tablas[0], tablas[1])
    for tipo, tablas in TABLAS_CHAT.items()
}

# Compatibilidad de consultas que solo necesitan la tabla de mensajes.
TABLAS_MENSAJES: dict[str, str] = {
    tipo: tablas[1] for tipo, tablas in TABLAS_CHAT.items()
}
