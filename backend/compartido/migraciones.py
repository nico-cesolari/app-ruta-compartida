# Archivo: backend/compartido/migraciones.py
"""Registro y ejecución de migraciones SQL versionadas del backend.

Los módulos son propietarios de su DDL idempotente. Este runner conserva el
historial de migraciones de datos y aplica cada backfill exactamente una vez,
dentro de la misma transacción usada para inicializar el esquema.
"""

from __future__ import annotations

from datetime import datetime, timezone
from collections.abc import Callable


def _migrar_importes_a_centavos(con) -> None:
    """Backfill de importes históricos almacenados en pesos REAL."""
    con.execute(
        """UPDATE viajes
           SET precio_por_asiento_centavos = CAST(ROUND(precio_por_asiento * 100) AS INTEGER)
           WHERE precio_por_asiento > 0 AND precio_por_asiento_centavos = 0"""
    )
    con.execute(
        """UPDATE paquetes
           SET sena_seguridad_centavos = CAST(ROUND(sena_seguridad * 100) AS INTEGER)
           WHERE sena_seguridad > 0 AND sena_seguridad_centavos = 0"""
    )
    con.execute(
        """UPDATE confirmaciones_cobro
           SET importe_centavos = CAST(ROUND(importe * 100) AS INTEGER)
           WHERE importe > 0 AND importe_centavos = 0"""
    )


def _migrar_timestamps_a_iso_utc(con) -> None:
    """Backfill ISO-8601 UTC de timestamps históricos epoch."""
    from compartido.fechas import migrar_columna_timestamp_iso

    migrar_columna_timestamp_iso(
        con, "registros_pendientes", "email_hash", "creado", "creado_iso",
    )
    migrar_columna_timestamp_iso(
        con, "metodos_pago", "id", "creado", "creado_iso",
    )
    migrar_columna_timestamp_iso(
        con, "paquetes", "id", "creado", "creado_iso",
    )


def _columnas_tabla(con, tabla: str) -> set[str]:
    """Usa la abstracción del driver: PRAGMA se traduce a information_schema en PostgreSQL."""
    return {
        str(fila["name"])
        for fila in con.execute(f"PRAGMA table_info({tabla})").fetchall()
    }


def _normalizar_timestamps_texto(con) -> None:
    """Normaliza timestamps en columnas TEXT para conservar orden cronológico."""
    from compartido.fechas import normalizar_iso_utc

    especificaciones = {
        "viajes": ("id", ("fecha_salida", "creado")),
        "solicitudes_viaje": ("id", ("fecha_salida", "creado")),
        "solicitudes_reserva": ("id", ("creado", "actualizado", "punto_encuentro_actualizado")),
        "eventos": ("id", ("fecha_inicio", "creado")),
        "mensajes": ("id", ("creado",)),
        "mensajes_amigos": ("id", ("creado",)),
        "paquetes": ("id", ("sena_pagada_en", "creado_iso")),
    }
    for tabla, (clave, columnas) in especificaciones.items():
        disponibles = _columnas_tabla(con, tabla)
        if clave not in disponibles:
            continue
        for columna in columnas:
            if columna not in disponibles:
                continue
            filas = con.execute(
                f"SELECT {clave} AS id, {columna} AS valor FROM {tabla} "
                f"WHERE {columna} IS NOT NULL AND trim(CAST({columna} AS TEXT)) != ''"
            ).fetchall()
            for fila in filas:
                try:
                    normalizado = normalizar_iso_utc(fila["valor"])
                except ValueError:
                    continue
                if str(fila["valor"]) != normalizado:
                    con.execute(
                        f"UPDATE {tabla} SET {columna} = ? WHERE {clave} = ?",
                        (normalizado, fila["id"]),
                    )


def _normalizar_fecha_salida_local(con) -> None:
    """Recalcula la fecha calendario desde el instante UTC en la zona de Córdoba.

    No se puede obtener la fecha local cortando los primeros diez caracteres
    del timestamp UTC: una salida cercana a medianoche puede pertenecer al día
    anterior en Argentina.
    """
    from compartido.fechas import fecha_local_calendario

    columnas = _columnas_tabla(con, "viajes")
    if not {"id", "fecha_salida", "fecha_salida_local"}.issubset(columnas):
        return
    filas = con.execute(
        "SELECT id, fecha_salida, fecha_salida_local FROM viajes"
    ).fetchall()
    for fila in filas:
        try:
            fecha_local = fecha_local_calendario(fila["fecha_salida"])
        except (TypeError, ValueError, OverflowError):
            continue
        if str(fila["fecha_salida_local"] or "") != fecha_local:
            con.execute(
                "UPDATE viajes SET fecha_salida_local = ? WHERE id = ?",
                (fecha_local, fila["id"]),
            )


