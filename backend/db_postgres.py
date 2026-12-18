# Archivo: backend/db_postgres.py
# Responsabilidad: Encapsula persistencia («db postgres»).
# Diseño de sistemas: Gateway / Repository de persistencia.
# Principio SOLID: DIP: separar operaciones de datos de detalles SQL.
# @ruta-compartida-doc:v1:start
# @ruta-compartida-doc:v1:end
"""Adaptador gradual de la persistencia SQLite a PostgreSQL de Supabase.

La capa de negocio aún contiene SQL heredado. Esta fachada permite migrarla sin
duplicar reglas de reservas, mensajería, pagos y GPS en otra implementación.
"""
from __future__ import annotations

import json
import logging
import math
import os
import re
import threading
import time
from contextlib import contextmanager
from urllib.parse import urlsplit
from typing import Any, Callable, Iterator
from compartido.postgres import normalizar_url_postgres_tls
from compartido.pools import maximo_pool_por_proceso

from psycopg_pool import ConnectionPool
from psycopg import IntegrityError
from psycopg.rows import dict_row

DATABASE_URL = os.getenv("DATABASE_URL") or os.getenv("SUPABASE_DB_URL", "")
_LOG = logging.getLogger("ruta.persistencia.postgres")
_UMBRAL_ESPERA_POOL_SEGUNDOS = 0.25
_POOL: ConnectionPool | None = None
_POOL_LOCK = threading.Lock()


class _Fila(dict):
    """Fila compatible con sqlite3.Row: acceso tanto por columna como por índice."""

    def __getitem__(self, key: Any) -> Any:
        if isinstance(key, int):
            return tuple(self.values())[key]
        return super().__getitem__(key)


class _Cursor:
    def __init__(self, cursor: Any):
        self._cursor = cursor

    @property
    def rowcount(self) -> int:
        return self._cursor.rowcount

    def fetchone(self) -> _Fila | None:
        fila = self._cursor.fetchone()
        return _Fila(fila) if fila is not None else None

    def fetchall(self) -> list[_Fila]:
        return [_Fila(fila) for fila in self._cursor.fetchall()]

    def fetchmany(self, size: int | None = None) -> list[_Fila]:
        filas = self._cursor.fetchmany(size) if size is not None else self._cursor.fetchmany()
        return [_Fila(fila) for fila in filas]

    def __iter__(self):
        for fila in self._cursor:
            yield _Fila(fila)


def traducir_sql(sql: str) -> str:
    """Traduce las diferencias SQLite que usa el proyecto a SQL PostgreSQL."""
    consulta = _traducir_insert_ignore(sql)
    return _traducir_placeholders(consulta)


def _traducir_insert_ignore(consulta: str) -> str:
    patron = r"^\s*INSERT\s+OR\s+IGNORE\s+INTO\b"
    if not re.match(patron, consulta, flags=re.IGNORECASE):
        return consulta
    consulta = re.sub(patron, "INSERT INTO", consulta, count=1, flags=re.IGNORECASE)
    if not _contiene_on_conflict(consulta):
        consulta = consulta.rstrip().rstrip(";") + " ON CONFLICT DO NOTHING"
    return consulta


