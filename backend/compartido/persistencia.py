# Archivo: backend/compartido/persistencia.py
"""Fachada estable que selecciona un adaptador SQLite o PostgreSQL."""
from __future__ import annotations

import logging
import os
import threading
from collections.abc import Callable
from contextlib import contextmanager

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:  # pragma: no cover
    pass

from compartido.adaptadores import (
    crear_adaptador_persistencia,
    seleccionar_motor_persistencia,
)

_LOG = logging.getLogger("ruta.persistencia")
_CALLBACKS: dict[int, list[Callable[[], None]]] = {}
_CALLBACKS_LOCK = threading.Lock()

DB_PATH = os.getenv("DB_PATH", "app.db")


def _inicializar_esquema(conectar) -> None:
    from compartido.esquema import inicializar_esquema
    inicializar_esquema(conectar)


APP_ENV = (os.getenv("APP_ENV") or "production").strip().lower()
DATABASE_URL = os.getenv("DATABASE_URL")
SUPABASE_DB_URL = os.getenv("SUPABASE_DB_URL")
usa_postgres = seleccionar_motor_persistencia(
    APP_ENV,
    DATABASE_URL,
    SUPABASE_DB_URL,
)
ADAPTADOR = crear_adaptador_persistencia(DB_PATH, usa_postgres, _inicializar_esquema)
IntegrityError = ADAPTADOR.integridad_error


@contextmanager
def conexion():
    """Confirma la transacción antes de ejecutar sus efectos diferidos."""
    callbacks: list[Callable[[], None]] = []
    identificador: int | None = None
    try:
        with ADAPTADOR.conexion() as con:
            identificador = id(con)
            with _CALLBACKS_LOCK:
                _CALLBACKS[identificador] = callbacks
            yield con
    except BaseException:
        if identificador is not None:
            with _CALLBACKS_LOCK:
                _CALLBACKS.pop(identificador, None)
        raise
    else:
        if identificador is not None:
            with _CALLBACKS_LOCK:
                callbacks = _CALLBACKS.pop(identificador, callbacks)
        for callback in callbacks:
            try:
                callback()
            except Exception:
                _LOG.exception("Falló un efecto posterior al commit")


def despues_del_commit(con, callback: Callable[[], None]) -> None:
    """Registra un efecto que solo se ejecuta si la transacción confirma."""
    with _CALLBACKS_LOCK:
        callbacks = _CALLBACKS.get(id(con))
        if callbacks is None:
            raise RuntimeError("La conexión no pertenece a una transacción administrada.")
        callbacks.append(callback)


def bloquear_recurso(con, recurso: str) -> None:
    """Bloquea un recurso mediante advisory lock en PostgreSQL o SQLite inmediato."""
    if usa_postgres:
        con.execute("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))", (recurso,))
    elif not getattr(con, "in_transaction", False):
        con.execute("BEGIN IMMEDIATE")


def bloquear_recursos(con, recursos: list[str] | tuple[str, ...]) -> None:
    """Adquiere un conjunto de advisory locks en orden con un solo viaje a PostgreSQL.

    En SQLite basta con iniciar la transacción de escritura inmediata: su bloqueo
    es a nivel de base y ya protege el conjunto completo de recursos.
    """
    normalizados = tuple(sorted({
        str(recurso).strip()
        for recurso in recursos
        if isinstance(recurso, str) and recurso.strip()
    }))
    if not normalizados:
        return
    if usa_postgres:
        con.execute(
            """SELECT pg_advisory_xact_lock(
                       hashtextextended(recursos.recurso, 0)
                   )
               FROM unnest(?::text[]) AS recursos(recurso)
               ORDER BY recursos.recurso""",
            (list(normalizados),),
        )
        return
    bloquear_recurso(con, normalizados[0])


def inicializar() -> None:
    """Inicializa el esquema mediante el adaptador activo."""
    ADAPTADOR.inicializar()


def cerrar() -> None:
    """Libera los recursos del adaptador al apagar la aplicación."""
    ADAPTADOR.cerrar()
