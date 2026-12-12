# Archivo: backend/modulos/viajes/normalizacion_pasajeros.py
"""Estrategias polimórficas de normalización de pasajeros con y sin cuenta."""
from __future__ import annotations
import sqlite3
from abc import ABC, abstractmethod
from datetime import date
from .modelos import PasajeroBody
from .errores import ErrorReglaViaje
from .persistencia.pasajeros import (
    existe_amistad, obtener_usuario_pasajero,
    obtener_usuarios_pasajeros, listar_amigos_aceptados,
)

_GENEROS = {
    "femenino": "Femenino", "masculino": "Masculino", "no binario": "No binario",
    "otro": "Otro", "prefiero no decir": "Prefiero no decir",
}

class EstrategiaPasajero(ABC):
    """Contrato común para personas registradas y acompañantes externos."""
    @abstractmethod
    def normalizar(self, con: sqlite3.Connection, propietario_id: str,
                   pasajero: PasajeroBody) -> dict:
        raise NotImplementedError

def _separar_nombre(nombre_completo: str, nombre: str) -> tuple[str, str]:
    partes = nombre_completo.split(None, 1)
    return partes[0] if partes else nombre, partes[1] if len(partes) > 1 else ""

def _normalizar_registrado_desde_usuario(
    pasajero: PasajeroBody, usuario_id: str, usuario,
) -> dict:
    nombre = (usuario["nombre"] or pasajero.nombre).strip()
    nombre, apellido = _separar_nombre(nombre, pasajero.nombre.strip())
    nacimiento = usuario["fecha_nacimiento"] or (pasajero.fecha_nacimiento or "").strip() or None
    return {
        "usuario_id": usuario_id, "nombre": nombre, "apellido": apellido,
        "nombre_completo": " ".join(item for item in (nombre, apellido) if item),
        "fecha_nacimiento": nacimiento, "nacionalidad": (pasajero.nacionalidad or "").strip() or None,
        "genero": (pasajero.genero or "").strip() or None, "tiene_cuenta": True,
    }


def _normalizar_registrado(con: sqlite3.Connection, propietario_id: str,
                           pasajero: PasajeroBody) -> dict:
    usuario_id = (pasajero.usuario_id or "").strip()
    usuario = obtener_usuario_pasajero(con, usuario_id)
    if not usuario:
        raise ErrorReglaViaje("dato_invalido", "El pasajero seleccionado no existe.")
    # RN-041: Solo se pueden incluir como acompañantes a otras cuentas que mantengan una amistad activa con quien reserva.
    if usuario_id != propietario_id and not existe_amistad(con, propietario_id, usuario_id):
        raise ErrorReglaViaje("sin_permiso", "Solo podés agregar a una persona de tu lista de amigos.")
    return _normalizar_registrado_desde_usuario(pasajero, usuario_id, usuario)

def _validar_nombre_invitado(nombre: str, apellido: str) -> None:
    # RN-061: Cada pasajero sin cuenta debe aportar un nombre y apellido válidos.
    if len(nombre) < 2 or len(apellido) < 2:
        raise ErrorReglaViaje("dato_invalido", "Cada pasajero sin cuenta necesita nombre y apellido.")

def _parsear_nacimiento(valor: str | None) -> date:
    # RN-061: El pasajero sin cuenta debe informar una fecha de nacimiento válida.
    if not valor:
        raise ErrorReglaViaje("dato_invalido", "Completá fecha de nacimiento, nacionalidad y género de cada pasajero sin cuenta.")
    try:
        return date.fromisoformat(valor)
    except ValueError as error:
        raise ErrorReglaViaje("dato_invalido", "La fecha de nacimiento del pasajero debe ser AAAA-MM-DD.") from error

def _validar_edad(nacimiento: date) -> None:
    hoy = date.today()
    # RN-061: La fecha de nacimiento no puede ser futura ni anterior al rango admitido por el sistema.
    if nacimiento > hoy or nacimiento.year < 1900:
        raise ErrorReglaViaje("dato_invalido", "Revisá la fecha de nacimiento del pasajero.")
    edad = hoy.year - nacimiento.year - ((hoy.month, hoy.day) < (nacimiento.month, nacimiento.day))
    # RN-061: Los pasajeros sin cuenta deben tener al menos 18 años.
    if edad < 18:
        raise ErrorReglaViaje("dato_invalido", "El pasajero debe tener al menos 18 años.")
    # RN-061: Los pasajeros sin cuenta deben tener menos de 100 años.
    if edad >= 100:
        raise ErrorReglaViaje("dato_invalido", "La edad máxima permitida es de 99 años.")