def _traducir_placeholders(consulta: str) -> str:
    """Traduce parámetros y tipos sin modificar comentarios ni literales SQL."""
    resultado: list[str] = []
    indice = 0
    longitud = len(consulta)

    while indice < longitud:
        if consulta.startswith("--", indice):
            fin = consulta.find("\n", indice + 2)
            if fin == -1:
                resultado.append(consulta[indice:])
                break
            resultado.append(consulta[indice:fin + 1])
            indice = fin + 1
            continue

        if consulta.startswith("/*", indice):
            fin = _fin_comentario_bloque(consulta, indice)
            resultado.append(consulta[indice:fin])
            indice = fin
            continue

        char = consulta[indice]
        if char in ("'", '"'):
            fin = _fin_literal_sql(consulta, indice, char)
            resultado.append(consulta[indice:fin])
            indice = fin
            continue

        if char == "$":
            delimitador = _delimitador_dollar(consulta, indice)
            if delimitador:
                inicio_contenido = indice + len(delimitador)
                cierre = consulta.find(delimitador, inicio_contenido)
                fin = longitud if cierre == -1 else cierre + len(delimitador)
                resultado.append(consulta[indice:fin])
                indice = fin
                continue

        if char.isalpha() or char == "_":
            fin = indice + 1
            while fin < longitud and (
                consulta[fin].isalnum() or consulta[fin] in "_$"
            ):
                fin += 1
            palabra = consulta[indice:fin]
            resultado.append("BYTEA" if palabra.upper() == "BLOB" else palabra)
            indice = fin
            continue

        if char == "?":
            resultado.append("%s")
            indice += 1
            continue

        parametro = _placeholder_nombrado(consulta, indice)
        if parametro:
            resultado.append(parametro[0])
            indice = parametro[1]
            continue

        resultado.append(char)
        indice += 1

    return "".join(resultado)


def _fin_literal_sql(consulta: str, inicio: int, quote: str) -> int:
    """Encuentra el cierre de un literal o identificador entrecomillado."""
    indice = inicio + 1
    while indice < len(consulta):
        char = consulta[indice]
        if char == "\\" and indice + 1 < len(consulta):
            indice += 2
            continue
        if char == quote:
            if indice + 1 < len(consulta) and consulta[indice + 1] == quote:
                indice += 2
                continue
            return indice + 1
        indice += 1
    return len(consulta)


def _fin_comentario_bloque(consulta: str, inicio: int) -> int:
    """Encuentra el cierre de comentarios de bloque, incluso si están anidados."""
    profundidad = 1
    indice = inicio + 2
    while indice < len(consulta):
        if consulta.startswith("/*", indice):
            profundidad += 1
            indice += 2
        elif consulta.startswith("*/", indice):
            profundidad -= 1
            indice += 2
            if profundidad == 0:
                return indice
        else:
            indice += 1
    return len(consulta)


def _delimitador_dollar(consulta: str, indice: int) -> str | None:
    """Reconoce delimitadores PostgreSQL $ y $etiqueta$."""
    coincidencia = re.match(r"\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$", consulta[indice:])
    return coincidencia.group(0) if coincidencia else None



def _contiene_on_conflict(consulta: str) -> bool:
    """Detecta la cláusula real, ignorando comentarios y literales SQL."""
    indice = 0
    ultimo_token: str | None = None
    while indice < len(consulta):
        if consulta.startswith("--", indice):
            fin = consulta.find("\n", indice + 2)
            indice = len(consulta) if fin == -1 else fin + 1
            continue
        if consulta.startswith("/*", indice):
            indice = _fin_comentario_bloque(consulta, indice)
            continue

        char = consulta[indice]
        if char.isspace():
            indice += 1
            continue
        if char in ("'", '"'):
            indice = _fin_literal_sql(consulta, indice, char)
            ultimo_token = None
            continue
        if char == "$":
            delimitador = _delimitador_dollar(consulta, indice)
            if delimitador:
                cierre = consulta.find(delimitador, indice + len(delimitador))
                indice = (
                    len(consulta)
                    if cierre == -1
                    else cierre + len(delimitador)
                )
                ultimo_token = None
                continue
        if char.isalpha() or char == "_":
            fin = indice + 1
            while fin < len(consulta) and (
                consulta[fin].isalnum() or consulta[fin] in "_$"
            ):
                fin += 1
            palabra = consulta[indice:fin].upper()
            if ultimo_token == "ON" and palabra == "CONFLICT":
                return True
            ultimo_token = palabra
            indice = fin
            continue

        ultimo_token = None
        indice += 1
    return False


