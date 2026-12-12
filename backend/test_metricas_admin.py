# Archivo: backend/test_metricas_admin.py
"""Pruebas de agregados HTTP, métricas históricas y cobertura de datos."""
from __future__ import annotations

import sqlite3
import time
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone

from modulos.observabilidad import esquema as esquema_http
from modulos.observabilidad import metricas_admin
from modulos.observabilidad import solicitudes_recientes as telemetria


@contextmanager
def _conexion(con):
    yield con


def _crear_tablas_negocio(con):
    con.executescript(
        """
        CREATE TABLE actividad_sistema (
            usuario_id TEXT, creado TEXT, actor_tipo TEXT
        );
        CREATE TABLE usuarios (
            google_id TEXT, creado TEXT, eliminada_en TEXT
        );
        CREATE TABLE viajes (
            id TEXT, estado TEXT, fecha_salida TEXT, creado TEXT, es_demo INTEGER
        );
        CREATE TABLE solicitudes_reserva (
            id TEXT, viaje_id TEXT, estado TEXT, creado TEXT, actualizado TEXT
        );
        CREATE TABLE paquetes (id TEXT, viaje_id TEXT);
        CREATE TABLE confirmaciones_cobro (
            viaje_id TEXT, moneda_codigo TEXT, importe_centavos INTEGER,
            estado_pago TEXT, confirmado_en TEXT
        );
        CREATE TABLE pagos_sena_movimientos (
            paquete_id TEXT, moneda_codigo TEXT, importe_centavos INTEGER,
            registrado_en TEXT, conflicto_integridad INTEGER
        );
        CREATE TABLE pagos_sena_reintegros (
            paquete_id TEXT,
            moneda_codigo TEXT, importe_centavos INTEGER,
            estado TEXT, resuelto_en TEXT
        );
        """
    )


