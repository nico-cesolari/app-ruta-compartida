# Archivo: backend/modulos/viajes/estrategias_extremos.py
"""Estrategias para validar extremos de viaje de tipo evento o localidad."""
from __future__ import annotations
import sqlite3

from .errores import ErrorReglaViaje
from abc import ABC, abstractmethod

SQL_EVENTO = "SELECT nombre FROM eventos WHERE id = ?"

class EstrategiaExtremo(ABC):
    @abstractmethod
    def resolver(self, con: sqlite3.Connection, lugar: str | None,
                 evento_id: str | None, nombre_campo: str) -> tuple[str, str | None]:
        raise NotImplementedError

class ExtremoEvento(EstrategiaExtremo):
    def resolver(self, con: sqlite3.Connection, lugar: str | None,
                 evento_id: str | None, nombre_campo: str) -> tuple[str, str | None]:
        if not evento_id:
            raise ErrorReglaViaje("dato_invalido", f"Seleccioná el evento para {nombre_campo}.")
        evento = con.execute(SQL_EVENTO, (evento_id,)).fetchone()
        if not evento:
            raise ErrorReglaViaje("no_encontrado", "El evento seleccionado no existe.")
        return str(evento["nombre"]), evento_id

class ExtremoLugar(EstrategiaExtremo):
    def resolver(self, con: sqlite3.Connection, lugar: str | None,
                 evento_id: str | None, nombre_campo: str) -> tuple[str, str | None]:
        if not lugar or not lugar.strip():
            raise ErrorReglaViaje("dato_invalido", f"Indicá el lugar para {nombre_campo}.")
        if evento_id:
            raise ErrorReglaViaje("dato_invalido", f"No envíes evento_id cuando {nombre_campo} es un lugar normal.")
        return lugar.strip(), None

_ESTRATEGIAS = {"evento": ExtremoEvento(), "lugar": ExtremoLugar()}

def validar_extremo(con: sqlite3.Connection, tipo: str, lugar: str | None,
                    evento_id: str | None, nombre_campo: str) -> tuple[str, str | None]:
    estrategia = _seleccionar_estrategia(tipo)
    return estrategia.resolver(con, lugar, evento_id, nombre_campo)


def _seleccionar_estrategia(tipo: str) -> EstrategiaExtremo:
    if tipo not in _ESTRATEGIAS:
        raise ErrorReglaViaje("dato_invalido", "El tipo de origen o destino no es válido.")
    return _ESTRATEGIAS[tipo]
