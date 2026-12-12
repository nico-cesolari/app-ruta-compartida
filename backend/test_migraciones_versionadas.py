# Archivo: backend/test_migraciones_versionadas.py
"""Pruebas de backfills monetarios y temporales versionados."""

import sqlite3

from compartido.migraciones import aplicar_migraciones


def _base_legacy() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY,
            fecha_salida TEXT,
            fecha_salida_local TEXT,
            creado TEXT,
            precio_por_asiento REAL NOT NULL,
            precio_por_asiento_centavos INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE usuarios (
            google_id TEXT PRIMARY KEY,
            email_hash TEXT,
            creado TEXT,
            eliminada_en TEXT
        );
        CREATE TABLE paquetes (
            id TEXT PRIMARY KEY,
            sena_seguridad REAL NOT NULL,
            sena_seguridad_centavos INTEGER NOT NULL DEFAULT 0,
            creado INTEGER NOT NULL,
            creado_iso TEXT
        );
        CREATE TABLE confirmaciones_cobro (
            id TEXT PRIMARY KEY,
            importe REAL NOT NULL,
            importe_centavos INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE registros_pendientes (
            email_hash TEXT PRIMARY KEY,
            creado INTEGER NOT NULL,
            creado_iso TEXT
        );
        CREATE TABLE metodos_pago (
            id TEXT PRIMARY KEY,
            usuario_id TEXT NOT NULL,
            finalidad TEXT NOT NULL,
            principal INTEGER NOT NULL DEFAULT 0,
            creado INTEGER NOT NULL,
            creado_iso TEXT
        );
        CREATE TABLE eventos (
            id TEXT PRIMARY KEY, creador_id TEXT, nombre TEXT, ubicacion TEXT,
            fecha_inicio TEXT, descripcion TEXT, creado TEXT,
            imagen_url TEXT, icono TEXT, es_demo INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE vehiculos_conductor (
            id TEXT PRIMARY KEY, usuario_id TEXT NOT NULL,
            patente TEXT NOT NULL, estado TEXT NOT NULL DEFAULT 'activo',
            es_principal INTEGER NOT NULL DEFAULT 0
        );
        CREATE UNIQUE INDEX idx_vehiculos_conductor_patente_activa
            ON vehiculos_conductor (patente) WHERE estado = 'activo';
        INSERT INTO vehiculos_conductor
            (id, usuario_id, patente, estado, es_principal)
            VALUES ('vehiculo-historico', 'usuario-1', 'AA123BB', 'activo', 1);
        INSERT INTO eventos (
            id, creador_id, nombre, ubicacion, fecha_inicio, descripcion,
            creado, imagen_url, icono, es_demo
        ) VALUES (
            'evento-historico', 'usuario-1', 'Festival', 'Leones',
            '2027-02-10', 'Evento existente', '2026-11-20', NULL, NULL, 0
        );
        INSERT INTO viajes VALUES (
            'v1', '2026-11-23T02:30:00Z', '2026-11-23',
            '2026-11-22T12:00:00+00:00', 1250.25, 0
        );
        INSERT INTO paquetes VALUES ('p1', 1000.05, 0, 0, NULL);
        INSERT INTO confirmaciones_cobro VALUES ('c1', 199.99, 0);
        INSERT INTO registros_pendientes VALUES ('correo-hash', 0, NULL);
        INSERT INTO metodos_pago VALUES ('m1', 'usuario-1', 'pasajero', 1, 1760000000, NULL);
        """
    )
    return con


def test_backfills_de_dinero_y_fechas_se_aplican_una_sola_vez():
    con = _base_legacy()

    ejecutadas = aplicar_migraciones(con)
    assert ejecutadas == [
        "20261122_001_importes_en_centavos",
        "20261122_002_timestamps_iso_utc",
        "20261123_003_metodo_principal_unico",
        "20261123_004_timestamps_texto_utc_canonicos",
        "20261123_005_correo_unico_por_cuenta_activa",
        "20261123_006_fecha_salida_local_cordoba",
        "20261123_007_asientos_reserva_unicos",
        "20261123_008_identidades_reservas_activas",
        "20261123_009_reconcilia_indice_asientos_activos",
        "20261124_010_idempotencia_solicitudes_reserva",
        "20261127_011_moderacion_eventos",
        "20261127_012_verificacion_patentes",
        "20261203_013_motivo_viaje_reserva",
        "20261203_014_detalle_motivo_viaje_reserva",
        "20261205_015_enlaces_cortos_viajes",
    ]

    assert con.execute(
        "SELECT precio_por_asiento_centavos FROM viajes WHERE id = 'v1'"
    ).fetchone()[0] == 125025
    assert con.execute(
        "SELECT sena_seguridad_centavos FROM paquetes WHERE id = 'p1'"
    ).fetchone()[0] == 100005
    assert con.execute(
        "SELECT importe_centavos FROM confirmaciones_cobro WHERE id = 'c1'"
    ).fetchone()[0] == 19999

    fechas = {
        "paquetes": con.execute(
            "SELECT creado_iso FROM paquetes WHERE id = 'p1'"
        ).fetchone()[0],
        "registros": con.execute(
            "SELECT creado_iso FROM registros_pendientes WHERE email_hash = 'correo-hash'"
        ).fetchone()[0],
        "metodos": con.execute(
            "SELECT creado_iso FROM metodos_pago WHERE id = 'm1'"
        ).fetchone()[0],
    }
    assert fechas["paquetes"] == "1970-01-01T00:00:00.000000Z"
    assert fechas["registros"] == "1970-01-01T00:00:00.000000Z"
    assert fechas["metodos"] == "2025-10-09T08:53:20.000000Z"

    columnas_eventos = {
        fila["name"] for fila in con.execute("PRAGMA table_info(eventos)")
    }
    assert {"estado_moderacion", "moderado_por", "moderado_en"} <= columnas_eventos
    evento_historico = con.execute(
        "SELECT estado_moderacion, moderado_por, moderado_en FROM eventos WHERE id = 'evento-historico'"
    ).fetchone()
    assert tuple(evento_historico) == ("aprobado", None, None)

    vehiculo_historico = con.execute(
        "SELECT estado_patente FROM vehiculos_conductor WHERE id = 'vehiculo-historico'"
    ).fetchone()
    assert vehiculo_historico["estado_patente"] == "verificada"
    indices_vehiculos = {
        fila["name"] for fila in con.execute("PRAGMA index_list(vehiculos_conductor)")
    }
    assert "idx_vehiculos_conductor_patente_activa" not in indices_vehiculos
    assert "idx_vehiculos_conductor_patente_verificada" in indices_vehiculos
    con.execute(
        """INSERT INTO vehiculos_conductor
           (id, usuario_id, patente, estado, es_principal, estado_patente)
           VALUES ('vehiculo-en-revision', 'usuario-2', 'AA123BB', 'activo', 0,
                   'pendiente_verificacion')"""
    )
    try:
        con.execute(
            """INSERT INTO vehiculos_conductor
               (id, usuario_id, patente, estado, es_principal, estado_patente)
               VALUES ('vehiculo-duplicado-verificado', 'usuario-3', 'AA123BB',
                       'activo', 0, 'verificada')"""
        )
        raise AssertionError("No debe existir una segunda patente verificada.")
    except sqlite3.IntegrityError:
        pass

    viaje = con.execute(
        "SELECT fecha_salida, fecha_salida_local FROM viajes WHERE id = 'v1'"
    ).fetchone()
    assert viaje["fecha_salida"] == "2026-11-23T02:30:00.000000Z"
    assert viaje["fecha_salida_local"] == "2026-11-22"

    assert aplicar_migraciones(con) == []
    con.close()

def test_migracion_motivo_viaje_conserva_reservas_historicas_y_es_idempotente():
    from compartido.migraciones import _migrar_motivo_viaje_reserva

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY, estado TEXT NOT NULL
        );
        INSERT INTO solicitudes_reserva (id, estado)
        VALUES ('solicitud-antigua', 'aceptada');
        """
    )

    _migrar_motivo_viaje_reserva(con)
    _migrar_motivo_viaje_reserva(con)

    fila = con.execute(
        "SELECT motivo_viaje FROM solicitudes_reserva WHERE id = 'solicitud-antigua'"
    ).fetchone()
    assert fila["motivo_viaje"] == "otro"
    con.execute(
        """INSERT INTO solicitudes_reserva (id, estado)
           VALUES ('solicitud-nueva', 'pendiente')"""
    )
    assert con.execute(
        "SELECT motivo_viaje FROM solicitudes_reserva WHERE id = 'solicitud-nueva'"
    ).fetchone()["motivo_viaje"] == "otro"
    con.close()


def test_migracion_detalle_motivo_viaje_conserva_reservas_y_es_idempotente():
    from compartido.migraciones import _migrar_detalle_motivo_viaje_reserva

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY,
            motivo_viaje TEXT NOT NULL DEFAULT 'otro'
        );
        INSERT INTO solicitudes_reserva (id, motivo_viaje)
        VALUES ('reserva-antigua', 'otro');
        """
    )

    _migrar_detalle_motivo_viaje_reserva(con)
    _migrar_detalle_motivo_viaje_reserva(con)

    anterior = con.execute(
        "SELECT motivo_viaje, detalle_motivo_viaje FROM solicitudes_reserva WHERE id = 'reserva-antigua'"
    ).fetchone()
    assert tuple(anterior) == ("otro", "")

    con.execute(
        "INSERT INTO solicitudes_reserva (id, motivo_viaje) VALUES ('reserva-nueva', 'trabajo')"
    )
    nuevo = con.execute(
        "SELECT detalle_motivo_viaje FROM solicitudes_reserva WHERE id = 'reserva-nueva'"
    ).fetchone()
    assert nuevo["detalle_motivo_viaje"] == ""
    con.close()
