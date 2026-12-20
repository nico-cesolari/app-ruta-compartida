# Archivo: backend/test_esquema.py
"""Pruebas de bootstrap del esquema separado por responsabilidad."""
from __future__ import annotations

import sqlite3

import pytest
from contextlib import contextmanager

from compartido.esquema import inicializar_esquema
from compartido import esquema as esquema_modulo


def test_esquema_crea_todas_las_tablas_y_migraciones_basicas():
    conexion = sqlite3.connect(":memory:")
    conexion.row_factory = sqlite3.Row
    conexion.execute("PRAGMA foreign_keys = ON")

    @contextmanager
    def conexion_prueba():
        yield conexion
        conexion.commit()

    inicializar_esquema(conexion_prueba)
    # Simula el índice de instalaciones anteriores: el bootstrap debe
    # reemplazarlo por el compuesto sin recrearlo en cada arranque.
    conexion.execute(
        """CREATE INDEX idx_metodos_pago_finalidad
           ON metodos_pago (usuario_id, finalidad, principal)"""
    )
    # Simula datos históricos inconsistentes: tres principales para el mismo agregado.
    conexion.execute("PRAGMA foreign_keys = OFF")
    conexion.execute("DROP INDEX IF EXISTS idx_metodos_pago_principal_unico")
    conexion.executemany(
        """INSERT INTO metodos_pago
           (id, usuario_id, tipo, titular, ultimos4, marca, principal,
            creado, finalidad, referencia, creado_iso)
           VALUES (?, ?, 'tarjeta', 'Titular', '4242', 'Visa', 1,
                   ?, 'pago', NULL, ?)""",
        [
            ("metodo-antiguo", "usuario-migracion", 100, "2026-01-01T10:00:00Z"),
            ("metodo-intermedio", "usuario-migracion", 200, "2026-02-01T10:00:00Z"),
            ("metodo-reciente", "usuario-migracion", 300, "2026-03-01T10:00:00Z"),
        ],
    )
    # La segunda inicialización repara los datos y aplica la restricción nueva.
    inicializar_esquema(conexion_prueba)
    migraciones = [
        fila["version"]
        for fila in conexion.execute(
            "SELECT version FROM migraciones_esquema ORDER BY version"
        ).fetchall()
    ]
    assert {
        "20261122_001_importes_en_centavos",
        "20261122_002_timestamps_iso_utc",
    }.issubset(set(migraciones))

    assert len(migraciones) == len(set(migraciones))

    tablas = {
        fila["name"]
        for fila in conexion.execute(
            "SELECT name FROM sqlite_master WHERE type='table'"
        ).fetchall()
    }
    esperadas = {
        "usuarios", "credenciales", "registros_pendientes",
        "tokens_recuperacion_contrasena", "metodos_pago", "paquetes",
        "roles_usuario", "licencias_conducir", "perfiles_conductor", "vehiculos_conductor",
        "eventos", "viajes", "seguimiento_viajes", "paradas_viaje",
        "solicitudes_reserva", "conversaciones", "mensajes",
        "notificaciones", "actividades_usuario", "pasajeros_guardados",
        "invitaciones_amigos", "amistades", "conversaciones_amigos",
        "mensajes_amigos", "reportes_mensajes", "usuarios_bloqueados",
        "tokens_push", "calificaciones", "sesiones_ubicacion_chat",
        "ubicaciones_chat_mensajes", "migraciones_esquema",
    }
    assert esperadas <= tablas

    assert {
        "pagos_sena_confirmados", "pagos_sena_excedentes",
        "pagos_sena_movimientos", "pagos_sena_reintegros",
        "historial_reintegros_sena",
    } <= tablas

    columnas_movimientos = {
        fila["name"] for fila in conexion.execute(
            "PRAGMA table_info(pagos_sena_movimientos)"
        )
    }
    assert {
        "pago_id", "paquete_id", "tipo", "importe_centavos",
        "moneda_codigo", "registrado_en", "conflicto_integridad",
    } <= columnas_movimientos

    columnas_reintegros = {
        fila["name"] for fila in conexion.execute(
            "PRAGMA table_info(pagos_sena_reintegros)"
        )
    }
    assert {
        "clave_idempotencia", "solicitado_por", "solicitado_en",
        "estado_proveedor", "lease_token", "lease_hasta", "ultimo_error",
        "resuelto_en", "referencia_reintegro",
    } <= columnas_reintegros

    columnas_paquetes = {
        fila["name"] for fila in conexion.execute("PRAGMA table_info(paquetes)")
    }
    assert {
        "sena_seguridad", "sena_seguridad_centavos", "estado_pago_sena",
        "metodo_pago_sena", "pago_sena_id", "moneda_sena_codigo",
    } <= columnas_paquetes

    assert "creado_iso" in columnas_paquetes

    columnas_metodos_pago = {
        fila["name"] for fila in conexion.execute("PRAGMA table_info(metodos_pago)")
    }
    assert "creado_iso" in columnas_metodos_pago

    indices_metodos_pago = {
        fila["name"] for fila in conexion.execute("PRAGMA index_list(metodos_pago)")
    }
    assert "idx_metodos_pago_finalidad_orden" in indices_metodos_pago
    assert "idx_metodos_pago_finalidad" not in indices_metodos_pago
    assert "idx_metodos_pago_principal_unico" in indices_metodos_pago
    principales = conexion.execute(
        """SELECT id FROM metodos_pago
           WHERE usuario_id = 'usuario-migracion'
             AND finalidad = 'pago' AND principal = 1"""
    ).fetchall()
    assert [fila["id"] for fila in principales] == ["metodo-reciente"]
    with pytest.raises(sqlite3.IntegrityError):
        conexion.execute(
            """INSERT INTO metodos_pago
               (id, usuario_id, tipo, titular, ultimos4, principal, creado,
                finalidad, creado_iso)
               VALUES ('metodo-duplicado', 'usuario-migracion', 'tarjeta',
                       'Titular', '4242', 1, 400, 'pago', '2026-04-01T10:00:00Z')"""
        )

    plan_listado_metodos = " ".join(
        fila["detail"]
        for fila in conexion.execute(
            """EXPLAIN QUERY PLAN
               SELECT * FROM metodos_pago
               WHERE usuario_id = ? AND finalidad = ?
               ORDER BY principal DESC, creado_iso DESC, creado DESC""",
            ("usuario-1", "pago"),
        )
    )
    assert "idx_metodos_pago_finalidad_orden" in plan_listado_metodos
    assert "TEMP B-TREE" not in plan_listado_metodos.upper()

    columnas_registros_pendientes = {
        fila["name"] for fila in conexion.execute("PRAGMA table_info(registros_pendientes)")
    }
    assert "creado_iso" in columnas_registros_pendientes

    columnas_viajes = {
        fila["name"] for fila in conexion.execute("PRAGMA table_info(viajes)")
    }
    assert {
        "precio_por_asiento", "precio_por_asiento_centavos",
        "moneda_precio_codigo",
    } <= columnas_viajes

    columnas_confirmaciones = {
        fila["name"] for fila in conexion.execute("PRAGMA table_info(confirmaciones_cobro)")
    }
    assert {
        "importe", "importe_centavos", "moneda_codigo",
    } <= columnas_confirmaciones

    columnas_eventos = {
        fila["name"] for fila in conexion.execute("PRAGMA table_info(eventos)")
    }
    assert {"imagen_url", "icono", "es_demo", "estado_moderacion", "moderado_por", "moderado_en"} <= columnas_eventos
    indices_eventos = {
        fila["name"] for fila in conexion.execute("PRAGMA index_list(eventos)")
    }
    assert "idx_eventos_moderacion_fecha" in indices_eventos

    columnas_sesiones_ubicacion = {
        fila["name"] for fila in conexion.execute("PRAGMA table_info(sesiones_ubicacion_chat)")
    }
    assert {"ended_at", "status", "expires_at"} <= columnas_sesiones_ubicacion

    indices_vehiculos = {
        fila["name"] for fila in conexion.execute("PRAGMA index_list(vehiculos_conductor)")
    }
    assert "idx_vehiculos_conductor_principal_unico" in indices_vehiculos
    columnas_vehiculos = {
        fila["name"] for fila in conexion.execute("PRAGMA table_info(vehiculos_conductor)")
    }
    assert "estado_patente" in columnas_vehiculos
    assert "idx_vehiculos_conductor_patente_verificada" in indices_vehiculos
    assert "idx_vehiculos_conductor_patente_revision" in indices_vehiculos
    assert "idx_vehiculos_conductor_patente_activa" not in indices_vehiculos
    indices_perfil_legacy = {
        fila["name"] for fila in conexion.execute("PRAGMA index_list(perfiles_conductor)")
    }
    assert "idx_perfiles_conductor_patente" not in indices_perfil_legacy

    indices_viajes = {
        fila["name"] for fila in conexion.execute("PRAGMA index_list(viajes)")
    }
    assert "idx_viajes_fecha_salida_id" in indices_viajes

    indices_reservas = {
        fila["name"] for fila in conexion.execute("PRAGMA index_list(solicitudes_reserva)")
    }
    assert "idx_reservas_viaje_pasajero" in indices_reservas

    columnas_usuarios = {
        fila["name"] for fila in conexion.execute("PRAGMA table_info(usuarios)")
    }
    assert {"telefono", "ciudad", "bio", "fecha_nacimiento", "nombre_confirmado"} <= columnas_usuarios
    conexion.close()


