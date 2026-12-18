# Archivo: backend/test_db_postgres.py
# Responsabilidad: Verifica el comportamiento de «test db postgres».
# Diseño de sistemas: Test Pyramid / Arrange-Act-Assert.
# Principio SOLID: SRP: un comportamiento observable por prueba.
# @ruta-compartida-doc:v1:start
# @ruta-compartida-doc:v1:end
"""Pruebas del traductor SQL sin acceder a un proyecto Supabase."""
import json
import logging
import unittest

import pytest
from contextlib import contextmanager
from unittest.mock import patch

import db_postgres
from db_postgres import traducir_sql


class TraduccionSqlTests(unittest.TestCase):
    def test_placeholders(self):
        self.assertIn("VALUES (%s, %(nombre)s)", traducir_sql(
            "INSERT INTO demo (a,b) VALUES (?, :nombre)"
        ))

    def test_literales_no_se_reescriben(self):
        self.assertEqual(
            traducir_sql("SELECT '?' AS ejemplo, ? AS valor"),
            "SELECT '?' AS ejemplo, %s AS valor",
        )

    def test_insert_ignore(self):
        self.assertEqual(
            traducir_sql("INSERT OR IGNORE INTO demo (id) VALUES (?)"),
            "INSERT INTO demo (id) VALUES (%s) ON CONFLICT DO NOTHING",
        )


    def test_insert_ignore_ignora_on_conflict_en_literales_y_comentarios(self):
        consulta = (
            "INSERT OR IGNORE INTO demo (id, texto) "
            "VALUES (?, 'ON CONFLICT') /* ON CONFLICT */"
        )
        esperada = (
            "INSERT INTO demo (id, texto) "
            "VALUES (%s, 'ON CONFLICT') /* ON CONFLICT */ ON CONFLICT DO NOTHING"
        )
        self.assertEqual(traducir_sql(consulta), esperada)

    def test_upsert_explicito(self):
        self.assertEqual(
            traducir_sql("INSERT OR IGNORE INTO demo (id) VALUES (?) ON CONFLICT(id) DO UPDATE SET id=excluded.id"),
            "INSERT INTO demo (id) VALUES (%s) ON CONFLICT(id) DO UPDATE SET id=excluded.id",
        )

    def test_tipo_blob(self):
        self.assertEqual(traducir_sql("CREATE TABLE t (dato BLOB)"), "CREATE TABLE t (dato BYTEA)")

    def test_no_reescribe_placeholders_en_comentarios(self):
        consulta = (
            "SELECT ? AS valor -- ? :comentado BLOB\n"
            "/* bloque /* anidado ? */ :otro BLOB */ WHERE id = :id"
        )
        esperada = (
            "SELECT %s AS valor -- ? :comentado BLOB\n"
            "/* bloque /* anidado ? */ :otro BLOB */ WHERE id = %(id)s"
        )
        self.assertEqual(traducir_sql(consulta), esperada)

    def test_no_reescribe_placeholders_en_literales_dollar_quoted(self):
        consulta = (
            "SELECT $$? :nombre BLOB$$, "
            "$func$ BEGIN RAISE NOTICE '? :otro BLOB'; END $func$, ?"
        )
        esperada = (
            "SELECT $$? :nombre BLOB$$, "
            "$func$ BEGIN RAISE NOTICE '? :otro BLOB'; END $func$, %s"
        )
        self.assertEqual(traducir_sql(consulta), esperada)

    def test_convierte_blob_solo_fuera_de_literales_y_comentarios(self):
        consulta = (
            "CREATE TABLE demo (dato BLOB, etiqueta TEXT DEFAULT 'BLOB') "
            '/* BLOB */ -- BLOB\n'
        )
        esperada = (
            "CREATE TABLE demo (dato BYTEA, etiqueta TEXT DEFAULT 'BLOB') "
            '/* BLOB */ -- BLOB\n'
        )
        self.assertEqual(traducir_sql(consulta), esperada)

class _CursorFalso:
    rowcount = 1


class _ConexionFalsa:
    def execute(self, consulta, parametros=None):
        return _CursorFalso()


class _PoolFalso:
    instancias = []

    def __init__(self, **opciones):
        self.opciones = opciones
        self.abierto = False
        self.cerrado = False
        self.prestamos = 0
        self.__class__.instancias.append(self)

    def open(self, wait=False):
        self.abierto = True

    @contextmanager
    def connection(self):
        self.prestamos += 1
        yield _ConexionFalsa()

    def close(self):
        self.cerrado = True