def _normalizar_metodo_principal_unico(con) -> None:
    """Deja un único método principal por cuenta/finalidad y refuerza el índice."""
    grupos = con.execute(
        """SELECT usuario_id, finalidad
           FROM metodos_pago
           GROUP BY usuario_id, finalidad"""
    ).fetchall()

    for grupo in grupos:
        usuario_id = grupo["usuario_id"]
        finalidad = grupo["finalidad"]
        principales = con.execute(
            """SELECT id FROM metodos_pago
               WHERE usuario_id = ? AND finalidad = ? AND principal = 1
               ORDER BY COALESCE(creado_iso, '') DESC, creado DESC, id DESC""",
            (usuario_id, finalidad),
        ).fetchall()

        if principales:
            conservar_id = principales[0]["id"]
            con.execute(
                """UPDATE metodos_pago SET principal = 0
                   WHERE usuario_id = ? AND finalidad = ? AND id != ?""",
                (usuario_id, finalidad, conservar_id),
            )
        else:
            reciente = con.execute(
                """SELECT id FROM metodos_pago
                   WHERE usuario_id = ? AND finalidad = ?
                   ORDER BY COALESCE(creado_iso, '') DESC, creado DESC, id DESC
                   LIMIT 1""",
                (usuario_id, finalidad),
            ).fetchone()
            if reciente:
                con.execute(
                    "UPDATE metodos_pago SET principal = 1 WHERE id = ?",
                    (reciente["id"],),
                )

    con.execute(
        """CREATE UNIQUE INDEX IF NOT EXISTS idx_metodos_pago_principal_unico
           ON metodos_pago (usuario_id, finalidad)
           WHERE principal = 1"""
    )


def _migrar_asientos_reservas_activos(con) -> None:
    """Backfill determinista de las plazas bloqueadas por reservas activas.

    Las reservas aceptadas tienen prioridad sobre las pendientes. Ante datos
    históricos inconsistentes, la restricción única conserva la primera
    asignación; el reconciliador de asientos puede reasignar los registros
    heredados que hayan quedado en conflicto.
    """
    import json

    # Reutiliza el reconciliador canónico antes de crear las restricciones:
    # resuelve colisiones históricas siguiendo la misma prioridad de la app.
    columnas_viajes = _columnas_tabla(con, "viajes")
    if {"id", "layout_asientos", "asientos_totales"}.issubset(columnas_viajes):
        from modulos.viajes.estado_asientos import estado_asientos

        viajes = con.execute(
            """SELECT DISTINCT v.id, v.layout_asientos, v.asientos_totales
               FROM viajes v
               JOIN solicitudes_reserva s ON s.viaje_id = v.id
               WHERE s.estado IN ('pendiente', 'aceptada')
               ORDER BY v.id"""
        ).fetchall()
        for viaje in viajes:
            estado_asientos(
                con, viaje["id"], viaje["layout_asientos"],
                viaje["asientos_totales"], persistir_reparaciones=True,
            )

    filas = con.execute(
        """SELECT id, viaje_id, asientos_ids
           FROM solicitudes_reserva
           WHERE estado IN ('pendiente', 'aceptada')
           ORDER BY viaje_id,
             CASE WHEN estado = 'aceptada' THEN 0 ELSE 1 END,
             creado, id"""
    ).fetchall()
    for fila in filas:
        try:
            asientos = json.loads(fila["asientos_ids"] or "[]")
        except (TypeError, ValueError):
            continue
        if not isinstance(asientos, list):
            continue
        for asiento_id in dict.fromkeys(
            item.strip() for item in asientos
            if isinstance(item, str) and item.strip()
        ):
            con.execute(
                """INSERT INTO solicitudes_asientos_activos
                   (viaje_id, solicitud_id, asiento_id)
                   VALUES (?, ?, ?)
                   ON CONFLICT DO NOTHING""",
                (fila["viaje_id"], fila["id"], asiento_id),
            )


