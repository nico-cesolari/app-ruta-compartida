# Archivo: backend/modulos/pagos/persistencia/esquema.py
"""Esquema de persistencia y migraciones propiedad de Pagos."""
from __future__ import annotations



def crear_tablas_pagos(con) -> None:
    """Crea medios de pago, paquetes y auditoría de señas confirmadas."""
    con.execute(
        """CREATE TABLE IF NOT EXISTS metodos_pago (
            id         TEXT PRIMARY KEY,
            usuario_id TEXT NOT NULL REFERENCES usuarios(google_id),
            tipo       TEXT NOT NULL,
            titular    TEXT NOT NULL,
            ultimos4   TEXT NOT NULL,
            marca      TEXT,
            principal  INTEGER NOT NULL DEFAULT 0,
            creado     INTEGER NOT NULL,
            finalidad  TEXT NOT NULL DEFAULT 'pago' CHECK (finalidad IN ('pago', 'cobro')),
            referencia TEXT,
            creado_iso TEXT)"""
    )
    columnas_pagos = {
        fila["name"] for fila in con.execute("PRAGMA table_info(metodos_pago)")
    }
    if "finalidad" not in columnas_pagos:
        con.execute(
            "ALTER TABLE metodos_pago ADD COLUMN finalidad TEXT NOT NULL DEFAULT 'pago'"
        )
    if "referencia" not in columnas_pagos:
        con.execute("ALTER TABLE metodos_pago ADD COLUMN referencia TEXT")
    if "creado_iso" not in columnas_pagos:
        con.execute("ALTER TABLE metodos_pago ADD COLUMN creado_iso TEXT")
    # Migra los enlaces guardados históricamente en titular sin perderlos.
    con.execute(
        """UPDATE metodos_pago
           SET referencia = titular, titular = 'Mercado Pago'
           WHERE finalidad = 'cobro' AND tipo = 'mercadopago'
             AND referencia IS NULL AND LOWER(titular) LIKE 'https://%'"""
    )
    # La lista se filtra por cuenta/finalidad y se ordena por principal y fecha.
    # El índice compuesto evita ordenar todas las filas en cada consulta.
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_metodos_pago_finalidad_orden
           ON metodos_pago (
               usuario_id, finalidad, principal DESC, creado_iso DESC, creado DESC
           )"""
    )
    # Repara datos históricos antes de imponer la regla a nivel de base.
    # Conserva como principal el método más reciente de cada cuenta/finalidad.
    con.execute(
        """UPDATE metodos_pago
           SET principal = 0
           WHERE principal = 1
             AND EXISTS (
                 SELECT 1
                 FROM metodos_pago otro
                 WHERE otro.usuario_id = metodos_pago.usuario_id
                   AND otro.finalidad = metodos_pago.finalidad
                   AND otro.principal = 1
                   AND (
                       COALESCE(otro.creado_iso, '') > COALESCE(metodos_pago.creado_iso, '')
                       OR (
                           COALESCE(otro.creado_iso, '') = COALESCE(metodos_pago.creado_iso, '')
                           AND otro.creado > metodos_pago.creado
                       )
                       OR (
                           COALESCE(otro.creado_iso, '') = COALESCE(metodos_pago.creado_iso, '')
                           AND otro.creado = metodos_pago.creado
                           AND otro.id > metodos_pago.id
                       )
                   )
             )"""
    )
    # Defensa final: ninguna ruta puede dejar dos métodos principales en el mismo agregado.
    con.execute(
        """CREATE UNIQUE INDEX IF NOT EXISTS idx_metodos_pago_principal_unico
           ON metodos_pago (usuario_id, finalidad)
           WHERE principal = 1"""
    )
    # Reemplaza el índice anterior, que era un prefijo redundante del nuevo.
    con.execute("DROP INDEX IF EXISTS idx_metodos_pago_finalidad")
    con.execute(
        """CREATE TABLE IF NOT EXISTS paquetes (
            id            TEXT PRIMARY KEY,
            usuario_id    TEXT NOT NULL REFERENCES usuarios(google_id),
            viaje_id      TEXT NOT NULL,
            viaje_resumen TEXT NOT NULL,
            descripcion   TEXT NOT NULL,
            tamano        TEXT NOT NULL,
            peso_kg       REAL NOT NULL,
            destinatario  TEXT NOT NULL,
            telefono_dest TEXT NOT NULL,
            estado        TEXT NOT NULL DEFAULT 'pendiente',
            creado        INTEGER NOT NULL,
            creado_iso    TEXT)"""
    )

    columnas_paquetes = {
        fila["name"] for fila in con.execute("PRAGMA table_info(paquetes)")
    }
    for columna, declaracion in (
        ("sena_seguridad", "REAL NOT NULL DEFAULT 1000"),
        ("sena_seguridad_centavos", "INTEGER NOT NULL DEFAULT 0"),
        ("creado_iso", "TEXT"),
        ("estado_pago_sena", "TEXT NOT NULL DEFAULT 'pendiente'"),
        ("metodo_pago_sena", "TEXT"),
        ("preferencia_pago_sena", "TEXT"),
        ("checkout_sena_token", "TEXT"),
        ("checkout_sena_lease_hasta", "INTEGER NOT NULL DEFAULT 0"),
        ("pago_sena_id", "TEXT"),
        ("sena_pagada_en", "TEXT"),
        ("moneda_sena_codigo", "TEXT"),
    ):
        if columna not in columnas_paquetes:
            con.execute(
                f"ALTER TABLE paquetes ADD COLUMN {columna} {declaracion}"
            )

    # Índice para las listas del remitente: filtra por usuario y pagina
    # en el orden cronológico usado por listar_paquetes.
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_paquetes_usuario_fecha
           ON paquetes (usuario_id, creado_iso DESC, creado DESC)"""
    )
    # Índice para los paquetes recibidos: primero localiza los viajes del
    # conductor y luego filtra/ordena sus envíos por estado y fecha.
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_paquetes_viaje_estado_fecha
           ON paquetes (viaje_id, estado, creado_iso DESC, creado DESC)"""
    )
    # Índices alineados con el cursor compuesto (creado, id) de los listados.
    # Se mantienen los índices históricos usados por consultas antiguas.
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_paquetes_usuario_cursor
           ON paquetes (usuario_id, creado DESC, id DESC)"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_paquetes_viaje_cursor
           ON paquetes (viaje_id, creado DESC, id DESC)"""
    )

    # Se conserva cada preferencia emitida: una preferencia vencida puede
    # recibir un pago tardío incluso después de que el usuario haya renovado
    # el checkout. El campo en paquetes sigue apuntando a la preferencia actual.
    con.execute(
        """CREATE TABLE IF NOT EXISTS pagos_sena_preferencias (
            preferencia_id TEXT PRIMARY KEY,
            paquete_id TEXT NOT NULL REFERENCES paquetes(id),
            registrada_en TEXT NOT NULL
        )"""
    )
    # Backfill idempotente de la preferencia que cada paquete tenía guardada
    # antes de incorporar el historial.
    con.execute(
        """INSERT OR IGNORE INTO pagos_sena_preferencias
           (preferencia_id, paquete_id, registrada_en)
           SELECT TRIM(preferencia_pago_sena), id,
                  COALESCE(NULLIF(creado_iso, ''), CAST(creado AS TEXT))
           FROM paquetes
           WHERE preferencia_pago_sena IS NOT NULL
             AND TRIM(preferencia_pago_sena) != ''
           ORDER BY id"""
    )

    # El código queda fijado al crear el paquete para no reinterpretar saldos
    # históricos si en el futuro cambia la moneda activa del sistema.
    # Los registros existentes fueron creados cuando el sistema operaba en ARS.
    # Nunca se les asigna la moneda activa nueva: sus unidades menores son centavos.
    moneda_legacy = "ARS"
    con.execute(
        """UPDATE paquetes SET moneda_sena_codigo = ?
           WHERE moneda_sena_codigo IS NULL OR TRIM(moneda_sena_codigo) = ''""",
        (moneda_legacy,),
    )

    # Un mismo pago externo no puede confirmar más de un paquete.
    con.execute(
        """CREATE TABLE IF NOT EXISTS pagos_sena_confirmados (
            id TEXT PRIMARY KEY,
            pago_id TEXT NOT NULL UNIQUE,
            paquete_id TEXT NOT NULL UNIQUE REFERENCES paquetes(id),
            confirmado_en TEXT NOT NULL
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_pagos_sena_confirmados_fecha
           ON pagos_sena_confirmados (confirmado_en)"""
    )
    # Un paquete admite una sola seña principal, pero un proveedor puede emitir
    # más de un pago aprobado para la misma preferencia. Los excedentes no se
    # descartan: quedan pendientes de conciliación/reintegro.
    con.execute(
        """CREATE TABLE IF NOT EXISTS pagos_sena_excedentes (
            id TEXT PRIMARY KEY,
            pago_id TEXT NOT NULL UNIQUE,
            paquete_id TEXT NOT NULL REFERENCES paquetes(id),
            importe_centavos INTEGER NOT NULL,
            moneda_codigo TEXT NOT NULL,
            estado_conciliacion TEXT NOT NULL DEFAULT 'reintegro_pendiente',
            registrado_en TEXT NOT NULL
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_pagos_sena_excedentes_paquete
           ON pagos_sena_excedentes (paquete_id, registrado_en)"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_pagos_sena_excedentes_estado_fecha
           ON pagos_sena_excedentes (estado_conciliacion, registrado_en DESC)"""
    )
    # Registro global de IDs del proveedor. UNIQUE(pago_id) serializa eventos
    # concurrentes aunque pertenezcan a paquetes distintos y a ledgers distintos.
    # El reintegro referencia el pago original: no registra un segundo pago.
    con.execute(
        """CREATE TABLE IF NOT EXISTS pagos_sena_movimientos (
            pago_id TEXT PRIMARY KEY,
            paquete_id TEXT NOT NULL REFERENCES paquetes(id),
            tipo TEXT NOT NULL CHECK (tipo IN ('principal', 'excedente')),
            importe_centavos INTEGER NOT NULL,
            moneda_codigo TEXT NOT NULL,
            registrado_en TEXT NOT NULL,
            conflicto_integridad INTEGER NOT NULL DEFAULT 0
                CHECK (conflicto_integridad IN (0, 1))
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_pagos_sena_movimientos_paquete
           ON pagos_sena_movimientos (paquete_id, tipo, registrado_en)"""
    )
    # Cola unificada de reintegros: incluye señas de envíos cancelados y pagos excedentes.
    con.execute(
        """CREATE TABLE IF NOT EXISTS pagos_sena_reintegros (
            id TEXT PRIMARY KEY,
            pago_id TEXT NOT NULL UNIQUE,
            paquete_id TEXT NOT NULL REFERENCES paquetes(id),
            importe_centavos INTEGER NOT NULL,
            moneda_codigo TEXT NOT NULL,
            motivo TEXT NOT NULL,
            estado TEXT NOT NULL DEFAULT 'pendiente',
            registrado_en TEXT NOT NULL,
            resuelto_en TEXT,
            referencia_reintegro TEXT
        )"""
    )
    # La cola del panel filtra por estado y ordena por fecha e ID para
    # mantener paginación estable sin una ordenación adicional.
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_pagos_sena_reintegros_estado_fecha_id
           ON pagos_sena_reintegros (estado, registrado_en DESC, id DESC)"""
    )
    con.execute("DROP INDEX IF EXISTS idx_pagos_sena_reintegros_estado_fecha")
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_pagos_sena_reintegros_paquete
           ON pagos_sena_reintegros (paquete_id, registrado_en DESC)"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_pagos_sena_reintegros_motivo_fecha
           ON pagos_sena_reintegros (motivo, registrado_en DESC)"""
    )
    columnas_reintegros = {
        fila["name"] for fila in con.execute(
            "PRAGMA table_info(pagos_sena_reintegros)"
        )
    }
    for columna, declaracion in (
        ("clave_idempotencia", "TEXT"),
        ("solicitado_por", "TEXT"),
        ("solicitado_en", "TEXT"),
        ("estado_proveedor", "TEXT"),
        ("lease_token", "TEXT"),
        ("lease_hasta", "INTEGER NOT NULL DEFAULT 0"),
        ("ultimo_error", "TEXT"),
        ("detalle_estado", "TEXT"),
    ):
        if columna not in columnas_reintegros:
            con.execute(
                f"ALTER TABLE pagos_sena_reintegros ADD COLUMN {columna} {declaracion}"
            )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_pagos_sena_reintegros_lease
           ON pagos_sena_reintegros (lease_hasta, estado)"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS historial_reintegros_sena (
            id TEXT PRIMARY KEY,
            reintegro_id TEXT NOT NULL REFERENCES pagos_sena_reintegros(id),
            actor_id TEXT NOT NULL,
            accion TEXT NOT NULL,
            estado_anterior TEXT,
            estado_nuevo TEXT NOT NULL,
            estado_proveedor TEXT,
            referencia_proveedor TEXT,
            detalle TEXT,
            creado TEXT NOT NULL
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_historial_reintegros_sena_fecha
           ON historial_reintegros_sena (reintegro_id, creado, id)"""
    )
    # Migra duplicados previamente detectados para que la nueva cola sea la fuente
    # operativa única de casos que requieren devolución.
    con.execute(
        """INSERT OR IGNORE INTO pagos_sena_reintegros
           (id, pago_id, paquete_id, importe_centavos, moneda_codigo,
            motivo, estado, registrado_en)
           SELECT 'excedente-' || id, pago_id, paquete_id, importe_centavos,
                  moneda_codigo, 'pago_excedente', 'pendiente', registrado_en
           FROM pagos_sena_excedentes"""
    )
    # Backfill de señas normales de paquetes cancelados que ya estaban pagadas.
    con.execute(
        """INSERT OR IGNORE INTO pagos_sena_reintegros
           (id, pago_id, paquete_id, importe_centavos, moneda_codigo,
            motivo, estado, registrado_en)
           SELECT 'cancelado-' || p.id, p.pago_sena_id, p.id,
                  COALESCE(NULLIF(p.sena_seguridad_centavos, 0),
                           CAST(ROUND(p.sena_seguridad * 100) AS INTEGER)),
                  COALESCE(NULLIF(p.moneda_sena_codigo, ''), ?), 'paquete_cancelado', 'pendiente',
                  COALESCE(p.sena_pagada_en, CAST(p.creado AS TEXT))
           FROM paquetes p
           WHERE p.estado = 'cancelado'
             AND p.estado_pago_sena = 'pagada'
             AND p.pago_sena_id IS NOT NULL
             AND COALESCE(NULLIF(p.sena_seguridad_centavos, 0), p.sena_seguridad) > 0""",
        (moneda_legacy,),
    )
    # Audita filas que ya estaban en la cola antes de incorporar el historial.
    con.execute(
        """INSERT OR IGNORE INTO historial_reintegros_sena
           (id, reintegro_id, actor_id, accion, estado_anterior, estado_nuevo,
            estado_proveedor, referencia_proveedor, detalle, creado)
           SELECT 'legacy-' || r.id, r.id, 'sistema', 'reintegro_migrado',
                  NULL, r.estado, r.estado_proveedor, r.referencia_reintegro,
                  'Registro existente al incorporar la auditoría.',
                  r.registrado_en
           FROM pagos_sena_reintegros r
           WHERE NOT EXISTS (
               SELECT 1 FROM historial_reintegros_sena h
               WHERE h.reintegro_id = r.id
           )"""
    )

    # Backfill idempotente para pagos confirmados antes de incorporar la auditoría.
    con.execute(
        """INSERT OR IGNORE INTO pagos_sena_confirmados
           (id, pago_id, paquete_id, confirmado_en)
           SELECT 'legacy-' || id, pago_sena_id, id,
                  COALESCE(sena_pagada_en, CAST(creado AS TEXT))
           FROM paquetes
           WHERE estado_pago_sena = 'pagada' AND pago_sena_id IS NOT NULL"""
    )

    # Backfill del registro global. Se insertan primero pagos principales para
    # conservar esa clasificación si una instalación antigua tuvo una colisión
    # entre tablas; el conflicto se marca abajo y no se vuelve operable.
    con.execute(
        """INSERT OR IGNORE INTO pagos_sena_movimientos
           (pago_id, paquete_id, tipo, importe_centavos, moneda_codigo, registrado_en)
           SELECT c.pago_id, c.paquete_id, 'principal',
                  COALESCE(NULLIF(p.sena_seguridad_centavos, 0),
                           CAST(ROUND(p.sena_seguridad * 100) AS INTEGER)),
                  COALESCE(NULLIF(p.moneda_sena_codigo, ''), ?),
                  c.confirmado_en
           FROM pagos_sena_confirmados c
           JOIN paquetes p ON p.id = c.paquete_id""",
        (moneda_legacy,),
    )
    con.execute(
        """INSERT OR IGNORE INTO pagos_sena_movimientos
           (pago_id, paquete_id, tipo, importe_centavos, moneda_codigo, registrado_en)
           SELECT e.pago_id, e.paquete_id, 'excedente',
                  e.importe_centavos, e.moneda_codigo, e.registrado_en
           FROM pagos_sena_excedentes e"""
    )
    # Cualquier ID presente como principal y excedente es ambiguo: se conserva
    # todo el historial original, pero se bloquea el reintegro automático.
    con.execute(
        """UPDATE pagos_sena_movimientos SET conflicto_integridad = 1
           WHERE importe_centavos <= 0
           OR TRIM(pago_id) = ''
           OR LENGTH(TRIM(moneda_codigo)) != 3
           OR pago_id IN (
               SELECT c.pago_id
               FROM pagos_sena_confirmados c
               JOIN pagos_sena_excedentes e ON e.pago_id = c.pago_id
           )
           OR EXISTS (
               SELECT 1 FROM pagos_sena_reintegros r
               WHERE r.pago_id = pagos_sena_movimientos.pago_id
                 AND (
                     r.paquete_id != pagos_sena_movimientos.paquete_id
                     OR (pagos_sena_movimientos.tipo = 'excedente'
                         AND r.motivo != 'pago_excedente')
                     OR (pagos_sena_movimientos.tipo = 'principal'
                         AND r.motivo = 'pago_excedente')
                 )
           )"""
    )
    con.execute(
        """INSERT OR IGNORE INTO historial_reintegros_sena
           (id, reintegro_id, actor_id, accion, estado_anterior, estado_nuevo,
            estado_proveedor, referencia_proveedor, detalle, creado)
           SELECT 'conflicto-id-pago-' || r.id, r.id, 'sistema',
                  'conflicto_id_pago', r.estado, 'requiere_revision',
                  'conflicto_id_pago', r.referencia_reintegro,
                  'El ID del pago aparece asociado a ledgers o paquetes incompatibles. Se bloqueó la devolución automática.',
                  COALESCE(r.registrado_en, CAST(CURRENT_TIMESTAMP AS TEXT))
           FROM pagos_sena_reintegros r
           JOIN pagos_sena_movimientos m ON m.pago_id = r.pago_id
           WHERE m.conflicto_integridad = 1"""
    )
    con.execute(
        """UPDATE pagos_sena_reintegros
           SET estado = 'requiere_revision',
               estado_proveedor = 'conflicto_id_pago',
               detalle_estado = 'El ID del pago aparece asociado a ledgers o paquetes incompatibles. Se bloqueó la devolución automática.'
           WHERE pago_id IN (
               SELECT pago_id FROM pagos_sena_movimientos
               WHERE conflicto_integridad = 1
           )"""
    )

    # Los envíos anteriores también necesitan un medio verificable para abonar la seña.
    con.execute(
        """UPDATE paquetes SET metodo_pago_sena = 'mercadopago'
           WHERE metodo_pago_sena IS NULL AND estado_pago_sena != 'pagada'"""
    )


    # OAuth por conductor y QR dinámico por asiento. Tokens cifrados con AES-GCM.
    con.execute(
        """CREATE TABLE IF NOT EXISTS mercadopago_oauth_estados (
            state_hash TEXT PRIMARY KEY,
            usuario_id TEXT NOT NULL REFERENCES usuarios(google_id) ON DELETE CASCADE,
            verifier_cifrado TEXT NOT NULL,
            creado_en INTEGER NOT NULL,
            expira_en INTEGER NOT NULL,
            consumido_en INTEGER
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_mp_oauth_state_expira
           ON mercadopago_oauth_estados (expira_en, consumido_en)"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS mercadopago_cuentas (
            usuario_id TEXT PRIMARY KEY REFERENCES usuarios(google_id) ON DELETE CASCADE,
            usuario_mp_id TEXT NOT NULL,
            access_token_cifrado TEXT NOT NULL,
            refresh_token_cifrado TEXT NOT NULL,
            expira_en INTEGER NOT NULL,
            scope TEXT,
            conectado_en TEXT NOT NULL,
            actualizado_en TEXT NOT NULL
        )"""
    )
    # Cada QR es un intento independiente, ligado a un asiento y a un conductor.
    # No se agrega FK a viajes/solicitudes: Pagos se inicializa antes que Viajes.
    con.execute(
        """CREATE TABLE IF NOT EXISTS pagos_qr_viaje (
            id TEXT PRIMARY KEY,
            referencia_externa TEXT NOT NULL UNIQUE,
            clave_idempotencia TEXT NOT NULL UNIQUE,
            viaje_id TEXT NOT NULL,
            solicitud_id TEXT NOT NULL,
            pasajero_id TEXT NOT NULL REFERENCES usuarios(google_id),
            conductor_id TEXT NOT NULL REFERENCES usuarios(google_id),
            asiento_numero INTEGER NOT NULL CHECK (asiento_numero > 0),
            importe_centavos INTEGER NOT NULL CHECK (importe_centavos > 0),
            moneda_codigo TEXT NOT NULL,
            estado TEXT NOT NULL CHECK (estado IN (
                'creando', 'pendiente', 'pagado', 'cancelado', 'vencido',
                'reintegrado', 'requiere_revision', 'pago_duplicado'
            )),
            orden_id TEXT UNIQUE,
            qr_data TEXT,
            estado_proveedor TEXT,
            expira_en INTEGER,
            lease_hasta INTEGER NOT NULL DEFAULT 0,
            creado_en TEXT NOT NULL,
            actualizado_en TEXT NOT NULL,
            pagado_en TEXT,
            confirmacion_id TEXT
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_pagos_qr_viaje_estado_fecha
           ON pagos_qr_viaje (viaje_id, estado, creado_en DESC)"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_pagos_qr_pasajero_fecha
           ON pagos_qr_viaje (pasajero_id, creado_en DESC)"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_pagos_qr_solicitud_asiento_fecha
           ON pagos_qr_viaje (solicitud_id, asiento_numero, creado_en DESC)"""
    )

def crear_tablas_confirmaciones_cobro(con) -> None:
    """Crea la persistencia de confirmaciones de cobro, propiedad de Pagos."""
    # Confirmación manual de cobros: se conserva quién confirmó, cuándo y el importe.
    # Cada asiento de una solicitud tiene un registro independiente e idempotente.
    con.execute(
        """CREATE TABLE IF NOT EXISTS confirmaciones_cobro (
            id TEXT PRIMARY KEY,
            viaje_id TEXT NOT NULL REFERENCES viajes(id) ON DELETE CASCADE,
            solicitud_id TEXT NOT NULL REFERENCES solicitudes_reserva(id) ON DELETE CASCADE,
            pasajero_id TEXT NOT NULL REFERENCES usuarios(google_id),
            conductor_id TEXT NOT NULL REFERENCES usuarios(google_id),
            asiento_numero INTEGER NOT NULL CHECK (asiento_numero > 0),
            importe REAL NOT NULL CHECK (importe >= 0),
            importe_centavos INTEGER NOT NULL DEFAULT 0 CHECK (importe_centavos >= 0),
            moneda_codigo TEXT NOT NULL DEFAULT 'ARS',
            confirmado_en TEXT NOT NULL,
            UNIQUE (solicitud_id, asiento_numero)
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_confirmaciones_cobro_viaje
           ON confirmaciones_cobro (viaje_id, confirmado_en)"""
    )
    columnas_confirmaciones = {
        fila["name"] for fila in con.execute("PRAGMA table_info(confirmaciones_cobro)")
    }
    if "importe_centavos" not in columnas_confirmaciones:
        con.execute(
            "ALTER TABLE confirmaciones_cobro ADD COLUMN importe_centavos INTEGER NOT NULL DEFAULT 0"
        )
    if "moneda_codigo" not in columnas_confirmaciones:
        con.execute(
            "ALTER TABLE confirmaciones_cobro ADD COLUMN moneda_codigo TEXT NOT NULL DEFAULT 'ARS'"
        )
    con.execute(
        """UPDATE confirmaciones_cobro
           SET moneda_codigo = COALESCE(
               (SELECT NULLIF(v.moneda_precio_codigo, '')
                FROM viajes v WHERE v.id = confirmaciones_cobro.viaje_id),
               'ARS'
           )
           WHERE moneda_codigo IS NULL OR TRIM(moneda_codigo) = ''"""
    )
    # Diferencia los cobros manuales históricos de las órdenes QR verificadas.
    columnas_confirmaciones = {
        fila["name"] for fila in con.execute("PRAGMA table_info(confirmaciones_cobro)")
    }
    for columna, declaracion in (
        ("metodo_confirmacion", "TEXT NOT NULL DEFAULT 'manual'"),
        ("referencia_proveedor", "TEXT"),
        ("solicitud_pago_qr_id", "TEXT"),
        ("estado_pago", "TEXT NOT NULL DEFAULT 'pagado'"),
        ("estado_pago_actualizado_en", "TEXT"),

    ):
        if columna not in columnas_confirmaciones:
            con.execute(
                f"ALTER TABLE confirmaciones_cobro ADD COLUMN {columna} {declaracion}"
            )
    con.execute(
        """CREATE UNIQUE INDEX IF NOT EXISTS idx_confirmaciones_cobro_proveedor
           ON confirmaciones_cobro (referencia_proveedor)
           WHERE referencia_proveedor IS NOT NULL"""
    )
    con.execute(
        """CREATE UNIQUE INDEX IF NOT EXISTS idx_confirmaciones_cobro_qr_solicitud
           ON confirmaciones_cobro (solicitud_pago_qr_id)
           WHERE solicitud_pago_qr_id IS NOT NULL"""
    )