class PoolPostgresTests(unittest.TestCase):
    def test_pool_usa_limites_pequenos_por_defecto(self):
        with patch.dict("os.environ", {"APP_ENV": "qa", "WEB_CONCURRENCY": "1"}, clear=True), patch.object(
            db_postgres, "ConnectionPool", _PoolFalso
        ), patch.object(
            db_postgres,
            "DATABASE_URL",
            "postgresql://usuario:clave@db.example.com:5432/postgres?sslmode=require",
        ):
            db_postgres._crear_pool()
            opciones = _PoolFalso.instancias[-1].opciones
            self.assertEqual(opciones["min_size"], 1)
            self.assertEqual(opciones["max_size"], 2)
            self.assertEqual(opciones["timeout"], 8)

    def test_transaction_pooler_deshabilita_prepared_statements(self):
        with patch.dict("os.environ", {
            "DATABASE_POOL_MIN_SIZE": "1",
            "DATABASE_POOL_MAX_SIZE": "2",
            "DATABASE_POOL_MAX_TOTAL": "2",
            "WEB_CONCURRENCY": "1",
            "DATABASE_POOL_TIMEOUT": "8",
            "APP_ENV": "qa",
        }), patch.object(db_postgres, "ConnectionPool", _PoolFalso), patch.object(
            db_postgres, "DATABASE_URL",
            "postgresql://usuario:clave@aws-0-region.pooler.supabase.com:6543/postgres?sslmode=require",
        ):
            db_postgres._crear_pool()
            opciones = _PoolFalso.instancias[-1].opciones
            self.assertIsNone(opciones["kwargs"]["prepare_threshold"])
            self.assertEqual(opciones["kwargs"]["application_name"], "ruta-compartida-api")

    def test_session_pooler_supabase_no_se_acepta_para_consultas_normales(self):
        with patch.dict("os.environ", {
            "DATABASE_POOL_MIN_SIZE": "1",
            "DATABASE_POOL_MAX_SIZE": "2",
            "DATABASE_POOL_MAX_TOTAL": "2",
            "WEB_CONCURRENCY": "1",
            "DATABASE_POOL_TIMEOUT": "8",
            "APP_ENV": "qa",
        }), patch.object(db_postgres, "ConnectionPool", _PoolFalso), patch.object(
            db_postgres, "DATABASE_URL",
            "postgresql://usuario:clave@aws-0-region.pooler.supabase.com:5432/postgres?sslmode=require",
        ):
            with self.assertRaisesRegex(RuntimeError, "Transaction Pooler.*6543"):
                db_postgres._crear_pool()


    def setUp(self):
        db_postgres._POOL = None
        _PoolFalso.instancias = []

    def tearDown(self):
        db_postgres.cerrar_pool()

    def test_pool_lazy_reutiliza_conexiones_y_se_cierra(self):
        with patch.dict("os.environ", {
            "DATABASE_POOL_MIN_SIZE": "1",
            "DATABASE_POOL_MAX_SIZE": "10",
            "DATABASE_POOL_MAX_TOTAL": "30",
            "WEB_CONCURRENCY": "1",
            "DATABASE_POOL_TIMEOUT": "10",
        }), patch.object(db_postgres, "ConnectionPool", _PoolFalso), patch.object(
            db_postgres, "DATABASE_URL", "postgresql://test/db"
        ):
            with db_postgres.conexion() as con:
                con.execute("SELECT 1")
            pool = db_postgres._POOL
            with db_postgres.conexion() as con:
                con.execute("SELECT 1")

            self.assertIs(db_postgres._POOL, pool)
            self.assertEqual(len(_PoolFalso.instancias), 1)
            self.assertEqual(pool.prestamos, 2)
            self.assertTrue(pool.abierto)
            self.assertEqual(pool.opciones["min_size"], 1)
            self.assertEqual(pool.opciones["max_size"], 10)

            db_postgres.cerrar_pool()

            self.assertTrue(pool.cerrado)
            self.assertIsNone(db_postgres._POOL)

    def test_url_postgres_exige_tls_sin_duplicarlo(self):
        self.assertEqual(
            db_postgres._url_con_tls("postgres://host/db"),
            "postgresql://host/db?sslmode=require",
        )
        self.assertEqual(
            db_postgres._url_con_tls("postgresql://host/db?sslmode=verify-full"),
            "postgresql://host/db?sslmode=verify-full",
        )

    def test_url_reemplaza_modos_que_permiten_conexion_sin_tls(self):
        for modo in ("disable", "allow", "prefer"):
            with self.subTest(modo=modo):
                self.assertEqual(
                    db_postgres._url_con_tls(
                        f"postgresql://host/db?sslmode={modo}"
                    ),
                    "postgresql://host/db?sslmode=require",
                )

    def test_url_normaliza_parametros_sslmode_duplicados(self):
        self.assertEqual(
            db_postgres._url_con_tls(
                "postgres://host/db?sslmode=disable&connect_timeout=5&sslmode=verify-full"
            ),
            "postgresql://host/db?connect_timeout=5&sslmode=verify-full",
        )

    def test_url_rechaza_sslmode_desconocido(self):
        with self.assertRaises(RuntimeError):
            db_postgres._url_con_tls("postgresql://host/db?sslmode=off")

    def test_url_local_sin_tls_solo_se_permite_en_entorno_de_pruebas(self):
        with patch.dict("os.environ", {"APP_ENV": "test"}):
            self.assertEqual(
                db_postgres._url_con_tls(
                    "postgresql://localhost/db?sslmode=disable"
                ),
                "postgresql://localhost/db?sslmode=disable",
            )
            self.assertEqual(
                db_postgres._url_con_tls(
                    "postgresql://127.0.0.1/db?sslmode=disable"
                ),
                "postgresql://127.0.0.1/db?sslmode=disable",
            )

    def test_url_remota_sigue_exigiendo_tls_en_entorno_de_pruebas(self):
        with patch.dict("os.environ", {"APP_ENV": "test"}):
            self.assertEqual(
                db_postgres._url_con_tls(
                    "postgresql://db.example.test/db?sslmode=disable"
                ),
                "postgresql://db.example.test/db?sslmode=require",
            )

    def test_url_local_en_produccion_sigue_exigiendo_tls(self):
        with patch.dict("os.environ", {"APP_ENV": "production"}):
            self.assertEqual(
                db_postgres._url_con_tls(
                    "postgresql://localhost/db?sslmode=disable"
                ),
                "postgresql://localhost/db?sslmode=require",
            )


