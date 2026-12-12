# Archivo: backend/modulos/viajes/persistencia/viajes.py
"""Consultas de lectura del agregado Viaje."""
from __future__ import annotations
import sqlite3

from compartido.modo_piloto import modo_piloto_activo

SQL_DETALLE_VIAJE = """
SELECT v.*, u.nombre AS conductor_nombre, u.foto AS conductor_foto,
       eo.nombre AS origen_evento_nombre, eo.icono AS origen_evento_icono,
       ed.nombre AS destino_evento_nombre, ed.icono AS destino_evento_icono,
       COALESCE(v.vehiculo_marca_modelo_snapshot, p.marca_modelo) AS vehiculo_marca_modelo,
       COALESCE(v.vehiculo_anio_snapshot, p.anio) AS vehiculo_anio,
       COALESCE(v.vehiculo_patente_snapshot, p.patente) AS vehiculo_patente,
       COALESCE(v.vehiculo_color_snapshot, p.color) AS vehiculo_color,
       COALESCE(v.vehiculo_foto_snapshot, p.foto_vehiculo) AS vehiculo_foto,
       v.vehiculo_version_snapshot AS vehiculo_version,
       (SELECT COUNT(*) FROM viajes vh
        WHERE vh.conductor_id = v.conductor_id AND vh.estado = 'finalizado') AS conductor_viajes,
       CASE WHEN EXISTS (
         SELECT 1 FROM licencias_conducir lc
         WHERE lc.usuario_id = v.conductor_id AND lc.estado = 'validada'
           AND lc.nombre_completo IS NOT NULL AND trim(lc.nombre_completo) != ''
           AND lc.vencimiento IS NOT NULL AND lc.vencimiento >= ?
       ) THEN 1 ELSE 0 END AS conductor_verificado,
       (SELECT CAST(AVG(c.puntaje) AS REAL) FROM calificaciones c
        WHERE c.destinatario_id = v.conductor_id AND c.rol_destinatario = 'conductor') AS valoracion,
       (SELECT COUNT(*) FROM calificaciones c
        WHERE c.destinatario_id = v.conductor_id AND c.rol_destinatario = 'conductor') AS conductor_calificaciones
FROM viajes v
JOIN usuarios u ON u.google_id = v.conductor_id
LEFT JOIN perfiles_conductor p ON p.usuario_id = v.conductor_id
LEFT JOIN eventos eo ON eo.id = v.origen_evento_id
LEFT JOIN eventos ed ON ed.id = v.destino_evento_id
WHERE v.id = ?
"""

def obtener_detalle_viaje(con: sqlite3.Connection, viaje_id: str, fecha: str):
    consulta = SQL_DETALLE_VIAJE
    if modo_piloto_activo():
        consulta += " AND COALESCE(v.es_demo, 0) = 1"
    return con.execute(consulta, (fecha, viaje_id)).fetchone()


def obtener_detalles_viajes(
    con: sqlite3.Connection, viaje_ids: list[str], fecha: str,
):
    """Obtiene el detalle SQL de hasta 100 viajes en una sola consulta."""
    ids = list(dict.fromkeys(
        str(viaje_id).strip()
        for viaje_id in viaje_ids
        if isinstance(viaje_id, str) and str(viaje_id).strip()
    ))
    if not ids:
        return []
    if len(ids) > 100:
        raise ValueError("Se pueden consultar hasta 100 viajes por lote.")
    consulta = SQL_DETALLE_VIAJE.rsplit("WHERE v.id = ?", 1)[0]
    marcadores = ", ".join("?" for _ in ids)
    consulta += f"WHERE v.id IN ({marcadores})"
    if modo_piloto_activo():
        consulta += " AND COALESCE(v.es_demo, 0) = 1"
    return con.execute(consulta, (fecha, *ids)).fetchall()



def obtener_datos_para_envio(con: sqlite3.Connection, viaje_id: str):
    consulta = """SELECT id, conductor_id, fecha_salida, acepta_paquetes, estado
                  FROM viajes WHERE id = ?"""
    if modo_piloto_activo():
        consulta += " AND COALESCE(es_demo, 0) = 1"
    return con.execute(consulta, (viaje_id,)).fetchone()


def obtener_permisos_detalle_viajes(
    con: sqlite3.Connection, usuario_id: str, viaje_ids: list[str],
) -> dict[str, bool]:
    """Devuelve visibilidad y permiso de patente en una única consulta SQL."""
    ids = list(dict.fromkeys(
        str(viaje_id).strip()
        for viaje_id in viaje_ids
        if isinstance(viaje_id, str) and str(viaje_id).strip()
    ))
    if not ids:
        return {}
    if len(ids) > 100:
        raise ValueError("Se pueden consultar hasta 100 viajes por lote.")

    marcadores = ", ".join("?" for _ in ids)
    filas = con.execute(
        f"""SELECT v.id,
                   CASE WHEN
                       v.conductor_id = ?
                       OR EXISTS (
                           SELECT 1
                           FROM solicitudes_reserva sp
                           WHERE sp.viaje_id = v.id
                             AND sp.pasajero_id = ?
                             AND sp.estado = 'aceptada'
                       )
                       THEN 1 ELSE 0
                   END AS puede_ver_patente
            FROM viajes v
            WHERE v.id IN ({marcadores})
              AND (
                  v.estado IN ('publicado', 'completo')
                  OR v.conductor_id = ?
                  OR EXISTS (
                      SELECT 1
                      FROM solicitudes_reserva s
                      WHERE s.viaje_id = v.id
                        AND s.pasajero_id = ?
                  )
              )
              AND (
                  v.origen_evento_id IS NULL
                  OR EXISTS (
                      SELECT 1 FROM eventos evento_visible
                      WHERE evento_visible.id = v.origen_evento_id
                        AND (
                            COALESCE(evento_visible.estado_moderacion, 'aprobado') = 'aprobado'
                            OR (evento_visible.estado_moderacion = 'pendiente'
                                AND evento_visible.creador_id = ?)
                        )
                  )
              )
              AND (
                  v.destino_evento_id IS NULL
                  OR EXISTS (
                      SELECT 1 FROM eventos evento_visible
                      WHERE evento_visible.id = v.destino_evento_id
                        AND (
                            COALESCE(evento_visible.estado_moderacion, 'aprobado') = 'aprobado'
                            OR (evento_visible.estado_moderacion = 'pendiente'
                                AND evento_visible.creador_id = ?)
                        )
                  )
              )
            ORDER BY v.id""",
        (usuario_id, usuario_id, *ids, usuario_id, usuario_id, usuario_id, usuario_id),
    ).fetchall()
    return {
        str(fila["id"]): bool(fila["puede_ver_patente"])
        for fila in filas
    }


def listar_viajes_visibles_para_usuario(
    con: sqlite3.Connection, usuario_id: str, viaje_ids: list[str],
) -> list[str]:
    """Fachada compatible que retorna solo los IDs visibles para la cuenta."""
    return list(obtener_permisos_detalle_viajes(
        con, usuario_id, viaje_ids,
    ))


