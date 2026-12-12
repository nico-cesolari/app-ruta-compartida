# Archivo: backend/modulos/soporte/persistencia/esquema.py
"""Esquema y migraciones de las tablas administrativas de Soporte."""
from __future__ import annotations

from compartido.persistencia import conexion


_SQL_TABLA_TICKETS = """CREATE TABLE IF NOT EXISTS tickets_soporte (
    id TEXT PRIMARY KEY, nombre TEXT NOT NULL, email TEXT NOT NULL,
    tipo TEXT NOT NULL, asunto TEXT NOT NULL, descripcion TEXT NOT NULL,
    estado TEXT NOT NULL DEFAULT 'nuevo', prioridad TEXT NOT NULL DEFAULT 'normal',
    origen TEXT NOT NULL DEFAULT 'mobile', notas_internas TEXT NOT NULL DEFAULT '',
    creado TEXT NOT NULL, actualizado TEXT NOT NULL
)"""
_SQL_TABLA_ACTIVIDAD = """CREATE TABLE IF NOT EXISTS actividad_sistema (
    id TEXT PRIMARY KEY, usuario_id TEXT, metodo TEXT NOT NULL, ruta TEXT NOT NULL,
    accion TEXT NOT NULL, estado_http INTEGER NOT NULL, creado TEXT NOT NULL,
    actor_tipo TEXT NOT NULL DEFAULT 'usuario', actor_identificador TEXT
)"""
_SQL_TABLA_REVISIONES = """CREATE TABLE IF NOT EXISTS revisiones_reportes (
    reporte_id TEXT PRIMARY KEY, estado TEXT NOT NULL DEFAULT 'pendiente',
    nota_interna TEXT NOT NULL DEFAULT '', revisado_por TEXT, actualizado TEXT NOT NULL
)"""


def _crear_tabla_tickets(con) -> None:
    con.execute(_SQL_TABLA_TICKETS)
    _crear_indices_tickets(con)
    _agregar_usuario_a_tickets(con)
    _agregar_campos_trazabilidad(con)
    _crear_tabla_historial_tickets(con)
    con.execute(
        """CREATE TABLE IF NOT EXISTS sesiones_admin (
            jti TEXT PRIMARY KEY,
            usuario TEXT NOT NULL,
            creado INTEGER NOT NULL,
            expira INTEGER NOT NULL,
            revocado INTEGER
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_sesiones_admin_usuario_expira
           ON sesiones_admin (usuario, expira, revocado)"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS usos_totp_admin (
            usuario TEXT PRIMARY KEY,
            ultimo_contador INTEGER NOT NULL,
            actualizado INTEGER NOT NULL
        )"""
    )


def _agregar_campos_trazabilidad(con) -> None:
    """Migra los campos de respuesta pública sin perder tickets existentes."""
    columnas = {fila["name"] for fila in con.execute("PRAGMA table_info(tickets_soporte)")}
    for columna in ("respuesta_usuario", "motivo_estado"):
        if columna not in columnas:
            con.execute(
                f"ALTER TABLE tickets_soporte ADD COLUMN {columna} TEXT NOT NULL DEFAULT ''"
            )


def _crear_tabla_historial_tickets(con) -> None:
    """Crea el historial y completa los tickets que ya existían."""
    _crear_tabla_historial(con)
    _migrar_historial_tickets(con)


def _crear_tabla_historial(con) -> None:
    con.execute(
        """CREATE TABLE IF NOT EXISTS historial_tickets_soporte (
            id TEXT PRIMARY KEY, ticket_id TEXT NOT NULL,
            estado_anterior TEXT, estado_nuevo TEXT NOT NULL,
            respuesta_usuario TEXT NOT NULL DEFAULT '', motivo_estado TEXT NOT NULL DEFAULT '',
            actor_id TEXT NOT NULL, actor_tipo TEXT NOT NULL,
            creado TEXT NOT NULL
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_historial_tickets_ticket_fecha
           ON historial_tickets_soporte (ticket_id, creado DESC)"""
    )


def _migrar_historial_tickets(con) -> None:
    """Registra el estado actual de los tickets antiguos una sola vez."""
    con.execute(
        """INSERT INTO historial_tickets_soporte
           (id, ticket_id, estado_anterior, estado_nuevo, respuesta_usuario,
            motivo_estado, actor_id, actor_tipo, creado)
           SELECT 'legacy-' || t.id, t.id, NULL, t.estado,
                  COALESCE(t.respuesta_usuario, ''), COALESCE(t.motivo_estado, ''),
                  COALESCE(t.usuario_id, 'sistema'), 'sistema', t.creado
           FROM tickets_soporte t
           WHERE NOT EXISTS (
               SELECT 1 FROM historial_tickets_soporte h WHERE h.ticket_id = t.id
           )"""
    )


def _crear_indices_tickets(con) -> None:
    con.execute("CREATE INDEX IF NOT EXISTS idx_tickets_soporte_creado ON tickets_soporte (creado)")
    con.execute("CREATE INDEX IF NOT EXISTS idx_tickets_soporte_estado ON tickets_soporte (estado, creado)")


def _agregar_usuario_a_tickets(con) -> None:
    columnas = {fila["name"] for fila in con.execute("PRAGMA table_info(tickets_soporte)")}
    if "usuario_id" not in columnas:
        con.execute("ALTER TABLE tickets_soporte ADD COLUMN usuario_id TEXT")


def _crear_tabla_actividad(con) -> None:
    con.execute(_SQL_TABLA_ACTIVIDAD)
    columnas = {
        fila["name"] for fila in con.execute("PRAGMA table_info(actividad_sistema)")
    }
    if "actor_tipo" not in columnas:
        con.execute(
            "ALTER TABLE actividad_sistema ADD COLUMN actor_tipo TEXT NOT NULL DEFAULT 'usuario'"
        )
    if "actor_identificador" not in columnas:
        con.execute(
            "ALTER TABLE actividad_sistema ADD COLUMN actor_identificador TEXT"
        )
    con.execute("CREATE INDEX IF NOT EXISTS idx_actividad_sistema_creado ON actividad_sistema (creado DESC)")
    con.execute("CREATE INDEX IF NOT EXISTS idx_actividad_sistema_usuario ON actividad_sistema (usuario_id, creado DESC)")
    con.execute("CREATE INDEX IF NOT EXISTS idx_actividad_sistema_actor ON actividad_sistema (actor_tipo, actor_identificador, creado DESC)")


def _crear_tabla_revisiones(con) -> None:
    con.execute(_SQL_TABLA_REVISIONES)
    con.execute("CREATE INDEX IF NOT EXISTS idx_revisiones_reportes_estado ON revisiones_reportes (estado, actualizado DESC)")


def crear_esquema_admin(con) -> None:
    """Crea y migra todas las tablas propiedad de Soporte en la conexión activa."""
    _crear_tabla_tickets(con)
    _crear_tabla_actividad(con)
    _crear_tabla_revisiones(con)


def inicializar_tablas_admin() -> None:
    """Inicializa el esquema administrativo dentro de una transacción."""
    with conexion() as con:
        crear_esquema_admin(con)
