# Archivo: backend/modulos/observabilidad/esquema.py
"""Esquema persistente de telemetría HTTP acotada."""
from __future__ import annotations

from compartido.persistencia import conexion


def inicializar_tabla_solicitudes_http() -> None:
    """Crea la tabla compartida que reemplaza el buffer HTTP por proceso."""
    with conexion() as con:
        con.execute(
            """CREATE TABLE IF NOT EXISTS solicitudes_http_recientes (
                id TEXT PRIMARY KEY,
                request_id TEXT NOT NULL,
                metodo TEXT NOT NULL,
                ruta TEXT NOT NULL,
                estado_http INTEGER NOT NULL,
                duracion_ms REAL NOT NULL,
                creado TEXT NOT NULL
            )"""
        )
        con.execute(
            """CREATE INDEX IF NOT EXISTS idx_solicitudes_http_recientes_fecha
               ON solicitudes_http_recientes (creado DESC, id DESC)"""
        )
        con.execute(
            """CREATE INDEX IF NOT EXISTS idx_solicitudes_http_recientes_estado
               ON solicitudes_http_recientes (estado_http, creado DESC)"""
        )
        # La tabla lateral conserva solo un HMAC truncado y mantiene compatible
        # la tabla histórica de solicitudes, que no necesita alterar sus columnas.
        con.execute(
            """CREATE TABLE IF NOT EXISTS solicitudes_http_origenes (
                request_id TEXT NOT NULL,
                creado TEXT NOT NULL,
                origen_hmac TEXT NOT NULL,
                PRIMARY KEY (request_id, creado)
            )"""
        )
        con.execute(
            """CREATE INDEX IF NOT EXISTS idx_solicitudes_http_origenes_hash_fecha
               ON solicitudes_http_origenes (origen_hmac, creado DESC)"""
        )
        # Agregados de telemetría por minuto: no guardan IP, usuario, query ni cuerpo.
        # El histograma acotado permite consultar percentiles aproximados sin retener requests.
        con.execute(
            """CREATE TABLE IF NOT EXISTS solicitudes_http_metricas_minuto (
                bucket_minuto TEXT NOT NULL,
                ruta TEXT NOT NULL,
                solicitudes INTEGER NOT NULL DEFAULT 0,
                errores_4xx INTEGER NOT NULL DEFAULT 0,
                errores_5xx INTEGER NOT NULL DEFAULT 0,
                suma_duracion_ms REAL NOT NULL DEFAULT 0,
                maxima_duracion_ms REAL NOT NULL DEFAULT 0,
                latencia_le_10 INTEGER NOT NULL DEFAULT 0,
                latencia_le_25 INTEGER NOT NULL DEFAULT 0,
                latencia_le_50 INTEGER NOT NULL DEFAULT 0,
                latencia_le_100 INTEGER NOT NULL DEFAULT 0,
                latencia_le_250 INTEGER NOT NULL DEFAULT 0,
                latencia_le_500 INTEGER NOT NULL DEFAULT 0,
                latencia_le_1000 INTEGER NOT NULL DEFAULT 0,
                latencia_le_2500 INTEGER NOT NULL DEFAULT 0,
                latencia_le_5000 INTEGER NOT NULL DEFAULT 0,
                latencia_le_10000 INTEGER NOT NULL DEFAULT 0,
                latencia_mayor_10000 INTEGER NOT NULL DEFAULT 0,
                PRIMARY KEY (bucket_minuto, ruta)
            )"""
        )
        con.execute(
            """CREATE INDEX IF NOT EXISTS idx_solicitudes_http_metricas_fecha
               ON solicitudes_http_metricas_minuto (bucket_minuto DESC)"""
        )
        con.execute(
            """CREATE INDEX IF NOT EXISTS idx_solicitudes_http_metricas_ruta_fecha
               ON solicitudes_http_metricas_minuto (ruta, bucket_minuto DESC)"""
        )
        # Solo se guarda la versión y plataforma del cliente, nunca un ID estable.
        con.execute(
            """CREATE TABLE IF NOT EXISTS versiones_app_metricas_minuto (
                bucket_minuto TEXT NOT NULL,
                plataforma TEXT NOT NULL,
                version TEXT NOT NULL,
                solicitudes INTEGER NOT NULL DEFAULT 0,
                PRIMARY KEY (bucket_minuto, plataforma, version)
            )"""
        )
        con.execute(
            """CREATE INDEX IF NOT EXISTS idx_versiones_app_metricas_fecha
               ON versiones_app_metricas_minuto (bucket_minuto DESC)"""
        )
