# Archivo: backend/conftest.py
"""Fixtures compartidos del backend basados en el esquema de producción."""
from __future__ import annotations

import os
import sqlite3
import sys
from contextlib import contextmanager
from urllib.parse import urlparse

import pytest

# Las pruebas son siempre aisladas: no cargan el .env del desarrollador ni
# permiten que una DATABASE_URL real dirija operaciones de test a Supabase.
os.environ["APP_ENV"] = "test"
os.environ["PYTHON_DOTENV_DISABLED"] = "1"
os.environ.pop("DATABASE_URL", None)
os.environ.pop("SUPABASE_DB_URL", None)
os.environ.setdefault(
    "JWT_SECRET",
    "test-only-jwt-secret-not-for-production-0123456789-abcdef",
)
os.environ.setdefault("GOOGLE_CLIENT_ID", "cliente-pruebas")

from compartido.esquema import inicializar_esquema


def _url_postgres_descartable() -> str | None:
    """Acepta únicamente la base local reservada para integración de CI."""
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        return None
    parsed = urlparse(url)
    if parsed.hostname not in {"localhost", "127.0.0.1", "postgres"}:
        return None
    if parsed.path.rstrip("/") != "/ruta_compartida_test":
        return None
    return url


@pytest.fixture
def conexion_con_esquema():
    """Entrega una SQLite efímera inicializada con las migraciones reales."""
    conexion = sqlite3.connect(":memory:")
    conexion.row_factory = sqlite3.Row
    conexion.execute("PRAGMA foreign_keys = ON")

    @contextmanager
    def fabrica_conexion():
        yield conexion
        conexion.commit()

    try:
        inicializar_esquema(fabrica_conexion)
        yield conexion
    finally:
        conexion.close()


@pytest.fixture
def conexion_postgres_con_esquema(monkeypatch):
    """Entrega una conexión a PostgreSQL real y descartable con el esquema actual.

    La fixture solo admite la base local dedicada de CI; nunca acepta una URL
    remota ni una base cuyo nombre no sea ruta_compartida_test.
    """
    database_url = _url_postgres_descartable()
    if not database_url:
        pytest.skip("Requiere TEST_DATABASE_URL local y descartable.")

    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.setenv("DATABASE_URL", database_url)
    monkeypatch.delenv("SUPABASE_DB_URL", raising=False)

    import db_postgres

    monkeypatch.setattr(db_postgres, "DATABASE_URL", database_url)
    db_postgres.cerrar_pool()

    import compartido.esquema as esquema

    # La persistencia puede haberse importado al cargar conftest.py bajo SQLite.
    # Para el bootstrap PostgreSQL usamos un advisory lock transaccional real.
    monkeypatch.setattr(
        esquema,
        "bloquear_recurso",
        lambda con, recurso: con.execute(
            "SELECT pg_advisory_xact_lock(hashtextextended(?, 0))",
            (recurso,),
        ),
    )

    try:
        esquema.inicializar_esquema(db_postgres.conexion)
        contexto = db_postgres.conexion()
        conexion = contexto.__enter__()
        try:
            yield conexion
        finally:
            contexto.__exit__(*sys.exc_info())
    finally:
        db_postgres.cerrar_pool()


@pytest.fixture(params=("sqlite", "postgres"), ids=("sqlite", "postgres"))
def conexion_integracion(request):
    """Ejecuta regresiones portables sobre SQLite y PostgreSQL real."""
    nombre = (
        "conexion_con_esquema"
        if request.param == "sqlite"
        else "conexion_postgres_con_esquema"
    )
    return request.getfixturevalue(nombre)
