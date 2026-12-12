# Archivo: backend/test_persistencia_adaptadores.py
"""Pruebas del patrón Adapter para SQLite y PostgreSQL."""
from __future__ import annotations
import sqlite3
from contextlib import contextmanager
from compartido.adaptadores import AdaptadorPostgreSQL, AdaptadorSQLite

def test_adaptador_sqlite_expone_conexion_transaccional(tmp_path) -> None:
    ruta = tmp_path / "adaptador.db"
    def preparar(conectar):
        with conectar() as con:
            con.execute("CREATE TABLE ejemplo (valor TEXT)")
    adaptador = AdaptadorSQLite(str(ruta), preparar)
    adaptador.inicializar()
    with adaptador.conexion() as con:
        con.execute("INSERT INTO ejemplo VALUES ('ok')")
    with adaptador.conexion() as con:
        assert con.execute("SELECT valor FROM ejemplo").fetchone()["valor"] == "ok"
    assert adaptador.integridad_error is sqlite3.IntegrityError

def test_adaptador_postgres_delega_conexion_e_inicializacion() -> None:
    class DriverFalso:
        IntegrityError = ValueError
        @contextmanager
        def conexion(self):
            yield "conexion-adaptada"
        def inicializar(self, callback):
            callback()
    recibidos = []
    def preparar(conectar):
        with conectar() as con:
            recibidos.append(con)
    adaptador = AdaptadorPostgreSQL(DriverFalso(), preparar)
    assert adaptador.integridad_error is ValueError
    with adaptador.conexion() as con:
        assert con == "conexion-adaptada"
    adaptador.inicializar()
    assert recibidos == ["conexion-adaptada"]


def test_entornos_locales_mantienen_sqlite_si_no_hay_uri_postgres():
    from compartido.adaptadores import seleccionar_motor_persistencia

    assert seleccionar_motor_persistencia("development", "", "") is False
    assert seleccionar_motor_persistencia("test", None, None) is False


def test_produccion_exige_una_uri_postgresql():
    import pytest
    from compartido.adaptadores import seleccionar_motor_persistencia

    with pytest.raises(RuntimeError, match="requiere DATABASE_URL"):
        seleccionar_motor_persistencia("production", "", "")
    with pytest.raises(RuntimeError, match="URI PostgreSQL"):
        seleccionar_motor_persistencia("production", "sqlite:///app.db", "")
    with pytest.raises(RuntimeError, match="URI PostgreSQL"):
        seleccionar_motor_persistencia("production", "", "https://database.example.com")


def test_produccion_acepta_database_url_o_supabase_db_url_postgresql():
    from compartido.adaptadores import seleccionar_motor_persistencia

    assert seleccionar_motor_persistencia(
        "production",
        "postgresql://usuario:clave@host.example.com:5432/ruta",
        "",
    ) is True
    assert seleccionar_motor_persistencia(
        "prod",
        "",
        "postgres://usuario:clave@host.example.com:5432/ruta",
    ) is True