def _normalizar_correo_hash_unico(con) -> None:
    """Aísla conflictos históricos y aplica unicidad en cuentas activas."""
    columnas = _columnas_tabla(con, "usuarios")
    if not columnas or "email_hash" not in columnas:
        return
    if "email_conflicto" not in columnas:
        con.execute("ALTER TABLE usuarios ADD COLUMN email_conflicto INTEGER NOT NULL DEFAULT 0")
    duplicados = con.execute(
        """SELECT email_hash FROM usuarios
           WHERE email_hash IS NOT NULL AND trim(email_hash) != ''
             AND eliminada_en IS NULL
           GROUP BY email_hash HAVING COUNT(*) > 1"""
    ).fetchall()
    for duplicado in duplicados:
        filas = con.execute(
            """SELECT google_id FROM usuarios
               WHERE email_hash = ? AND eliminada_en IS NULL
               ORDER BY COALESCE(creado, '9999-12-31T23:59:59Z'), google_id""",
            (duplicado["email_hash"],),
        ).fetchall()
        # No fusionar datos ni sesiones: los duplicados se ponen en cuarentena.
        for fila in filas[1:]:
            con.execute(
                """UPDATE usuarios SET email_hash = NULL, email_conflicto = 1
                   WHERE google_id = ?""",
                (fila["google_id"],),
            )
    con.execute(
        """CREATE UNIQUE INDEX IF NOT EXISTS ux_usuarios_email_hash_activo
           ON usuarios(email_hash)
           WHERE email_hash IS NOT NULL AND eliminada_en IS NULL"""
    )


def _crear_idempotencia_solicitudes(con) -> None:
    """Registra claves de reintento de reservas sin almacenar la clave original."""
    con.execute(
        """CREATE TABLE IF NOT EXISTS solicitudes_idempotencia (
            usuario_id TEXT NOT NULL,
            clave_hash TEXT NOT NULL CHECK (length(clave_hash) = 64),
            huella_solicitud TEXT NOT NULL CHECK (length(huella_solicitud) = 64),
            solicitud_id TEXT NOT NULL,
            creado TEXT NOT NULL,
            PRIMARY KEY (usuario_id, clave_hash)
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_solicitudes_idempotencia_solicitud
           ON solicitudes_idempotencia (solicitud_id)"""
    )




def _migrar_verificacion_patentes(con) -> None:
    """Permite reclamos de patente sin desplazar al registro activo existente."""
    columnas = _columnas_tabla(con, "vehiculos_conductor")
    if not columnas:
        return
    if "estado_patente" not in columnas:
        con.execute(
            """ALTER TABLE vehiculos_conductor
               ADD COLUMN estado_patente TEXT NOT NULL DEFAULT 'verificada'
               CHECK (estado_patente IN ('verificada', 'pendiente_verificacion'))"""
        )
    # El índice anterior hacía imposible registrar una segunda titularidad
    # declarada. Solo las patentes verificadas conservan unicidad activa.
    con.execute("DROP INDEX IF EXISTS idx_vehiculos_conductor_patente_activa")
    con.execute(
        """CREATE UNIQUE INDEX IF NOT EXISTS idx_vehiculos_conductor_patente_verificada
           ON vehiculos_conductor (patente)
           WHERE estado = 'activo' AND estado_patente = 'verificada'"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_vehiculos_conductor_patente_revision
           ON vehiculos_conductor (patente, estado, estado_patente)"""
    )


