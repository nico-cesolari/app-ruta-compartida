# Archivo: backend/modulos/viajes/persistencia/busqueda_viajes.py
"""Consultas SQL para búsqueda de viajes y viajes del conductor."""
from __future__ import annotations

import sqlite3
from datetime import datetime, timezone
from typing import Any

from compartido.sql import buscar_patron_like
from compartido.modo_piloto import modo_piloto_activo

SQL_BUSQUEDA_VIAJES = """SELECT v.*, u.nombre AS conductor_nombre, u.foto AS conductor_foto,
    eo.nombre AS origen_evento_nombre, eo.ubicacion AS origen_evento_ubicacion,
    eo.icono AS origen_evento_icono,
    ed.nombre AS destino_evento_nombre, ed.ubicacion AS destino_evento_ubicacion,
    ed.icono AS destino_evento_icono,
    (SELECT COUNT(*) FROM viajes vh
     WHERE vh.conductor_id = v.conductor_id AND vh.estado = 'finalizado') AS conductor_viajes,
    CASE WHEN EXISTS (
        SELECT 1 FROM licencias_conducir lc
        WHERE lc.usuario_id = v.conductor_id AND lc.estado = 'validada'
          AND lc.nombre_completo IS NOT NULL AND trim(lc.nombre_completo) != ''
          AND lc.vencimiento IS NOT NULL AND lc.vencimiento >= ?
    ) THEN 1 ELSE 0 END AS conductor_verificado,
    COALESCE(v.vehiculo_marca_modelo_snapshot, p.marca_modelo) AS vehiculo_marca_modelo,
    COALESCE(v.vehiculo_anio_snapshot, p.anio) AS vehiculo_anio,
    COALESCE(v.vehiculo_color_snapshot, p.color) AS vehiculo_color,
    COALESCE(v.vehiculo_foto_snapshot, p.foto_vehiculo) AS vehiculo_foto,
    v.vehiculo_version_snapshot AS vehiculo_version,
    (SELECT CAST(AVG(c.puntaje) AS REAL) FROM calificaciones c
     WHERE c.destinatario_id = v.conductor_id AND c.rol_destinatario = 'conductor') AS valoracion,
    (SELECT COUNT(*) FROM calificaciones c
     WHERE c.destinatario_id = v.conductor_id AND c.rol_destinatario = 'conductor') AS conductor_calificaciones
    FROM viajes v JOIN usuarios u ON u.google_id = v.conductor_id
    LEFT JOIN perfiles_conductor p ON p.usuario_id = v.conductor_id
    LEFT JOIN eventos eo ON eo.id = v.origen_evento_id
    LEFT JOIN eventos ed ON ed.id = v.destino_evento_id
    WHERE v.estado = 'publicado' AND v.fecha_salida >= ?"""


def _agregar_fechas(sql: str, parametros: list[Any], filtros: dict[str, Any]):
    for campo, operador in (("fecha", "="), ("desde", ">="), ("hasta", "<=")):
        if filtros.get(campo):
            sql += f" AND substr(coalesce(v.fecha_salida_local, v.fecha_salida), 1, 10) {operador} ?"
            parametros.append(filtros[campo])
    return sql, parametros


def _expresion_extremo(columna: str, alias_evento: str) -> str:
    return (
        f"lower(CASE WHEN v.{columna}_tipo = 'evento' "
        f"THEN coalesce({alias_evento}.nombre, v.{columna}) "
        f"ELSE v.{columna} END)"
    )


