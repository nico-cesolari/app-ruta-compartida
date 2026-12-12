# Archivo: backend/test_postgres_schema.py
"""Smoke test de integración del esquema sobre un PostgreSQL descartable."""
from __future__ import annotations

import os
from urllib.parse import urlparse

import pytest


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


def test_esquema_real_inicializa_reservas_pagos_y_paquetes(monkeypatch):
    """Aplica el esquema modular y consulta tablas e índices en PostgreSQL."""
    database_url = _url_postgres_descartable()
    if not database_url:
        pytest.skip("Requiere TEST_DATABASE_URL local y descartable.")

    monkeypatch.setenv("DATABASE_URL", database_url)
    monkeypatch.setenv("JWT_SECRET", os.environ.get("JWT_SECRET") or "test-only-jwt-secret-not-for-production-0123456789-abcdef")
    import db_postgres

    # db_postgres captura DATABASE_URL al importarse; fijamos el valor del test
    # para que la suite no dependa del orden de importación de otros módulos.
    monkeypatch.setattr(db_postgres, "DATABASE_URL", database_url)
    db_postgres.cerrar_pool()

    from compartido.esquema import inicializar_esquema

    try:
        inicializar_esquema(db_postgres.conexion)
        with db_postgres.conexion() as con:
            tablas = {
                fila["nombre"]
                for fila in con.execute(
                    """SELECT tablename AS nombre
                       FROM pg_catalog.pg_tables
                       WHERE schemaname = current_schema()"""
                ).fetchall()
            }
            indices = {
                fila["nombre"]
                for fila in con.execute(
                    """SELECT indexname AS nombre
                       FROM pg_catalog.pg_indexes
                       WHERE schemaname = current_schema()"""
                ).fetchall()
            }

        assert {
            "usuarios",
            "vehiculos_conductor",
            "viajes",
            "solicitudes_reserva",
            "solicitudes_asientos_activos",
            "paquetes",
            "confirmaciones_cobro",
            "metodos_pago",
            "pagos_sena_confirmados",
            "pagos_sena_preferencias",
            "sesiones_refresh",
            "notificaciones_outbox",
            "notificaciones_outbox_destinos",
            "notificaciones_outbox_dispositivos",
            "migraciones_esquema",
        } <= tablas
        with db_postgres.conexion() as con:
            columnas_monetarias = {
                fila["nombre"]
                for fila in con.execute(
                    """SELECT table_name || '.' || column_name AS nombre
                       FROM information_schema.columns
                       WHERE table_schema = current_schema()
                         AND table_name IN (
                           'viajes', 'paquetes', 'confirmaciones_cobro',
                           'metodos_pago', 'registros_pendientes',
                           'notificaciones_outbox'
                         )"""
                ).fetchall()
            }
        with db_postgres.conexion() as con:
            migraciones = {
                fila["version"]
                for fila in con.execute(
                    "SELECT version FROM migraciones_esquema"
                ).fetchall()
            }
        assert {
            "20261122_001_importes_en_centavos",
            "20261122_002_timestamps_iso_utc",
            "20261123_007_asientos_reserva_unicos",
        } <= migraciones

        assert {
            "viajes.precio_por_asiento_centavos",
            "viajes.vehiculo_version_snapshot",
            "paquetes.sena_seguridad_centavos",
            "confirmaciones_cobro.importe_centavos",
            "metodos_pago.creado_iso",
            "paquetes.creado_iso",
            "registros_pendientes.creado_iso",
            "notificaciones_outbox.reclamo_id",
        } <= columnas_monetarias

        assert "idx_calificaciones_destinatario" not in indices
        assert "idx_pagos_sena_reintegros_estado_fecha" not in indices
        assert {
            "idx_viajes_publicados_fecha_local",
            "idx_viajes_publicados_disponibles_fecha",
            "idx_viajes_fecha_salida_id",
            "idx_calificaciones_destinatario_puntaje",
            "idx_metodos_pago_principal_unico",
            "idx_reserva_activa_pasajero_viaje",
            "idx_solicitudes_reserva_id_viaje",
            "idx_reservas_viaje_estado",
            "idx_reservas_viaje_pasajero",
            "idx_reservas_viaje_fecha_id",
            "idx_pagos_sena_confirmados_fecha",
            "idx_pagos_sena_reintegros_estado_fecha_id",
            "idx_sesiones_refresh_familia",
            "idx_sesiones_refresh_usuario",
            "idx_notificaciones_outbox_reclamables",
            "idx_notificaciones_outbox_procesadas",
            "idx_usuarios_email_hash",
            "ux_usuarios_email_hash_activo",
            "idx_credenciales_email_hash",
            "idx_registros_pendientes_email_hash",
            "idx_vehiculos_conductor_patente_activa",
            "idx_vehiculos_conductor_principal_unico",
            "idx_vehiculos_conductor_estado",
            "idx_tokens_recuperacion_contrasena_email_hash",
        } <= indices
    finally:
        db_postgres.cerrar_pool()