def test_bootstrap_toma_lock_global_antes_de_ejecutar_ddl(monkeypatch):
    eventos = []
    conexion = object()

    @contextmanager
    def conexion_prueba():
        yield conexion

    monkeypatch.setattr(
        esquema_modulo,
        "bloquear_recurso",
        lambda _con, recurso: eventos.append(("lock", recurso)),
    )
    nombres_ddl = (
        "crear_tablas_base",
        "crear_tablas_pagos",
        "crear_tablas_conductor",
        "crear_tablas_viajes",
        "crear_tablas_pasajeros_guardados",
        "crear_tablas_solicitudes_viaje",
        "crear_tablas_social",
        "crear_tablas_mensajeria",
        "crear_tablas_notificaciones",
        "crear_tablas_push",
        "crear_tablas_calificaciones",
    )
    for nombre in nombres_ddl:
        monkeypatch.setattr(
            esquema_modulo,
            nombre,
            lambda _con, nombre=nombre: eventos.append(nombre),
        )
    monkeypatch.setattr(
        esquema_modulo,
        "aplicar_migraciones",
        lambda _con: eventos.append("migraciones"),
    )

    inicializar_esquema(conexion_prueba)

    assert eventos[0] == ("lock", "ruta-compartida:bootstrap-esquema")
    assert eventos[1] == "crear_tablas_base"
    assert eventos[-1] == "migraciones"