def _agregar_lugares(sql: str, parametros: list[Any], filtros: dict[str, Any]):
    patrones: dict[str, str] = {}
    for campo, columna, alias_evento in (
        ("origen", "origen", "eo"), ("destino", "destino", "ed")
    ):
        if filtros.get(campo):
            patron = buscar_patron_like(filtros[campo])
            patrones[campo] = patron
            expresion = _expresion_extremo(columna, alias_evento)
            sql += (
                f" AND ({expresion} LIKE ? ESCAPE '\\' "
                f"OR EXISTS (SELECT 1 FROM paradas_viaje parada_{campo} "
                f"WHERE parada_{campo}.viaje_id = v.id "
                f"AND lower(parada_{campo}.nombre) LIKE ? ESCAPE '\\'))"
            )
            parametros.extend([patron, patron])

    # El origen principal ocupa la posición 0 y el destino principal va
    # después de las hasta 20 paradas permitidas. Así se respeta el orden.
    if "origen" in patrones and "destino" in patrones:
        sql += (
            " AND COALESCE("
            "CASE WHEN " + _expresion_extremo("origen", "eo") + " LIKE ? ESCAPE '\\' THEN 0 END, "
            "(SELECT MIN(po.orden) FROM paradas_viaje po "
            " WHERE po.viaje_id = v.id AND lower(po.nombre) LIKE ? ESCAPE '\\')"
            ") < COALESCE("
            "CASE WHEN " + _expresion_extremo("destino", "ed") + " LIKE ? ESCAPE '\\' THEN 21 END, "
            "(SELECT MIN(pd.orden) FROM paradas_viaje pd "
            " WHERE pd.viaje_id = v.id AND lower(pd.nombre) LIKE ? ESCAPE '\\')"
            ")"
        )
        parametros.extend([
            patrones["origen"], patrones["origen"],
            patrones["destino"], patrones["destino"],
        ])
    return sql, parametros

def _agregar_evento(sql: str, parametros: list[Any], evento: str | None):
    if evento:
        termino = buscar_patron_like(evento)
        sql += """ AND ((v.origen_tipo = 'evento' AND lower(coalesce(eo.nombre, v.origen)) LIKE ? ESCAPE '\\')
                      OR (v.destino_tipo = 'evento' AND lower(coalesce(ed.nombre, v.destino)) LIKE ? ESCAPE '\\'))"""
        parametros.extend([termino, termino])
    return sql, parametros


def _agregar_filtros_operativos(
    sql: str, parametros: list[Any], filtros: dict[str, Any],
) -> tuple[str, list[Any]]:
    """Aplica filtros selectivos en SQL antes de paginar los viajes."""
    asientos_minimos = filtros.get("asientos_minimos")
    if asientos_minimos is not None:
        sql += " AND v.asientos_disponibles >= ?"
        parametros.append(asientos_minimos)

    tipo_vehiculo = filtros.get("tipo_vehiculo")
    if tipo_vehiculo:
        sql += " AND v.tipo_vehiculo = ?"
        parametros.append(tipo_vehiculo)

    if filtros.get("acepta_mascotas"):
        sql += " AND v.acepta_mascotas = 1"
    if filtros.get("acepta_paquetes"):
        sql += " AND v.acepta_paquetes = 1"

    franja_horaria = filtros.get("franja_horaria")
    if franja_horaria:
        # fecha_salida se persiste normalizada a ISO-8601 UTC. Argentina usa
        # UTC-3: mañana 08-15 local = 11-18 UTC; tarde 15-22 local = 18-01 UTC;
        # noche 22-08 local = 01-11 UTC. La última franja cruza la medianoche.
        # substr + CAST son compatibles con SQLite y PostgreSQL.
        hora_utc = "CAST(substr(v.fecha_salida, 12, 2) AS INTEGER)"
        if franja_horaria == "manana":
            sql += f" AND {hora_utc} >= 11 AND {hora_utc} < 18"
        elif franja_horaria == "tarde":
            sql += f" AND ({hora_utc} >= 18 OR {hora_utc} < 1)"
        else:
            sql += f" AND {hora_utc} >= 1 AND {hora_utc} < 11"

    return sql, parametros


