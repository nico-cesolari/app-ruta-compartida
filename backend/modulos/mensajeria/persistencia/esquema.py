# Archivo: backend/modulos/mensajeria/persistencia/esquema.py
"""Esquema de persistencia y migraciones propiedad de Mensajería."""
from __future__ import annotations

import json


def crear_tablas_mensajeria(con) -> None:
    """Crea conversaciones, mensajes y sus tablas de ubicación compartida."""
    con.execute(
        """CREATE TABLE IF NOT EXISTS conversaciones (
            id TEXT PRIMARY KEY,
            viaje_id TEXT NOT NULL REFERENCES viajes(id),
            pasajero_id TEXT NOT NULL REFERENCES usuarios(google_id),
            conductor_id TEXT NOT NULL REFERENCES usuarios(google_id),
            creada TEXT NOT NULL,
            UNIQUE (viaje_id, pasajero_id))"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS mensajes (
            id TEXT PRIMARY KEY,
            conversacion_id TEXT NOT NULL REFERENCES conversaciones(id),
            autor_id TEXT NOT NULL REFERENCES usuarios(google_id),
            contenido TEXT NOT NULL CHECK (length(trim(contenido)) > 0),
            creado TEXT NOT NULL,
            leido INTEGER NOT NULL DEFAULT 0 CHECK (leido IN (0, 1)),
            entregado INTEGER NOT NULL DEFAULT 0 CHECK (entregado IN (0, 1)),
            leido_en TEXT,
            client_id TEXT
        )"""
    )
    _migrar_columnas_mensajes(con)
    # Social es propietario de conversaciones_amigos; Mensajería es propietaria
    # de los mensajes y de sus índices/columnas de entrega.
    con.execute(
        """CREATE TABLE IF NOT EXISTS mensajes_amigos (
            id TEXT PRIMARY KEY,
            conversacion_id TEXT NOT NULL REFERENCES conversaciones_amigos(id),
            autor_id TEXT NOT NULL REFERENCES usuarios(google_id),
            contenido TEXT NOT NULL CHECK (length(trim(contenido)) > 0),
            creado TEXT NOT NULL,
            leido INTEGER NOT NULL DEFAULT 0 CHECK (leido IN (0, 1)),
            entregado INTEGER NOT NULL DEFAULT 0 CHECK (entregado IN (0, 1)),
            leido_en TEXT,
            client_id TEXT
        )"""
    )
    _migrar_columnas_mensajes_amigos(con)
    con.execute(
        """CREATE UNIQUE INDEX IF NOT EXISTS idx_mensajes_amigos_client_id
           ON mensajes_amigos (conversacion_id, autor_id, client_id)
           WHERE client_id IS NOT NULL"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_mensajes_amigos_conversacion
           ON mensajes_amigos (conversacion_id, creado)"""
    )
    con.execute(
        """CREATE UNIQUE INDEX IF NOT EXISTS idx_mensajes_client_id
           ON mensajes (conversacion_id, autor_id, client_id)
           WHERE client_id IS NOT NULL"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_mensajes_conversacion_fecha
           ON mensajes (conversacion_id, creado)"""
    )
    crear_tablas_ubicaciones_chat(con)
    crear_tablas_reportes_mensajes(con)
    crear_tablas_preferencias_chat(con)
    crear_tabla_reacciones_mensajes(con)


def _migrar_columnas_mensajes(con) -> None:
    """Agrega las columnas de entrega e idempotencia sin recrear mensajes."""
    columnas = {
        fila["name"] for fila in con.execute("PRAGMA table_info(mensajes)").fetchall()
    }
    if "entregado" not in columnas:
        con.execute("ALTER TABLE mensajes ADD COLUMN entregado INTEGER NOT NULL DEFAULT 0")
    if "leido_en" not in columnas:
        con.execute("ALTER TABLE mensajes ADD COLUMN leido_en TEXT")
    if "client_id" not in columnas:
        con.execute("ALTER TABLE mensajes ADD COLUMN client_id TEXT")
    if "editado_en" not in columnas:
        con.execute("ALTER TABLE mensajes ADD COLUMN editado_en TEXT")