def test_migracion_idempotente_del_vehiculo_unico_a_la_flota():
    """Convierte el vehículo anterior en el principal sin duplicarlo al reiniciar."""
    conexion = sqlite3.connect(":memory:")
    conexion.row_factory = sqlite3.Row

    @contextmanager
    def conexion_prueba():
        yield conexion
        conexion.commit()

    conexion.execute("PRAGMA foreign_keys = OFF")
    inicializar_esquema(conexion_prueba)
    conexion.execute(
        """INSERT INTO perfiles_conductor
           (usuario_id, marca_modelo, marca, modelo, version, anio, patente,
            color, foto_vehiculo, creado, actualizado, revision)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            "conductor-legado", "Toyota Corolla", "Toyota", "Corolla", "XEI",
            2022, "AA123BB", "Blanco", "vehiculos/legado.jpg",
            "2026-01-01T10:00:00Z", "2026-01-02T10:00:00Z", 3,
        ),
    )
    conexion.commit()

    inicializar_esquema(conexion_prueba)
    inicializar_esquema(conexion_prueba)

    filas = conexion.execute(
        """SELECT id, usuario_id, marca_modelo, patente, foto_vehiculo,
                  tipo_vehiculo, estado, es_principal, revision
           FROM vehiculos_conductor WHERE usuario_id = ?""",
        ("conductor-legado",),
    ).fetchall()

    assert len(filas) == 1
    assert filas[0]["id"] == "legacy-conductor-legado"
    assert filas[0]["marca_modelo"] == "Toyota Corolla"
    assert filas[0]["patente"] == "AA123BB"
    assert filas[0]["foto_vehiculo"] == "vehiculos/legado.jpg"
    assert filas[0]["tipo_vehiculo"] == "auto"
    assert filas[0]["estado"] == "activo"
    assert filas[0]["es_principal"] == 1
    assert filas[0]["revision"] == 3
    conexion.close()
