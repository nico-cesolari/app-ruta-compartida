# Archivo: backend/compartido/eventos.py
"""Bus de eventos de dominio síncrono y seguro para uso concurrente."""
from __future__ import annotations

from dataclasses import dataclass
from threading import RLock
from types import MappingProxyType
from typing import Any, Callable, Mapping


@dataclass(frozen=True)
class EventoDominio:
    """Mensaje inmutable que transporta datos entre capacidades del monolito."""

    nombre: str
    datos: Mapping[str, Any]

    def __post_init__(self) -> None:
        if not self.nombre or not self.nombre.strip():
            raise ValueError("El evento debe tener un nombre.")
        object.__setattr__(self, "datos", MappingProxyType(dict(self.datos)))


ObservadorDominio = Callable[[Any, EventoDominio], None]


class BusEventos:
    """Publica eventos a observadores registrados para cada tipo.

    La suscripción es idempotente y segura entre threads. Publicar usa una
    instantánea de observadores y ejecuta sus callbacks fuera del bloqueo.
    Las excepciones se propagan para que la transacción propietaria pueda revertir.
    """

    def __init__(self) -> None:
        self._observadores: dict[str, list[ObservadorDominio]] = {}
        self._bloqueo = RLock()

    def suscribir(self, nombre: str, observador: ObservadorDominio) -> None:
        if not nombre or not nombre.strip():
            raise ValueError("La suscripción debe indicar un nombre de evento.")
        with self._bloqueo:
            suscriptores = self._observadores.setdefault(nombre, [])
            if observador not in suscriptores:
                suscriptores.append(observador)

    def publicar(self, conexion: Any, evento: EventoDominio) -> None:
        with self._bloqueo:
            suscriptores = tuple(self._observadores.get(evento.nombre, ()))
        for observador in suscriptores:
            observador(conexion, evento)


bus_eventos = BusEventos()