def _normalizar_genero(valor: str | None) -> str:
    genero = _GENEROS.get((valor or "").strip().casefold())
    # RN-061: El género del pasajero debe corresponder a una opción admitida por el sistema.
    if not genero:
        raise ErrorReglaViaje("dato_invalido", "Elegí una opción de género válida.")
    return genero

def _normalizar_invitado(pasajero: PasajeroBody) -> dict:
    nombre, apellido = pasajero.nombre.strip(), pasajero.apellido.strip()
    nacimiento_texto = (pasajero.fecha_nacimiento or "").strip() or None
    nacionalidad = (pasajero.nacionalidad or "").strip() or None
    _validar_nombre_invitado(nombre, apellido)
    genero_texto = (pasajero.genero or "").strip() or None
    # RN-061: El pasajero sin cuenta debe declarar fecha de nacimiento, nacionalidad y género.
    if not nacimiento_texto or not nacionalidad or not genero_texto:
        raise ErrorReglaViaje("dato_invalido", "Completá fecha de nacimiento, nacionalidad y género de cada pasajero sin cuenta.")
    nacimiento = _parsear_nacimiento(nacimiento_texto)
    _validar_edad(nacimiento)
    genero = _normalizar_genero(genero_texto)
    return {
        "usuario_id": None, "nombre": nombre, "apellido": apellido,
        "nombre_completo": f"{nombre} {apellido}", "fecha_nacimiento": nacimiento.isoformat(),
        "nacionalidad": nacionalidad, "genero": genero, "tiene_cuenta": False,
    }

class PasajeroRegistrado(EstrategiaPasajero):
    def normalizar(self, con: sqlite3.Connection, propietario_id: str,
                   pasajero: PasajeroBody) -> dict:
        return _normalizar_registrado(con, propietario_id, pasajero)

class PasajeroInvitado(EstrategiaPasajero):
    def normalizar(self, con: sqlite3.Connection, propietario_id: str,
                   pasajero: PasajeroBody) -> dict:
        return _normalizar_invitado(pasajero)


_ESTRATEGIAS_POR_CUENTA = {
    True: PasajeroRegistrado(),
    False: PasajeroInvitado(),
}


def normalizar_pasajero(
    con: sqlite3.Connection, usuario_propietario: str, pasajero: PasajeroBody
) -> dict:
    """Delega la normalización al comportamiento del tipo de pasajero."""
    tiene_cuenta = bool((pasajero.usuario_id or "").strip())
    return _ESTRATEGIAS_POR_CUENTA[tiene_cuenta].normalizar(
        con, usuario_propietario, pasajero
    )



def normalizar_pasajeros(
    con: sqlite3.Connection, propietario_id: str, pasajeros: list[PasajeroBody],
) -> list[dict]:
    """Normaliza un grupo con dos lecturas compartidas de usuarios y amistades.

    Evita el patrón N+1 al reservar varios asientos: los datos de cuenta se
    recuperan en una consulta y las amistades aceptadas en otra, sin relajar
    ninguna de las validaciones individuales.
    """
    entradas = list(pasajeros)
    ids_registrados = [
        (pasajero.usuario_id or "").strip()
        for pasajero in entradas
        if (pasajero.usuario_id or "").strip()
    ]
    if not ids_registrados:
        return [_normalizar_invitado(pasajero) for pasajero in entradas]

    usuarios = obtener_usuarios_pasajeros(con, ids_registrados)
    amigos = listar_amigos_aceptados(
        con, propietario_id, ids_registrados,
    )

    normalizados = []
    for pasajero in entradas:
        usuario_id = (pasajero.usuario_id or "").strip()
        if not usuario_id:
            normalizados.append(_normalizar_invitado(pasajero))
            continue

        usuario = usuarios.get(usuario_id)
        if not usuario:
            raise ErrorReglaViaje(
                "dato_invalido", "El pasajero seleccionado no existe.",
            )
        # RN-041: Solo se pueden incluir como acompañantes a otras cuentas
        # que mantengan una amistad activa con quien reserva.
        if usuario_id != propietario_id and usuario_id not in amigos:
            raise ErrorReglaViaje(
                "sin_permiso",
                "Solo podés agregar a una persona de tu lista de amigos.",
            )
        normalizados.append(
            _normalizar_registrado_desde_usuario(pasajero, usuario_id, usuario)
        )
    return normalizados