def _migrar_columnas_mensajes_amigos(con) -> None:
    """Migra columnas de entrega e idempotencia de Mensajería entre amistades."""
    columnas = {
        fila["name"]
        for fila in con.execute("PRAGMA table_info(mensajes_amigos)").fetchall()
    }
    if "entregado" not in columnas:
        con.execute("ALTER TABLE mensajes_amigos ADD COLUMN entregado INTEGER NOT NULL DEFAULT 0")
    if "leido_en" not in columnas:
        con.execute("ALTER TABLE mensajes_amigos ADD COLUMN leido_en TEXT")
    if "client_id" not in columnas:
        con.execute("ALTER TABLE mensajes_amigos ADD COLUMN client_id TEXT")
    if "editado_en" not in columnas:
        con.execute("ALTER TABLE mensajes_amigos ADD COLUMN editado_en TEXT")


SQL_CREAR_SESIONES_UBICACION_CHAT = """CREATE TABLE IF NOT EXISTS sesiones_ubicacion_chat (
    id TEXT PRIMARY KEY, chat_tipo TEXT NOT NULL CHECK(chat_tipo IN ('viaje','amigo')),
    conversacion_id TEXT NOT NULL, sender_id TEXT NOT NULL, destinatario_id TEXT NOT NULL,
    started_at TEXT NOT NULL, expires_at TEXT NOT NULL, last_lat REAL, last_lng REAL,
    last_updated_at TEXT,
    status TEXT NOT NULL CHECK(status IN ('active','ended','expired')),
    created_at TEXT NOT NULL, ended_at TEXT
)"""
SQL_CREAR_INDICE_UBICACION_CHAT = """CREATE INDEX IF NOT EXISTS idx_ubicacion_chat_activa
    ON sesiones_ubicacion_chat(chat_tipo, conversacion_id, status, expires_at)"""
SQL_CREAR_MENSAJES_UBICACION_CHAT = """CREATE TABLE IF NOT EXISTS ubicaciones_chat_mensajes (
    id TEXT PRIMARY KEY, chat_tipo TEXT NOT NULL, conversacion_id TEXT NOT NULL,
    autor_id TEXT NOT NULL, tipo TEXT NOT NULL CHECK(tipo IN ('location','live_location')),
    sesion_id TEXT, contenido TEXT NOT NULL, creado TEXT NOT NULL
)"""


def crear_tablas_ubicaciones_chat(con) -> None:
    """Crea y migra las tablas de ubicaciones fijas y sesiones en vivo."""
    con.execute(SQL_CREAR_SESIONES_UBICACION_CHAT)
    con.execute(SQL_CREAR_INDICE_UBICACION_CHAT)
    con.execute(SQL_CREAR_MENSAJES_UBICACION_CHAT)
    _migrar_ended_at_sesiones(con)
    _migrar_sesion_id_mensajes(con)


def _migrar_ended_at_sesiones(con) -> None:
    """Agrega la fecha de cierre a las sesiones existentes de forma idempotente."""
    columnas = {
        fila["name"]
        for fila in con.execute("PRAGMA table_info(sesiones_ubicacion_chat)").fetchall()
    }
    if "ended_at" not in columnas:
        con.execute("ALTER TABLE sesiones_ubicacion_chat ADD COLUMN ended_at TEXT")


