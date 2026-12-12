# Archivo: backend/modulos/social/persistencia/perfiles_publicos.py
"""Consultas de lectura para la vista pública de perfiles."""
from __future__ import annotations

import sqlite3
from typing import Any


def obtener_persona(con: sqlite3.Connection, usuario_id: str) -> Any:
    return con.execute(
        """SELECT google_id, nombre, foto, ciudad, bio, creado
           FROM usuarios WHERE google_id = ?""",
        (usuario_id,),
    ).fetchone()


def tiene_bloqueo(con: sqlite3.Connection, actual: str, objetivo: str) -> bool:
    return con.execute(
        """SELECT 1 FROM usuarios_bloqueados
           WHERE (bloqueador_id = ? AND bloqueado_id = ?)
              OR (bloqueador_id = ? AND bloqueado_id = ?) LIMIT 1""",
        (actual, objetivo, objetivo, actual),
    ).fetchone() is not None


def tiene_viajes_publicados(
    con: sqlite3.Connection, usuario_id: str, ahora: str
) -> bool:
    return con.execute(
        """SELECT 1 FROM viajes WHERE conductor_id = ?
           AND estado = 'publicado' AND fecha_salida > ? LIMIT 1""",
        (usuario_id, ahora),
    ).fetchone() is not None


SQL_ACTIVIDAD_COMPARTIDA = """SELECT 1 WHERE
    EXISTS (SELECT 1 FROM conversaciones
      WHERE (pasajero_id = ? AND conductor_id = ?)
         OR (pasajero_id = ? AND conductor_id = ?))
    OR EXISTS (SELECT 1 FROM conversaciones_amigos
      WHERE (usuario_1_id = ? AND usuario_2_id = ?)
         OR (usuario_1_id = ? AND usuario_2_id = ?))
    OR EXISTS (SELECT 1 FROM solicitudes_reserva s
      JOIN viajes v ON v.id = s.viaje_id
      WHERE (s.pasajero_id = ? AND v.conductor_id = ?)
         OR (s.pasajero_id = ? AND v.conductor_id = ?))
    OR EXISTS (SELECT 1 FROM solicitudes_reserva propia
      JOIN solicitudes_reserva otra ON otra.viaje_id = propia.viaje_id
      WHERE propia.pasajero_id = ? AND otra.pasajero_id = ?
        AND propia.pasajero_id != otra.pasajero_id)"""


def comparte_actividad(
    con: sqlite3.Connection, actual: str, objetivo: str
) -> bool:
    menor, mayor = sorted((actual, objetivo))
    parametros = (
        actual, objetivo, objetivo, actual, menor, mayor, menor, mayor,
        actual, objetivo, objetivo, actual, actual, objetivo,
    )
    return con.execute(SQL_ACTIVIDAD_COMPARTIDA, parametros).fetchone() is not None

def obtener_roles(con: sqlite3.Connection, usuario_id: str) -> set[str]:
    return {
        fila["rol"] for fila in con.execute(
            "SELECT rol FROM roles_usuario WHERE usuario_id = ?", (usuario_id,)
        ).fetchall()
    }


def obtener_inicio_conductor(con: sqlite3.Connection, usuario_id: str) -> str | None:
    """Devuelve la habilitación o la primera actividad verificable histórica."""
    fila = con.execute(
        """SELECT COALESCE(
               rol.habilitado_en,
               (
                   SELECT MIN(actividad.fecha)
                   FROM (
                       SELECT MIN(v.creado) AS fecha
                       FROM viajes AS v
                       WHERE v.conductor_id = rol.usuario_id
                       UNION ALL
                       SELECT MIN(vehiculo.creado) AS fecha
                       FROM vehiculos_conductor AS vehiculo
                       WHERE vehiculo.usuario_id = rol.usuario_id
                   ) AS actividad
                   WHERE actividad.fecha IS NOT NULL
               )
           ) AS conductor_desde
           FROM roles_usuario AS rol
           WHERE rol.usuario_id = ? AND rol.rol = 'conductor'""",
        (usuario_id,),
    ).fetchone()
    return fila["conductor_desde"] if fila else None


def inicio_conductor_es_referencial(
    con: sqlite3.Connection, usuario_id: str,
) -> bool:
    """Indica si la fecha pública proviene de actividad histórica y no de habilitación."""
    fila = con.execute(
        "SELECT habilitado_en FROM roles_usuario WHERE usuario_id = ? AND rol = 'conductor'",
        (usuario_id,),
    ).fetchone()
    return fila is not None and fila["habilitado_en"] is None


def conductor_verificado(
    con: sqlite3.Connection, usuario_id: str, hoy: str
) -> bool:
    return con.execute(
        """SELECT 1 FROM licencias_conducir
           WHERE usuario_id = ? AND estado = 'validada'
             AND vencimiento IS NOT NULL AND vencimiento >= ? LIMIT 1""",
        (usuario_id, hoy),
    ).fetchone() is not None


def contar_viajes_finalizados(con: sqlite3.Connection, usuario_id: str) -> int:
    fila = con.execute(
        """SELECT COUNT(*) AS total FROM viajes
           WHERE conductor_id = ? AND estado = 'finalizado'""",
        (usuario_id,),
    ).fetchone()
    return int(fila["total"] or 0)


def obtener_valoracion(con: sqlite3.Connection, usuario_id: str) -> Any:
    return con.execute(
        """SELECT AVG(puntaje) AS promedio, COUNT(*) AS total
           FROM calificaciones
           WHERE destinatario_id = ? AND rol_destinatario = 'conductor'""",
        (usuario_id,),
    ).fetchone()


def listar_resenas(con: sqlite3.Connection, usuario_id: str) -> list[Any]:
    return con.execute(
        """SELECT c.comentario, c.puntaje, c.creado,
                  COALESCE(u.nombre, 'Usuario') AS autor_nombre
           FROM calificaciones c JOIN usuarios u ON u.google_id = c.autor_id
           WHERE c.destinatario_id = ? AND c.rol_destinatario = 'conductor'
           ORDER BY c.creado DESC LIMIT 5""",
        (usuario_id,),
    ).fetchall()


def obtener_vehiculo(con: sqlite3.Connection, usuario_id: str) -> Any:
    """Publica el vehículo principal activo, sin exponer patente ni datos internos."""
    vehiculo = con.execute(
        """SELECT marca_modelo, marca, modelo, version, anio, color, foto_vehiculo
           FROM vehiculos_conductor
           WHERE usuario_id = ? AND estado = 'activo'
           ORDER BY es_principal DESC, actualizado DESC, creado ASC
           LIMIT 1""",
        (usuario_id,),
    ).fetchone()
    return vehiculo