def _migrar_moderacion_eventos(con) -> None:
    """Añade moderación conservando como aprobados los eventos históricos."""
    columnas = _columnas_tabla(con, "eventos")
    if not columnas:
        return
    if "estado_moderacion" not in columnas:
        con.execute(
            "ALTER TABLE eventos ADD COLUMN estado_moderacion TEXT NOT NULL DEFAULT 'aprobado'"
        )
    if "moderado_por" not in columnas:
        con.execute("ALTER TABLE eventos ADD COLUMN moderado_por TEXT")
    if "moderado_en" not in columnas:
        con.execute("ALTER TABLE eventos ADD COLUMN moderado_en TEXT")
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_eventos_moderacion_fecha
           ON eventos (estado_moderacion, fecha_inicio, nombre)"""
    )


def _migrar_identidades_reservas_activas(con) -> None:
    """Crea y reconstruye el índice HMAC de identidades de reservas activas."""
    columnas = _columnas_tabla(con, "solicitudes_reserva")
    if not {"id", "pasajero_id", "pasajeros_json", "estado"}.issubset(columnas):
        return

    from modulos.viajes.politicas_solapamiento import (
        hash_identidad_reserva,
        identidades_reserva_existente,
    )

    con.execute(
        """CREATE TABLE IF NOT EXISTS solicitudes_identidades_activas (
            solicitud_id TEXT NOT NULL
                REFERENCES solicitudes_reserva(id) ON DELETE CASCADE,
            identidad_hash TEXT NOT NULL
                CHECK (length(identidad_hash) = 67),
            PRIMARY KEY (solicitud_id, identidad_hash)
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_solicitudes_identidad_hash
           ON solicitudes_identidades_activas (identidad_hash, solicitud_id)"""
    )
    filas = con.execute(
        """SELECT id, pasajero_id, pasajeros_json
           FROM solicitudes_reserva
           WHERE estado IN ('pendiente', 'aceptada')
           ORDER BY id"""
    ).fetchall()
    for fila in filas:
        for identidad in identidades_reserva_existente(fila):
            con.execute(
                """INSERT INTO solicitudes_identidades_activas
                   (solicitud_id, identidad_hash) VALUES (?, ?)
                   ON CONFLICT DO NOTHING""",
                (fila["id"], hash_identidad_reserva(identidad)),
            )


def _reconstruir_indice_asientos_activos(con) -> None:
    """Reconstruye el índice único desde las asignaciones reconciliadas."""
    columnas_reservas = _columnas_tabla(con, "solicitudes_reserva")
    columnas_viajes = _columnas_tabla(con, "viajes")
    columnas_indice = _columnas_tabla(con, "solicitudes_asientos_activos")
    if not {"id", "viaje_id", "estado", "asientos_ids"}.issubset(columnas_reservas):
        return
    if not {"id", "layout_asientos", "asientos_totales"}.issubset(columnas_viajes):
        return
    if not {"viaje_id", "solicitud_id", "asiento_id"}.issubset(columnas_indice):
        return

    import json
    from modulos.viajes.estado_asientos import estado_asientos

    # Descarta entradas antiguas que podrían seguir bloqueando una plaza liberada.
    con.execute("DELETE FROM solicitudes_asientos_activos")
    viajes = con.execute(
        """SELECT DISTINCT v.id, v.layout_asientos, v.asientos_totales
           FROM viajes v
           JOIN solicitudes_reserva s ON s.viaje_id = v.id
           WHERE s.estado IN ('pendiente', 'aceptada')
           ORDER BY v.id"""
    ).fetchall()
    for viaje in viajes:
        estado_asientos(
            con, viaje["id"], viaje["layout_asientos"],
            viaje["asientos_totales"], persistir_reparaciones=True,
        )

    # El reconciliador solo escribe las filas que debió reparar; se repone
    # también el índice de las asignaciones históricas que ya eran válidas.
    filas = con.execute(
        """SELECT id, viaje_id, asientos_ids
           FROM solicitudes_reserva
           WHERE estado IN ('pendiente', 'aceptada')
           ORDER BY viaje_id,
             CASE WHEN estado = 'aceptada' THEN 0 ELSE 1 END,
             creado, id"""
    ).fetchall()
    for fila in filas:
        try:
            asientos = json.loads(fila["asientos_ids"] or "[]")
        except (TypeError, ValueError):
            continue
        if not isinstance(asientos, list):
            continue
        for asiento_id in dict.fromkeys(
            valor.strip() for valor in asientos
            if isinstance(valor, str) and valor.strip()
        ):
            con.execute(
                """INSERT INTO solicitudes_asientos_activos
                   (viaje_id, solicitud_id, asiento_id)
                   VALUES (?, ?, ?)
                   ON CONFLICT DO NOTHING""",
                (fila["viaje_id"], fila["id"], asiento_id),
            )


def _migrar_motivo_viaje_reserva(con) -> None:
    """Añade el motivo a las reservas existentes sin alterar su historial."""
    columnas = _columnas_tabla(con, "solicitudes_reserva")
    if not columnas:
        return
    if "motivo_viaje" not in columnas:
        con.execute(
            "ALTER TABLE solicitudes_reserva ADD COLUMN motivo_viaje TEXT NOT NULL DEFAULT 'otro'"
        )
    con.execute(
        """UPDATE solicitudes_reserva SET motivo_viaje = 'otro'
           WHERE motivo_viaje IS NULL OR trim(motivo_viaje) = ''"""
    )


def _migrar_detalle_motivo_viaje_reserva(con) -> None:
    """Añade un campo opcional para detallar el motivo Otro sin alterar reservas anteriores."""
    columnas = _columnas_tabla(con, "solicitudes_reserva")
    if not columnas:
        return
    if "detalle_motivo_viaje" not in columnas:
        con.execute(
            "ALTER TABLE solicitudes_reserva ADD COLUMN detalle_motivo_viaje TEXT NOT NULL DEFAULT ''"
        )
    con.execute(
        """UPDATE solicitudes_reserva SET detalle_motivo_viaje = ''
           WHERE detalle_motivo_viaje IS NULL"""
    )


def _migrar_propuestas_parciales_reserva(con) -> None:
    """Agrega los datos de una oferta parcial sin alterar la reserva original."""
    columnas = _columnas_tabla(con, "solicitudes_reserva")
    if not columnas:
        return

    nuevas = (
        (
            "propuesta_cantidad_asientos",
            "INTEGER CHECK (propuesta_cantidad_asientos IS NULL "
            "OR propuesta_cantidad_asientos > 0)",
        ),
        ("propuesta_asientos_ids", "TEXT"),
        ("propuesta_vencimiento", "TEXT"),
    )
    for columna, declaracion in nuevas:
        if columna not in columnas:
            con.execute(
                f"ALTER TABLE solicitudes_reserva "
                f"ADD COLUMN {columna} {declaracion}"
            )

    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_solicitudes_propuesta_vencimiento
           ON solicitudes_reserva (propuesta_vencimiento)
           WHERE estado = 'pendiente'
             AND propuesta_vencimiento IS NOT NULL"""
    )


