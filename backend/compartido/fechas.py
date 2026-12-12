# Archivo: backend/compartido/fechas.py
"""Conversión y migración de timestamps a ISO-8601 UTC."""

from __future__ import annotations

from datetime import datetime, timezone
from numbers import Real
from zoneinfo import ZoneInfo


def epoch_a_iso_utc(valor: object) -> str:
    """Convierte segundos Unix a ISO-8601 con zona UTC explícita."""
    try:
        instante = datetime.fromtimestamp(float(valor), tz=timezone.utc)
    except (TypeError, ValueError, OverflowError, OSError) as error:
        raise ValueError("El timestamp Unix no es válido.") from error
    return instante.isoformat(timespec="microseconds").replace("+00:00", "Z")


def normalizar_iso_utc(valor: object) -> str:
    """Normaliza texto ISO existente y trata timestamps sin zona como UTC."""
    if isinstance(valor, Real) and not isinstance(valor, bool):
        return epoch_a_iso_utc(valor)
    if not isinstance(valor, str) or not valor.strip():
        raise ValueError("El timestamp debe ser un valor ISO-8601 no vacío.")
    texto = valor.strip()
    try:
        numero = float(texto)
    except ValueError:
        numero = None
    if numero is not None:
        return epoch_a_iso_utc(numero)
    try:
        instante = datetime.fromisoformat(texto.replace("Z", "+00:00"))
    except ValueError as error:
        raise ValueError("El timestamp debe tener formato ISO-8601.") from error
    if instante.tzinfo is None:
        instante = instante.replace(tzinfo=timezone.utc)
    return instante.astimezone(timezone.utc).isoformat(timespec="microseconds").replace("+00:00", "Z")


def migrar_columna_timestamp_iso(
    con,
    tabla: str,
    columna_id: str,
    columna_origen: str,
    columna_iso: str,
) -> int:
    """Agrega una columna ISO y migra las filas pendientes una sola vez.

    Los nombres de tabla y columnas deben ser constantes definidas por el módulo
    propietario; nunca deben provenir de parámetros HTTP.
    """
    columnas = {fila["name"] for fila in con.execute(f"PRAGMA table_info({tabla})")}
    if columna_iso not in columnas:
        con.execute(f"ALTER TABLE {tabla} ADD COLUMN {columna_iso} TEXT")
    filas = con.execute(
        f"""SELECT {columna_id}, {columna_origen}, {columna_iso}
            FROM {tabla} WHERE {columna_iso} IS NULL OR trim({columna_iso}) = ''"""
    ).fetchall()
    migradas = 0
    for fila in filas:
        try:
            normalizado = normalizar_iso_utc(fila[columna_origen])
        except ValueError:
            continue
        con.execute(
            f"UPDATE {tabla} SET {columna_iso} = ? WHERE {columna_id} = ?",
            (normalizado, fila[columna_id]),
        )
        migradas += 1
    return migradas


ZONA_HORARIA_CORDOBA = ZoneInfo("America/Argentina/Cordoba")


def fecha_hora_usuario_a_utc(valor: object, *, zona_naive=ZONA_HORARIA_CORDOBA) -> datetime:
    """Interpreta ISO ingresado por una persona; naive significa hora de Córdoba."""
    if not isinstance(valor, str) or not valor.strip():
        raise ValueError("La fecha y hora debe ser un ISO-8601 no vacío.")
    try:
        fecha = datetime.fromisoformat(valor.strip().replace("Z", "+00:00"))
    except ValueError as error:
        raise ValueError("La fecha y hora debe estar en formato ISO-8601.") from error
    if fecha.tzinfo is None:
        fecha = fecha.replace(tzinfo=zona_naive)
    return fecha.astimezone(timezone.utc)


def datetime_a_iso_utc(fecha: datetime) -> str:
    """Serializa un instante consciente en UTC con precisión y sufijo estables."""
    if fecha.tzinfo is None:
        raise ValueError("El instante debe incluir zona horaria.")
    return fecha.astimezone(timezone.utc).isoformat(timespec="microseconds").replace("+00:00", "Z")


def fecha_usuario_a_iso_utc(valor: object, *, zona_naive=ZONA_HORARIA_CORDOBA) -> str:
    return datetime_a_iso_utc(fecha_hora_usuario_a_utc(valor, zona_naive=zona_naive))


def fecha_local_calendario(valor_utc: object, *, zona=ZONA_HORARIA_CORDOBA) -> str:
    """Obtiene fecha local a partir del instante UTC real y no del texto del cliente."""
    if isinstance(valor_utc, datetime):
        fecha = valor_utc
        if fecha.tzinfo is None:
            raise ValueError("El instante UTC debe incluir zona horaria.")
    else:
        fecha = datetime.fromisoformat(str(valor_utc).replace("Z", "+00:00"))
        if fecha.tzinfo is None:
            fecha = fecha.replace(tzinfo=timezone.utc)
    return fecha.astimezone(zona).date().isoformat()