def _agregar_visibilidad_eventos(
    sql: str,
    parametros: list[Any],
    usuario_id: str | None = None,
) -> tuple[str, list[Any]]:
    """Oculta viajes vinculados a eventos no aprobados de otros usuarios.

    Los eventos aprobados son públicos. Los pendientes solo son visibles para
    su creador; los rechazados y los eventos inexistentes nunca habilitan el
    viaje. Se comprueban ambos extremos porque cualquiera puede estar asociado
    a un evento moderado.
    """
    for columna, alias in (
        ("origen_evento_id", "evento_origen_visible"),
        ("destino_evento_id", "evento_destino_visible"),
    ):
        sql += f""" AND (
            v.{columna} IS NULL
            OR EXISTS (
                SELECT 1
                FROM eventos {alias}
                WHERE {alias}.id = v.{columna}
                  AND (
                      COALESCE({alias}.estado_moderacion, 'aprobado') = 'aprobado'
                      OR (
                          {alias}.estado_moderacion = 'pendiente'
                          AND {alias}.creador_id = ?
                      )
                  )
            )
        )"""
        parametros.append(usuario_id)
    return sql, parametros


def _agregar_cursor(
    sql: str, parametros: list[Any], cursor: tuple[str, str] | None
) -> tuple[str, list[Any]]:
    if cursor is None:
        return sql, parametros
    fecha_salida, viaje_id = cursor
    # Comparación de tupla: aprovecha el índice compuesto (fecha_salida, id)
    # y mantiene un orden total estable entre páginas.
    sql += " AND (v.fecha_salida, v.id) > (?, ?)"
    return sql, [*parametros, fecha_salida, viaje_id]


def _aplicar_filtros(
    sql: str,
    parametros: list[Any],
    filtros: dict[str, Any],
    incluir_completos: bool,
    cursor: tuple[str, str] | None,
    limite: int,
    usuario_id: str | None = None,
) -> tuple[str, list[Any]]:
    if not incluir_completos:
        sql += " AND v.asientos_disponibles > 0"
    if modo_piloto_activo():
        # En el piloto no se publica ni se muestra ningún recorrido, tampoco de muestra.
        sql += " AND 1 = 0"
    if cursor is not None:
        # Para las páginas siguientes, usa el mayor entre "ahora" y el cursor
        # como límite inferior. Así el índice empieza cerca de la página actual
        # sin volver a incluir viajes que ya salieron.
        fecha_actual = datetime.fromisoformat(str(parametros[1]).replace("Z", "+00:00"))
        fecha_cursor = datetime.fromisoformat(cursor[0].replace("Z", "+00:00"))
        if fecha_actual.tzinfo is None:
            fecha_actual = fecha_actual.replace(tzinfo=timezone.utc)
        if fecha_cursor.tzinfo is None:
            fecha_cursor = fecha_cursor.replace(tzinfo=timezone.utc)
        if fecha_cursor > fecha_actual:
            parametros[1] = cursor[0]
    sql, parametros = _agregar_fechas(sql, parametros, filtros)
    sql, parametros = _agregar_lugares(sql, parametros, filtros)
    sql, parametros = _agregar_evento(sql, parametros, filtros.get("evento"))
    sql, parametros = _agregar_filtros_operativos(sql, parametros, filtros)
    sql, parametros = _agregar_visibilidad_eventos(sql, parametros, usuario_id)
    sql, parametros = _agregar_cursor(sql, parametros, cursor)
    return sql + " ORDER BY v.fecha_salida ASC, v.id ASC LIMIT ?", [*parametros, limite + 1]


def buscar_viajes(
    con: sqlite3.Connection,
    filtros: dict[str, Any],
    incluir_completos: bool,
    hoy: str,
    ahora: str,
    cursor: tuple[str, str] | None = None,
    limite: int = 200,
    usuario_id: str | None = None,
) -> list[Any]:
    sql, parametros = _aplicar_filtros(
        SQL_BUSQUEDA_VIAJES, [hoy, ahora], filtros,
        incluir_completos, cursor, limite, usuario_id,
    )
    return con.execute(sql, parametros).fetchall()


