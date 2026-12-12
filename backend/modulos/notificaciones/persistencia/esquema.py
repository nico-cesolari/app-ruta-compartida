# Archivo: backend/modulos/notificaciones/persistencia/esquema.py
"""Esquema de persistencia y migraciones propiedad de Notificaciones."""
from __future__ import annotations


def crear_tablas_notificaciones(con) -> None:
    """Crea la bandeja, el historial y la cola transaccional de entrega."""
    # Preferencias para correos opcionales. Solo se guarda un HMAC del email
    # y un hash del token de baja; nunca se persisten ambos valores en claro.
    con.execute(
        """CREATE TABLE IF NOT EXISTS preferencias_email (
            email_hash TEXT PRIMARY KEY,
            token_hash TEXT NOT NULL UNIQUE,
            habilitada INTEGER NOT NULL DEFAULT 1 CHECK (habilitada IN (0, 1)),
            actualizado_en TEXT NOT NULL
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_preferencias_email_token
           ON preferencias_email (token_hash)"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS notificaciones (
            id TEXT PRIMARY KEY,
            usuario_id TEXT NOT NULL REFERENCES usuarios(google_id),
            tipo TEXT NOT NULL,
            titulo TEXT NOT NULL,
            cuerpo TEXT NOT NULL,
            referencia_tipo TEXT NOT NULL,
            referencia_id TEXT NOT NULL,
            creado TEXT NOT NULL,
            leida INTEGER NOT NULL DEFAULT 0 CHECK (leida IN (0, 1)))"""
    )
    # El índice acompaña el filtro de leídas y el orden total de la bandeja.
    # Se reemplaza el índice anterior para no mantener dos estructuras redundantes.
    con.execute("DROP INDEX IF EXISTS idx_notificaciones_usuario_fecha")
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_notificaciones_usuario_orden
           ON notificaciones (usuario_id, leida, creado DESC, id DESC)"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS actividades_usuario (
            id TEXT PRIMARY KEY,
            usuario_id TEXT NOT NULL REFERENCES usuarios(google_id) ON DELETE CASCADE,
            tipo TEXT NOT NULL,
            titulo TEXT NOT NULL,
            detalle TEXT NOT NULL DEFAULT '',
            referencia_id TEXT,
            creado TEXT NOT NULL
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_actividades_usuario_fecha
           ON actividades_usuario (usuario_id, creado DESC)"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS notificaciones_outbox (
            id TEXT PRIMARY KEY,
            usuario_id TEXT NOT NULL,
            titulo TEXT NOT NULL,
            cuerpo TEXT NOT NULL,
            datos TEXT NOT NULL DEFAULT '{}',
            estado TEXT NOT NULL DEFAULT 'pendiente',
            intentos INTEGER NOT NULL DEFAULT 0,
            disponible_en TEXT NOT NULL,
            reclamo_id TEXT,
            creada_en TEXT NOT NULL,
            procesada_en TEXT,
            ultimo_error TEXT
        )"""
    )
    columnas_outbox = {
        fila["name"] for fila in con.execute("PRAGMA table_info(notificaciones_outbox)")
    }
    if "reclamo_id" not in columnas_outbox:
        con.execute("ALTER TABLE notificaciones_outbox ADD COLUMN reclamo_id TEXT")
    # El índice anterior dejó de utilizarse al pasar la reclamación al
    # índice parcial ordenado por disponibilidad.
    con.execute("DROP INDEX IF EXISTS idx_notificaciones_outbox_pendientes")
    # El worker busca el siguiente evento vencido y lo ordena por disponibilidad.
    # El índice parcial excluye entregas cerradas y evita ordenar todo el historial.
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_notificaciones_outbox_reclamables
           ON notificaciones_outbox (disponible_en, creada_en, id)
           WHERE estado IN ('pendiente', 'procesando')"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_notificaciones_outbox_procesadas
           ON notificaciones_outbox (procesada_en, id)
           WHERE estado = 'enviada' AND procesada_en IS NOT NULL"""
    )
    # Registra incluso los eventos sin tokens para congelar una sola vez
    # el conjunto de dispositivos destinatarios.
    con.execute(
        """CREATE TABLE IF NOT EXISTS notificaciones_outbox_destinos (
            evento_id TEXT PRIMARY KEY REFERENCES notificaciones_outbox(id) ON DELETE CASCADE,
            preparado_en TEXT NOT NULL
        )"""
    )
    # Una fila por dispositivo evita reenviar a los que Expo ya aceptó cuando
    # solo una parte de los tickets de un lote necesita reintento.
    con.execute(
        """CREATE TABLE IF NOT EXISTS notificaciones_outbox_dispositivos (
            evento_id TEXT NOT NULL REFERENCES notificaciones_outbox(id) ON DELETE CASCADE,
            token_hash TEXT NOT NULL,
            estado TEXT NOT NULL DEFAULT 'pendiente'
                CHECK (estado IN ('pendiente', 'enviada', 'descartada')),
            actualizado_en TEXT NOT NULL,
            procesado_en TEXT,
            ultimo_error TEXT,
            PRIMARY KEY (evento_id, token_hash)
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_outbox_dispositivos_pendientes
           ON notificaciones_outbox_dispositivos (evento_id, estado)"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS notificaciones_migraciones (
            version TEXT PRIMARY KEY
        )"""
    )
    version_backfill_chat = "20261203_001_unica_notificacion_chat"
    migracion_aplicada = con.execute(
        "SELECT 1 FROM notificaciones_migraciones WHERE version = ?",
        (version_backfill_chat,),
    ).fetchone()
    if migracion_aplicada is None:
        # Consolida la bandeja y descarta el push pendiente de cada duplicado
        # antes de establecer la restricción única por usuario y mensaje.
        duplicadas_outbox = """
            SELECT id FROM (
                SELECT id,
                       ROW_NUMBER() OVER (
                           PARTITION BY usuario_id, referencia_tipo, referencia_id
                           ORDER BY creado DESC, id DESC
                       ) AS posicion
                FROM notificaciones
                WHERE referencia_tipo IN ('mensaje', 'amigo_mensaje')
            ) AS duplicadas
            WHERE posicion > 1
        """
        con.execute(
            f"DELETE FROM notificaciones_outbox WHERE id IN ({duplicadas_outbox})"
        )
        con.execute(
            f"DELETE FROM notificaciones WHERE id IN ({duplicadas_outbox})"
        )
        con.execute(
            """CREATE UNIQUE INDEX IF NOT EXISTS idx_notificaciones_chat_referencia_unica
               ON notificaciones (usuario_id, referencia_tipo, referencia_id)
               WHERE referencia_tipo IN ('mensaje', 'amigo_mensaje')"""
        )
        con.execute(
            "INSERT INTO notificaciones_migraciones (version) VALUES (?)",
            (version_backfill_chat,),
        )
    else:
        con.execute(
            """CREATE UNIQUE INDEX IF NOT EXISTS idx_notificaciones_chat_referencia_unica
               ON notificaciones (usuario_id, referencia_tipo, referencia_id)
               WHERE referencia_tipo IN ('mensaje', 'amigo_mensaje')"""
        )
    # El índice único ya cubre este prefijo de búsqueda y orden; no duplicamos almacenamiento.
    con.execute("DROP INDEX IF EXISTS idx_notificaciones_usuario_referencia")


def crear_tablas_push(con) -> None:
    """Crea el registro de tokens push de dispositivos."""
    con.execute(
        """CREATE TABLE IF NOT EXISTS tokens_push (
            token TEXT PRIMARY KEY,
            usuario_id TEXT NOT NULL REFERENCES usuarios(google_id) ON DELETE CASCADE,
            plataforma TEXT,
            creado TEXT NOT NULL,
            actualizado TEXT NOT NULL
        )"""
    )
    con.execute("CREATE INDEX IF NOT EXISTS idx_tokens_push_usuario ON tokens_push (usuario_id)")