def test_executemany_traduce_placeholders_y_conserva_literales():
    llamada = {}

    class CursorFalso:
        def executemany(self, consulta, parametros):
            llamada["consulta"] = consulta
            llamada["parametros"] = list(parametros)

    class ConexionCrudaFalsa:
        def cursor(self):
            return CursorFalso()

    db_postgres._Conexion(ConexionCrudaFalsa()).executemany(
        "INSERT INTO demo (id, etiqueta) VALUES (?, '?')",
        [(1, "uno"), (2, "dos")],
    )

    assert llamada["consulta"] == (
        "INSERT INTO demo (id, etiqueta) VALUES (%s, '?')"
    )
    assert llamada["parametros"] == [(1, "uno"), (2, "dos")]


if __name__ == "__main__":
    unittest.main()



@pytest.mark.parametrize("timeout", ["0", "-1", "nan", "inf", "invalido"])
def test_pool_rechaza_timeout_no_finito_o_no_positivo(monkeypatch, timeout):
    monkeypatch.setenv("DATABASE_POOL_TIMEOUT", timeout)
    monkeypatch.setenv("DATABASE_POOL_MIN_SIZE", "1")
    monkeypatch.setenv("DATABASE_POOL_MAX_SIZE", "4")
    monkeypatch.setenv("DATABASE_POOL_MAX_TOTAL", "8")
    monkeypatch.setenv("WEB_CONCURRENCY", "2")

    with pytest.raises(RuntimeError, match="DATABASE_POOL_TIMEOUT|numérica"):
        db_postgres._crear_pool()


def test_pool_distribuye_maximo_entre_workers(monkeypatch):
    monkeypatch.setenv("DATABASE_POOL_TIMEOUT", "5")
    monkeypatch.setenv("DATABASE_POOL_MIN_SIZE", "1")
    monkeypatch.setenv("DATABASE_POOL_MAX_SIZE", "10")
    monkeypatch.setenv("DATABASE_POOL_MAX_TOTAL", "12")
    monkeypatch.setenv("WEB_CONCURRENCY", "3")
    monkeypatch.setattr(db_postgres, "DATABASE_URL", "postgresql://test/db")
    monkeypatch.setattr(db_postgres, "ConnectionPool", _PoolFalso)

    db_postgres._crear_pool()

    assert _PoolFalso.instancias[-1].opciones["max_size"] == 4



def test_timeout_del_pool_emite_metricas_sin_ocultar_el_error(monkeypatch, caplog):
    class PoolTimeout(Exception):
        pass

    class PoolFalsoTimeout:
        def connection(self):
            from contextlib import contextmanager

            @contextmanager
            def fallar():
                raise PoolTimeout("pool agotado")
                yield None

            return fallar()

        def get_stats(self):
            return {"pool_size": 4, "requests_waiting": 3}

    monkeypatch.setattr(
        db_postgres, "_obtener_pool", lambda: PoolFalsoTimeout(),
    )
    caplog.set_level(logging.ERROR, logger="ruta.persistencia.postgres")

    with pytest.raises(PoolTimeout, match="pool agotado"):
        with db_postgres.conexion():
            pass

    registros = [
        json.loads(registro.message)
        for registro in caplog.records
        if registro.message.startswith("{")
    ]
    assert registros[-1] == {
        "event": "database_pool_timeout",
        "pool": "ruta-compartida",
        "stats": {"pool_size": 4, "requests_waiting": 3},
    }


def test_espera_larga_de_pool_emite_metrica_de_warning(monkeypatch, caplog):
    monkeypatch.setattr(
        db_postgres, "_obtener_pool", lambda: _PoolFalso(),
    )
    monkeypatch.setattr(db_postgres, "_UMBRAL_ESPERA_POOL_SEGUNDOS", 0)
    caplog.set_level(logging.WARNING, logger="ruta.persistencia.postgres")

    with db_postgres.conexion():
        pass

    registros = [
        json.loads(registro.message)
        for registro in caplog.records
        if registro.message.startswith("{")
    ]
    assert registros[-1]["event"] == "database_pool_wait"
    assert registros[-1]["pool"] == "ruta-compartida"
    assert registros[-1]["wait_ms"] >= 0