def test_metricas_http_persisten_por_minuto_y_sin_identidad_personal(monkeypatch):
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    monkeypatch.setattr(esquema_http, "conexion", lambda: _conexion(con))
    esquema_http.inicializar_tabla_solicitudes_http()
    _crear_tablas_negocio(con)
    monkeypatch.setattr(telemetria, "conexion", lambda: _conexion(con))
    monkeypatch.setattr(metricas_admin, "conexion", lambda: _conexion(con))
    monkeypatch.setattr(
        telemetria, "_ULTIMA_LIMPIEZA_METRICAS", time.monotonic(),
    )

    ahora = datetime.now(timezone.utc).replace(second=0, microsecond=0)
    marca = (ahora - timedelta(minutes=1)).isoformat(timespec="microseconds")
    registros = [
        {
            "request_id": "ok-1", "method": "GET", "path": "/mobile/viajes",
            "status_code": 200, "duration_ms": 24, "created_at": marca,
            "app_version": "1.4.2", "plataforma": "ios",
        },
        {
            "request_id": "error-1", "method": "POST", "path": "/mobile/reservas",
            "status_code": 503, "duration_ms": 890, "created_at": marca,
            "app_version": "1.4.2", "plataforma": "ios",
        },
    ]
    normalizados = [telemetria._normalizar_solicitud(registro) for registro in registros]
    telemetria._persistir_lote(normalizados)

    # Los movimientos reales se suman por moneda y excluyen viajes demo.
    con.execute(
        "INSERT INTO viajes VALUES (?, ?, ?, ?, ?)",
        ("viaje-real", "publicado", "2026-12-02T13:00:00+00:00", marca, 0),
    )
    con.execute(
        "INSERT INTO viajes VALUES (?, ?, ?, ?, ?)",
        ("viaje-demo", "publicado", "2026-12-02T13:00:00+00:00", marca, 1),
    )
    con.execute("INSERT INTO paquetes VALUES (?, ?)", ("paquete-real", "viaje-real"))
    con.execute("INSERT INTO paquetes VALUES (?, ?)", ("paquete-demo", "viaje-demo"))
    con.execute(
        "INSERT INTO confirmaciones_cobro VALUES (?, ?, ?, ?, ?)",
        ("viaje-real", "ARS", 1000, "pagado", marca),
    )
    con.execute(
        "INSERT INTO confirmaciones_cobro VALUES (?, ?, ?, ?, ?)",
        ("viaje-demo", "ARS", 9999, "pagado", marca),
    )
    con.execute(
        "INSERT INTO pagos_sena_movimientos VALUES (?, ?, ?, ?, ?)",
        ("paquete-real", "ARS", 2000, marca, 0),
    )
    con.execute(
        "INSERT INTO pagos_sena_movimientos VALUES (?, ?, ?, ?, ?)",
        ("paquete-demo", "ARS", 8888, marca, 0),
    )
    con.execute(
        """INSERT INTO pagos_sena_reintegros
           (paquete_id, moneda_codigo, importe_centavos, estado, resuelto_en)
           VALUES (?, ?, ?, ?, ?)""",
        ("paquete-real", "ARS", 500, "reintegrado", marca),
    )

    agregados = con.execute(
        """SELECT SUM(solicitudes) AS total, SUM(errores_5xx) AS errores,
                  SUM(latencia_le_25) AS rapidas, SUM(latencia_le_1000) AS lentas
           FROM solicitudes_http_metricas_minuto"""
    ).fetchone()
    versiones = con.execute(
        """SELECT plataforma, version, solicitudes
           FROM versiones_app_metricas_minuto"""
    ).fetchone()
    columnas_recientes = {
        fila["name"] for fila in con.execute("PRAGMA table_info(solicitudes_http_recientes)")
    }

    assert agregados["total"] == 2
    assert agregados["errores"] == 1
    assert agregados["rapidas"] == 1
    assert agregados["lentas"] == 1
    assert dict(versiones) == {
        "plataforma": "ios", "version": "1.4.2", "solicitudes": 2,
    }
    assert "app_version" not in columnas_recientes
    assert "plataforma" not in columnas_recientes

    resumen = metricas_admin.resumen_metricas_admin(
        "1h", ahora=ahora,
    )
    assert resumen["salud_http"]["solicitudes"] == 2
    assert resumen["salud_http"]["errores_5xx"] == 1
    assert resumen["salud_http"]["p50_ms_aproximado"] is not None
    assert resumen["salud_http"]["p95_ms_aproximado"] is not None
    assert resumen["versiones_app"]["items"][0]["solicitudes"] == 2
    assert resumen["versiones_app"]["usuarios_bloqueados_por_version_minima"]["estado"] == "sin_datos"
    assert resumen["embudo"]["etapas"][0]["estado"] == "sin_datos"
    assert resumen["negocio"]["usuarios_con_actividad_auditada"] == 0
    assert resumen["negocio"]["viajes_publicados"] == 1
    assert resumen["negocio"]["cobros"] == [
        {"moneda": "ARS", "importe_centavos": 3000, "operaciones": 2},
    ]
    assert resumen["negocio"]["reintegros"] == [
        {"moneda": "ARS", "importe_centavos": 500, "operaciones": 1},
    ]
    con.close()


def test_percentil_aproximado_identifica_el_bucket_y_no_inventa_muestra():
    assert metricas_admin._percentil([0] * 10 + [4], 12000, 0.95) == 12000
    assert metricas_admin._percentil([0] * 10 + [4], 12000, 0.50) == 12000
    assert metricas_admin._percentil([0] * 11, 0, 0.95) is None



def test_pausar_captura_no_interrumpe_el_monitor_reciente(monkeypatch):
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    monkeypatch.setattr(esquema_http, "conexion", lambda: _conexion(con))
    esquema_http.inicializar_tabla_solicitudes_http()
    monkeypatch.setattr(telemetria, "conexion", lambda: _conexion(con))
    monkeypatch.setenv("RUTA_COMPARTIDA_ADMIN_METRICAS_CAPTURA_ENABLED", "false")

    registro = telemetria._normalizar_solicitud({
        "request_id": "monitor-1",
        "method": "GET",
        "path": "/mobile/viajes",
        "status_code": 200,
        "duration_ms": 12,
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    telemetria._persistir_lote([registro])

    assert con.execute("SELECT COUNT(*) FROM solicitudes_http_recientes").fetchone()[0] == 1
    assert con.execute("SELECT COUNT(*) FROM solicitudes_http_metricas_minuto").fetchone()[0] == 0
    con.close()


def test_rutas_agregadas_reemplazan_identificadores_variables():
    ruta = (
        "/mobile/viajes/12345/reservas/"
        "550e8400-e29b-41d4-a716-446655440000"
    )
    assert telemetria._normalizar_ruta_agregada(ruta) == (
        "/mobile/viajes/{id}/reservas/{id}"
    )