def _migrar_enlaces_compartidos_viajes(con) -> None:
    """Crea el registro de códigos cortos estables para compartir viajes."""
    if not _columnas_tabla(con, "viajes"):
        return
    con.execute(
        """CREATE TABLE IF NOT EXISTS enlaces_compartidos_viajes (
            codigo TEXT PRIMARY KEY CHECK (length(codigo) = 8),
            viaje_id TEXT NOT NULL UNIQUE
                REFERENCES viajes(id) ON DELETE CASCADE,
            creado TEXT NOT NULL
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_enlaces_compartidos_viajes_viaje
           ON enlaces_compartidos_viajes (viaje_id)"""
    )


MIGRACIONES: tuple[tuple[str, Callable], ...] = (
    ("20261122_001_importes_en_centavos", _migrar_importes_a_centavos),
    ("20261122_002_timestamps_iso_utc", _migrar_timestamps_a_iso_utc),
    ("20261123_003_metodo_principal_unico", _normalizar_metodo_principal_unico),
    ("20261123_004_timestamps_texto_utc_canonicos", _normalizar_timestamps_texto),
    ("20261123_005_correo_unico_por_cuenta_activa", _normalizar_correo_hash_unico),
    ("20261123_006_fecha_salida_local_cordoba", _normalizar_fecha_salida_local),
    ("20261123_007_asientos_reserva_unicos", _migrar_asientos_reservas_activos),
    ("20261123_008_identidades_reservas_activas", _migrar_identidades_reservas_activas),
    ("20261220_016_propuestas_parciales_reserva", _migrar_propuestas_parciales_reserva),
    ("20261123_009_reconcilia_indice_asientos_activos", _reconstruir_indice_asientos_activos),
    ("20261124_010_idempotencia_solicitudes_reserva", _crear_idempotencia_solicitudes),
    ("20261127_011_moderacion_eventos", _migrar_moderacion_eventos),
    ("20261127_012_verificacion_patentes", _migrar_verificacion_patentes),
    ("20261203_013_motivo_viaje_reserva", _migrar_motivo_viaje_reserva),
    ("20261203_014_detalle_motivo_viaje_reserva", _migrar_detalle_motivo_viaje_reserva),
    ("20261205_015_enlaces_cortos_viajes", _migrar_enlaces_compartidos_viajes),
)


def aplicar_migraciones(con) -> list[str]:
    """Aplica migraciones no registradas y devuelve sus versiones ejecutadas."""
    con.execute(
        """CREATE TABLE IF NOT EXISTS migraciones_esquema (
            version TEXT PRIMARY KEY,
            aplicada_en TEXT NOT NULL
        )"""
    )
    aplicadas = {
        str(fila["version"])
        for fila in con.execute("SELECT version FROM migraciones_esquema").fetchall()
    }
    ejecutadas: list[str] = []
    for version, migrar in MIGRACIONES:
        if version in aplicadas:
            continue
        migrar(con)
        con.execute(
            """INSERT INTO migraciones_esquema (version, aplicada_en)
               VALUES (?, ?)""",
            (version, datetime.now(timezone.utc).isoformat()),
        )
        ejecutadas.append(version)
    return ejecutadas