def _migrar_sesion_id_mensajes(con) -> None:
    """Vincula cada mensaje live a su sesión e indexa las consultas de estado."""
    columnas = {
        fila["name"]
        for fila in con.execute("PRAGMA table_info(ubicaciones_chat_mensajes)").fetchall()
    }
    if "sesion_id" not in columnas:
        con.execute("ALTER TABLE ubicaciones_chat_mensajes ADD COLUMN sesion_id TEXT")

    marcador = "__RUTA_CHAT_LIVE_V1__:"
    filas = con.execute(
        """SELECT id, contenido FROM ubicaciones_chat_mensajes
           WHERE tipo = 'live_location' AND sesion_id IS NULL"""
    ).fetchall()
    for fila in filas:
        contenido = str(fila["contenido"] or "")
        if not contenido.startswith(marcador):
            continue
        try:
            payload = json.loads(contenido[len(marcador):])
        except (TypeError, ValueError):
            continue
        sesion_id = payload.get("sessionId") or payload.get("id")
        if isinstance(sesion_id, str) and sesion_id.strip():
            con.execute(
                "UPDATE ubicaciones_chat_mensajes SET sesion_id = ? WHERE id = ?",
                (sesion_id.strip(), fila["id"]),
            )

    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_ubicaciones_chat_mensaje_sesion
           ON ubicaciones_chat_mensajes (sesion_id)"""
    )



def crear_tablas_reportes_mensajes(con) -> None:
    """Crea los reportes cuyo ciclo de vida pertenece a Mensajería."""
    con.execute(
        """CREATE TABLE IF NOT EXISTS reportes_mensajes (
            id TEXT PRIMARY KEY,
            reportador_id TEXT NOT NULL REFERENCES usuarios(google_id),
            chat_tipo TEXT NOT NULL CHECK (chat_tipo IN ('viaje', 'amigo')),
            conversacion_id TEXT NOT NULL,
            mensaje_id TEXT NOT NULL,
            motivo TEXT NOT NULL CHECK (length(trim(motivo)) > 0),
            creado TEXT NOT NULL,
            UNIQUE (reportador_id, chat_tipo, mensaje_id)
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_reportes_mensajes_creado
           ON reportes_mensajes (creado)"""
    )



def crear_tablas_preferencias_chat(con) -> None:
    """Guarda los mensajes y conversaciones ocultos solo para cada usuario."""
    con.execute(
        """CREATE TABLE IF NOT EXISTS conversaciones_ocultas (
            usuario_id TEXT NOT NULL REFERENCES usuarios(google_id) ON DELETE CASCADE,
            chat_tipo TEXT NOT NULL CHECK (chat_tipo IN ('viaje', 'amigo')),
            conversacion_id TEXT NOT NULL,
            oculto_en TEXT NOT NULL,
            PRIMARY KEY (usuario_id, chat_tipo, conversacion_id)
        )"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS mensajes_ocultos (
            usuario_id TEXT NOT NULL REFERENCES usuarios(google_id) ON DELETE CASCADE,
            chat_tipo TEXT NOT NULL CHECK (chat_tipo IN ('viaje', 'amigo')),
            conversacion_id TEXT NOT NULL,
            mensaje_id TEXT NOT NULL,
            oculto_en TEXT NOT NULL,
            PRIMARY KEY (usuario_id, chat_tipo, mensaje_id)
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_conversaciones_ocultas_bandeja
           ON conversaciones_ocultas (usuario_id, chat_tipo, conversacion_id)"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_mensajes_ocultos_historial
           ON mensajes_ocultos (usuario_id, chat_tipo, conversacion_id, mensaje_id)"""
    )


def crear_tabla_reacciones_mensajes(con) -> None:
    """Persiste una reacción activa por usuario y mensaje en ambos canales."""
    con.execute(
        """CREATE TABLE IF NOT EXISTS reacciones_mensajes (
            chat_tipo TEXT NOT NULL CHECK (chat_tipo IN ('viaje', 'amigo')),
            conversacion_id TEXT NOT NULL,
            mensaje_id TEXT NOT NULL,
            usuario_id TEXT NOT NULL REFERENCES usuarios(google_id) ON DELETE CASCADE,
            emoji TEXT NOT NULL CHECK (emoji IN ('👍', '❤️', '😂', '😮', '😢', '🙏')),
            creada_en TEXT NOT NULL,
            actualizada_en TEXT NOT NULL,
            PRIMARY KEY (chat_tipo, mensaje_id, usuario_id)
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_reacciones_mensajes_chat
           ON reacciones_mensajes (chat_tipo, conversacion_id, mensaje_id)"""
    )