def _placeholder_nombrado(consulta: str, indice: int) -> tuple[str, int] | None:
    if consulta[indice] != ":" or indice + 1 >= len(consulta):
        return None
    if (indice > 0 and consulta[indice - 1] == ":") or consulta[indice + 1] == ":":
        return None
    encontrado = re.match(r":([A-Za-z_][A-Za-z0-9_]*)", consulta[indice:])
    if not encontrado:
        return None
    return f"%({encontrado.group(1)})s", indice + len(encontrado.group(0))


_PATRON_PRAGMA_IGNORABLE = re.compile(
    r"^\s*PRAGMA\s+(?:foreign_keys\s*=\s*ON|journal_mode\s*=\s*WAL|busy_timeout\s*=\s*\d+)\s*;?\s*$",
    re.IGNORECASE,
)
_PATRON_PRAGMA_TABLA = re.compile(
    r'^\s*PRAGMA\s+table_info\s*\(\s*["\']?([A-Za-z_][A-Za-z0-9_]*)["\']?\s*\)\s*;?\s*$',
    re.IGNORECASE,
)
_PATRON_BEGIN_IMMEDIATE = re.compile(
    r"^\s*BEGIN\s+IMMEDIATE\s*;?\s*$", re.IGNORECASE
)


def _es_pragma_ignorable(sql: str) -> bool:
    return bool(_PATRON_PRAGMA_IGNORABLE.match(sql))


def _tabla_de_pragma(sql: str) -> str | None:
    coincidencia = _PATRON_PRAGMA_TABLA.match(sql)
    return coincidencia.group(1) if coincidencia else None


def _es_begin_immediate(sql: str) -> bool:
    return bool(_PATRON_BEGIN_IMMEDIATE.match(sql))


class _Conexion:
    def __init__(self, raw: Any):
        self._raw = raw

    def execute(self, sql: str, parametros: Any = None) -> _Cursor:
        """Traduce operaciones SQLite compatibles y delega el resto al driver."""
        if _es_pragma_ignorable(sql):
            return self._cursor_vacio()
        if _es_begin_immediate(sql):
            return self._cursor_begin()
        tabla = _tabla_de_pragma(sql)
        if tabla:
            return self._consultar_columnas(tabla)
        return self._ejecutar(sql, parametros)

    def _cursor_vacio(self) -> _Cursor:
        return _Cursor(self._raw.execute("SELECT 1 WHERE FALSE"))

    def _cursor_begin(self) -> _Cursor:
        return _Cursor(self._raw.execute("SELECT 1"))

    def _consultar_columnas(self, tabla: str) -> _Cursor:
        cursor = self._raw.execute(
            """SELECT column_name AS name FROM information_schema.columns
               WHERE table_schema = current_schema() AND table_name = %s
               ORDER BY ordinal_position""",
            (tabla,),
        )
        return _Cursor(cursor)

    def _ejecutar(self, sql: str, parametros: Any = None) -> _Cursor:
        consulta = traducir_sql(sql)
        cursor = self._raw.execute(consulta) if parametros is None else self._raw.execute(consulta, parametros)
        return _Cursor(cursor)

    def executemany(self, sql: str, parametros: Any) -> _Cursor:
        """Ejecuta una sentencia parametrizada sobre un lote de filas."""
        cursor = self._raw.cursor()
        cursor.executemany(traducir_sql(sql), parametros)
        return _Cursor(cursor)


def _url_con_tls(url: str) -> str:
    """Mantiene compatibilidad y delega la política TLS compartida."""
    return normalizar_url_postgres_tls(
        url, permitir_tls_local_sin_cifrar=(
            os.getenv("APP_ENV", "").strip().lower() == "test"
        ),
    )

