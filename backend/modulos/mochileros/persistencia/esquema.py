# Archivo: backend/modulos/mochileros/persistencia/esquema.py
"""Esquema de persistencia propiedad del dominio Mochileros."""
from __future__ import annotations


def crear_tablas_mochileros(con) -> None:
    """Crea las preferencias de viaje, sesiones de presencia y destinos visitados."""
    con.execute(
        """CREATE TABLE IF NOT EXISTS mochileros_perfiles (
            usuario_id TEXT PRIMARY KEY REFERENCES usuarios(google_id) ON DELETE CASCADE,
            estilo TEXT NOT NULL DEFAULT 'equilibrado'
                CHECK (estilo IN ('aventura', 'tranquilo', 'cultural', 'naturaleza', 'equilibrado')),
            descripcion TEXT NOT NULL DEFAULT '',
            visibilidad TEXT NOT NULL DEFAULT 'amigos'
                CHECK (visibilidad IN ('privado', 'amigos', 'publico')),
            actualizado TEXT NOT NULL,
            activo INTEGER NOT NULL DEFAULT 0 CHECK (activo IN (0, 1)),
            mostrar_insignia INTEGER NOT NULL DEFAULT 0 CHECK (mostrar_insignia IN (0, 1)),
            mostrar_destinos_visitados INTEGER NOT NULL DEFAULT 0 CHECK (mostrar_destinos_visitados IN (0, 1))
        )"""
    )
    columnas_perfiles = {
        fila["name"] for fila in con.execute("PRAGMA table_info(mochileros_perfiles)")
    }
    for columna in ("activo", "mostrar_insignia", "mostrar_destinos_visitados"):
        if columna not in columnas_perfiles:
            con.execute(
                f"ALTER TABLE mochileros_perfiles ADD COLUMN {columna} INTEGER NOT NULL DEFAULT 0 CHECK ({columna} IN (0, 1))"
            )
    con.execute(
        """CREATE TABLE IF NOT EXISTS mochileros_sesiones_visita (
            id TEXT PRIMARY KEY,
            usuario_id TEXT NOT NULL REFERENCES usuarios(google_id) ON DELETE CASCADE,
            destino_id TEXT NOT NULL,
            iniciada_en TEXT NOT NULL,
            ultimo_pulso_en TEXT NOT NULL,
            estado TEXT NOT NULL DEFAULT 'activa'
                CHECK (estado IN ('activa', 'confirmada', 'expirada', 'cancelada'))
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_mochileros_sesiones_usuario_estado
           ON mochileros_sesiones_visita (usuario_id, estado, ultimo_pulso_en)"""
    )
    con.execute(
        """CREATE UNIQUE INDEX IF NOT EXISTS idx_mochileros_sesion_activa_unica
           ON mochileros_sesiones_visita (usuario_id, destino_id)
           WHERE estado = 'activa'"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS mochileros_destinos_visitados (
            usuario_id TEXT NOT NULL REFERENCES usuarios(google_id) ON DELETE CASCADE,
            destino_id TEXT NOT NULL,
            confirmado_en TEXT NOT NULL,
            precision_maxima_m REAL NOT NULL,
            PRIMARY KEY (usuario_id, destino_id)
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_mochileros_destinos_usuario
           ON mochileros_destinos_visitados (usuario_id, confirmado_en)"""
    )
