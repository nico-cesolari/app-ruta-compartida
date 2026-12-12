# Archivo: backend/modulos/social/persistencia/esquema.py
"""Esquema de persistencia y migraciones propiedad de Social."""
from __future__ import annotations

def crear_tablas_social(con) -> None:
    """social."""
    # RED SOCIAL: invitaciones, amistades aceptadas y conversaciones directas.
    con.execute(
        """CREATE TABLE IF NOT EXISTS invitaciones_amigos (
            id TEXT PRIMARY KEY,
            codigo TEXT NOT NULL UNIQUE,
            creador_id TEXT NOT NULL REFERENCES usuarios(google_id),
            usado_por TEXT REFERENCES usuarios(google_id),
            creado TEXT NOT NULL,
            expira TEXT NOT NULL,
            usado TEXT,
            rechazado_por TEXT REFERENCES usuarios(google_id),
            rechazado TEXT
        )"""
    )
    columnas_invitaciones = {f["name"] for f in con.execute("PRAGMA table_info(invitaciones_amigos)")}
    if "rechazado_por" not in columnas_invitaciones:
        con.execute("ALTER TABLE invitaciones_amigos ADD COLUMN rechazado_por TEXT REFERENCES usuarios(google_id)")
    if "rechazado" not in columnas_invitaciones:
        con.execute("ALTER TABLE invitaciones_amigos ADD COLUMN rechazado TEXT")
    con.execute(
        """CREATE TABLE IF NOT EXISTS amistades (
            id TEXT PRIMARY KEY,
            usuario_1_id TEXT NOT NULL REFERENCES usuarios(google_id),
            usuario_2_id TEXT NOT NULL REFERENCES usuarios(google_id),
            solicitante_id TEXT NOT NULL REFERENCES usuarios(google_id),
            estado TEXT NOT NULL DEFAULT 'aceptada' CHECK (estado IN ('pendiente', 'aceptada')),
            creado TEXT NOT NULL,
            UNIQUE (usuario_1_id, usuario_2_id),
            CHECK (usuario_1_id <> usuario_2_id)
        )"""
    )
    columnas_amistades = {f["name"] for f in con.execute("PRAGMA table_info(amistades)")}
    if "solicitante_id" not in columnas_amistades:
        con.execute("ALTER TABLE amistades ADD COLUMN solicitante_id TEXT REFERENCES usuarios(google_id)")
        con.execute("UPDATE amistades SET solicitante_id = usuario_1_id WHERE solicitante_id IS NULL")
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_amistades_usuario1
           ON amistades (usuario_1_id, estado)"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_amistades_usuario2
           ON amistades (usuario_2_id, estado)"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS conversaciones_amigos (
            id TEXT PRIMARY KEY,
            usuario_1_id TEXT NOT NULL REFERENCES usuarios(google_id),
            usuario_2_id TEXT NOT NULL REFERENCES usuarios(google_id),
            creada TEXT NOT NULL,
            UNIQUE (usuario_1_id, usuario_2_id),
            CHECK (usuario_1_id < usuario_2_id)
        )"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS usuarios_bloqueados (
            bloqueador_id TEXT NOT NULL REFERENCES usuarios(google_id) ON DELETE CASCADE,
            bloqueado_id TEXT NOT NULL REFERENCES usuarios(google_id) ON DELETE CASCADE,
            creado TEXT NOT NULL,
            PRIMARY KEY (bloqueador_id, bloqueado_id),
            CHECK (bloqueador_id <> bloqueado_id)
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_usuarios_bloqueados_bloqueado
           ON usuarios_bloqueados (bloqueado_id, bloqueador_id)"""
    )