def obtener_ids_viajes_conductor(con: sqlite3.Connection, conductor_id: str) -> list[Any]:
    return con.execute(
        """SELECT id FROM viajes WHERE conductor_id = ?
           ORDER BY fecha_salida DESC LIMIT 200""",
        (conductor_id,),
    ).fetchall()

def obtener_ids_viajes_conductor_pagina(
    con,
    conductor_id: str,
    cursor: tuple[int, str, str] | None = None,
    limite: int = 30,
) -> dict[str, Any]:
    """Página keyset del conductor: activos primero y cerrados después.

    El índice (conductor_id, fecha_salida, id) permite avanzar por fecha
    sin OFFSET. La página puede terminar el grupo activo y continuar con
    cerrados en la misma respuesta.
    """
    cantidad = max(1, min(int(limite), 100))
    grupo_cursor, fecha_cursor, id_cursor = cursor or (None, None, None)

    if grupo_cursor == 1:
        cerrados = _consultar_viajes_cerrados(
            con, conductor_id, fecha_cursor, id_cursor, cantidad + 1,
        )
        pagina = cerrados[:cantidad]
        hay_mas = len(cerrados) > cantidad
        return {
            "filas": pagina,
            "siguiente_posicion": (
                1, pagina[-1]["fecha_salida"], pagina[-1]["id"]
            ) if hay_mas and pagina else None,
        }

    activos = _consultar_viajes_activos(
        con, conductor_id,
        fecha_cursor if grupo_cursor == 0 else None,
        id_cursor if grupo_cursor == 0 else None,
        cantidad + 1,
    )
    if len(activos) > cantidad:
        pagina = activos[:cantidad]
        return {
            "filas": pagina,
            "siguiente_posicion": (
                0, pagina[-1]["fecha_salida"], pagina[-1]["id"],
            ),
        }

    pagina = activos
    restante = cantidad - len(pagina)
    cerrados = _consultar_viajes_cerrados(
        con, conductor_id, None, None, restante + 1,
    )
    pagina.extend(cerrados[:restante])
    if len(cerrados) > restante:
        if restante:
            ultimo = pagina[-1]
            posicion = (1, ultimo["fecha_salida"], ultimo["id"])
        elif pagina:
            ultimo = pagina[-1]
            posicion = (0, ultimo["fecha_salida"], ultimo["id"])
        else:
            posicion = None
    else:
        posicion = None
    return {"filas": pagina, "siguiente_posicion": posicion}


def _consultar_viajes_activos(
    con, conductor_id: str, fecha_cursor: str | None,
    id_cursor: str | None, limite: int,
) -> list[dict[str, Any]]:
    consulta = """SELECT id, fecha_salida, 0 AS grupo FROM viajes
                  WHERE conductor_id = ?
                    AND estado IN ('publicado', 'completo')"""
    parametros: list[Any] = [conductor_id]
    if fecha_cursor is not None and id_cursor is not None:
        consulta += " AND (fecha_salida, id) > (?, ?)"
        parametros.extend((fecha_cursor, id_cursor))
    consulta += " ORDER BY fecha_salida ASC, id ASC LIMIT ?"
    parametros.append(limite)
    filas = con.execute(consulta, parametros).fetchall()
    return [dict(fila) for fila in filas]


def _consultar_viajes_cerrados(
    con, conductor_id: str, fecha_cursor: str | None,
    id_cursor: str | None, limite: int,
) -> list[dict[str, Any]]:
    consulta = """SELECT id, fecha_salida, 1 AS grupo FROM viajes
                  WHERE conductor_id = ?
                    AND estado NOT IN ('publicado', 'completo')"""
    parametros: list[Any] = [conductor_id]
    if fecha_cursor is not None and id_cursor is not None:
        consulta += " AND (fecha_salida, id) < (?, ?)"
        parametros.extend((fecha_cursor, id_cursor))
    consulta += " ORDER BY fecha_salida DESC, id DESC LIMIT ?"
    parametros.append(limite)
    filas = con.execute(consulta, parametros).fetchall()
    return [dict(fila) for fila in filas]

