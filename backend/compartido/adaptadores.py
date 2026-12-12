# Archivo: backend/compartido/adaptadores.py
"""Adaptadores concretos detrás del puerto común de persistencia."""
from __future__ import annotations
import importlib
import sqlite3
import threading
from collections.abc import Callable
from contextlib import AbstractContextManager, contextmanager
from typing import Any, Protocol

def seleccionar_motor_persistencia(
    entorno: str,
    database_url: str | None,
    supabase_db_url: str | None = None,
) -> bool:
    """Selecciona PostgreSQL en producción y conserva SQLite en dev/test.

    La variable DATABASE_URL/SUPABASE_DB_URL solo admite URLs PostgreSQL.
    Producción nunca debe arrancar silenciosamente sobre una base SQLite local.
    """
    app_env = str(entorno or "production").strip().lower()
    url = str(database_url or supabase_db_url or "").strip()
    produccion = app_env in {"production", "prod"}

    if not url:
        if produccion:
            raise RuntimeError(
                "La persistencia de producción requiere DATABASE_URL o "
                "SUPABASE_DB_URL con una conexión PostgreSQL. SQLite solo "
                "está habilitado para desarrollo y tests."
            )
        return False

    if not url.lower().startswith(("postgresql://", "postgres://")):
        raise RuntimeError(
            "DATABASE_URL/SUPABASE_DB_URL debe ser una URI PostgreSQL "
            "(postgresql:// o postgres://)."
        )
    return True


class AdaptadorPersistencia(Protocol):
    integridad_error: type[Exception]
    def conexion(self) -> AbstractContextManager[Any]: ...
    def inicializar(self) -> None: ...
    def cerrar(self) -> None: ...

class AdaptadorSQLite:
    """Adapta sqlite3 al contrato común de conexión e inicialización."""
    integridad_error = sqlite3.IntegrityError

    def __init__(self, ruta: str, inicializar_esquema: Callable):
        self._ruta = ruta
        self._inicializar_esquema = inicializar_esquema
        self._wal_lock = threading.Lock()
        self._wal_configurado = False

    @contextmanager
    def conexion(self):
        con = sqlite3.connect(self._ruta, timeout=15)
        con.row_factory = sqlite3.Row
        # busy_timeout y foreign_keys son propiedades por conexión; WAL es
        # persistente para el archivo y no debe renegociarse en cada request.
        con.execute("PRAGMA busy_timeout = 15000")
        con.execute("PRAGMA foreign_keys = ON")
        if not self._wal_configurado:
            with self._wal_lock:
                if not self._wal_configurado:
                    con.execute("PRAGMA journal_mode = WAL")
                    self._wal_configurado = True
        try:
            yield con
            con.commit()
        finally:
            con.close()

    def inicializar(self) -> None:
        self._inicializar_esquema(self.conexion)

    def cerrar(self) -> None:
        return None

class AdaptadorPostgreSQL:
    """Adapta el driver PostgreSQL conservando la interfaz SQLite histórica."""

    def __init__(self, driver: Any, inicializar_esquema: Callable):
        self._driver = driver
        self._inicializar_esquema = inicializar_esquema
        self.integridad_error = driver.IntegrityError

    def conexion(self):
        return self._driver.conexion()

    def inicializar(self) -> None:
        self._driver.inicializar(lambda: self._inicializar_esquema(self.conexion))

    def cerrar(self) -> None:
        cerrar_pool = getattr(self._driver, "cerrar_pool", None)
        if callable(cerrar_pool):
            cerrar_pool()

def crear_adaptador_persistencia(ruta_sqlite: str, usar_postgres: bool,
                                  inicializar_esquema: Callable,
                                  driver: Any = None) -> AdaptadorPersistencia:
    if not usar_postgres:
        return AdaptadorSQLite(ruta_sqlite, inicializar_esquema)
    adaptador_driver = driver or importlib.import_module("db_postgres")
    return AdaptadorPostgreSQL(adaptador_driver, inicializar_esquema)