def _crear_pool() -> ConnectionPool:
    """Construye el pool sin abrir conexiones hasta el primer uso."""
    try:
        minimo = int(os.getenv("DATABASE_POOL_MIN_SIZE", "1"))
        timeout = float(os.getenv("DATABASE_POOL_TIMEOUT", "8"))
    except (TypeError, ValueError) as error:
        raise RuntimeError(
            "La configuración del pool de PostgreSQL debe ser numérica."
        ) from error
    maximo = maximo_pool_por_proceso(
        os.getenv("DATABASE_POOL_MAX_SIZE", "2"),
        os.getenv("DATABASE_POOL_MAX_TOTAL", "2"),
        os.getenv("WEB_CONCURRENCY", "1"),
        "DATABASE_POOL",
    )
    if minimo < 0 or minimo > maximo:
        raise RuntimeError(
            "DATABASE_POOL_MIN_SIZE no puede superar el máximo por worker."
        )
    if not math.isfinite(timeout) or timeout <= 0:
        raise RuntimeError(
            "DATABASE_POOL_TIMEOUT debe ser un número finito mayor que cero."
        )
    url = _url_con_tls(DATABASE_URL)
    opciones_conexion = {
        "row_factory": dict_row,
        "connect_timeout": 10,
        "application_name": "ruta-compartida-api",
    }
    try:
        partes_url = urlsplit(url)
        puerto = partes_url.port
        host = (partes_url.hostname or "").lower()
    except ValueError as error:
        raise RuntimeError("DATABASE_URL contiene un host o puerto inválido.") from error

    if puerto == 6543 and host.endswith(".pooler.supabase.com"):
        # El Transaction Pooler compartido no conserva estado de sesión preparado.
        opciones_conexion["prepare_threshold"] = None
    elif puerto == 5432 and host.endswith(".pooler.supabase.com"):
        raise RuntimeError(
            "DATABASE_URL apunta al Session Pooler de Supabase (puerto 5432). "
            "Este pool agotó el límite de clientes EMAXCONNSESSION. "
            "Configurá DATABASE_URL con la URI Transaction Pooler (puerto 6543) "
            "para API y worker. Reservá el puerto 5432 para "
            "CHAT_PUBSUB_DATABASE_URL si necesitás LISTEN/NOTIFY."
        )

    return ConnectionPool(
        conninfo=url,
        min_size=minimo,
        max_size=maximo,
        timeout=timeout,
        kwargs=opciones_conexion,
        open=False,
        name="ruta-compartida",
    )


def _obtener_pool() -> ConnectionPool:
    """Crea una única instancia del pool ante la primera conexión."""
    global _POOL
    if _POOL is not None:
        return _POOL
    with _POOL_LOCK:
        if _POOL is None:
            pool = _crear_pool()
            try:
                pool.open(wait=True)
            except Exception:
                pool.close()
                raise
            _POOL = pool
    return _POOL


@contextmanager
def conexion() -> Iterator[_Conexion]:
    """Toma una conexión y registra esperas anormales del pool."""
    pool = _obtener_pool()
    inicio = time.perf_counter()
    try:
        with pool.connection() as raw:
            espera = time.perf_counter() - inicio
            if espera >= _UMBRAL_ESPERA_POOL_SEGUNDOS:
                _LOG.warning(json.dumps({
                    "event": "database_pool_wait",
                    "pool": "ruta-compartida",
                    "wait_ms": round(espera * 1000, 2),
                    "threshold_ms": int(_UMBRAL_ESPERA_POOL_SEGUNDOS * 1000),
                }, separators=(",", ":")))
            yield _Conexion(raw)
    except Exception as error:
        if type(error).__name__ == "PoolTimeout":
            try:
                estadisticas = pool.get_stats()
            except Exception:
                estadisticas = {}
            _LOG.error(json.dumps({
                "event": "database_pool_timeout",
                "pool": "ruta-compartida",
                "stats": estadisticas,
            }, ensure_ascii=False, separators=(",", ":"), default=str))
        raise


def cerrar_pool() -> None:
    """Cierra el pool durante el apagado ordenado del proceso."""
    global _POOL
    with _POOL_LOCK:
        pool = _POOL
        _POOL = None
    if pool is not None:
        pool.close()


def inicializar(inicializador_de_esquema: Callable[[], None]) -> None:
    """Ejecuta el bootstrap idempotente existente sobre PostgreSQL."""
    inicializador_de_esquema()
