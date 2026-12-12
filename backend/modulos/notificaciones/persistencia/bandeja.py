# Archivo: backend/modulos/notificaciones/persistencia/bandeja.py
"""Persistencia de notificaciones; el llamador es dueño de la transacción."""
from __future__ import annotations

import sqlite3


def insertar(
    con: sqlite3.Connection,
    *,
    notificacion_id: str,
    usuario_id: str,
    tipo: str,
    titulo: str,
    cuerpo: str,
    referencia_tipo: str,
    referencia_id: str,
    creado: str,
) -> None:
    """Inserta una notificación usando la transacción ya abierta por el caso de uso.

    Este repositorio no abre ni confirma transacciones: las operaciones de viaje,
    chat o paquetes mantienen juntas su modificación y su notificación.
    """
    con.execute(
        """INSERT INTO notificaciones
           (id, usuario_id, tipo, titulo, cuerpo, referencia_tipo, referencia_id, creado)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT DO NOTHING""",
        (
            notificacion_id,
            usuario_id,
            tipo,
            titulo,
            cuerpo,
            referencia_tipo,
            referencia_id,
            creado,
        ),
    )


def iterar_actividades(con, usuario_id: str, tamano_pagina: int = 50):
    """Devuelve actividades en orden cronológico con paginación por cursor."""
    from compartido.iteradores import IteradorPaginado

    def obtener_pagina(cursor, limite: int):
        consulta = """
            SELECT id, tipo, titulo, detalle, referencia_id, creado
            FROM actividades_usuario WHERE usuario_id = ?
        """
        parametros: tuple = (usuario_id,)
        if cursor is not None:
            consulta += " AND (creado < ? OR (creado = ? AND id < ?))"
            parametros += (cursor[0], cursor[0], cursor[1])
        consulta += " ORDER BY creado DESC, id DESC LIMIT ?"
        return con.execute(consulta, parametros + (limite,)).fetchall()

    return IteradorPaginado(
        obtener_pagina,
        lambda fila: (fila["creado"], fila["id"]),
        tamano_pagina,
    )


def contar_no_leidas(con, usuario_id: str) -> int:
    """Cuenta los grupos visibles pendientes de lectura."""
    return _contar_no_leidas(con, usuario_id)


def guardar_token(
    con, token: str, usuario_id: str, plataforma: str, actualizado: str,
) -> None:
    """Registra o transfiere un token push a su propietario autenticado."""
    con.execute(
        """INSERT INTO tokens_push (token, usuario_id, plataforma, creado, actualizado)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(token) DO UPDATE SET usuario_id = excluded.usuario_id,
             plataforma = excluded.plataforma, actualizado = excluded.actualizado""",
        (token, usuario_id, plataforma, actualizado, actualizado),
    )


def eliminar_token(con, token: str, usuario_id: str) -> None:
    """Elimina un token solo cuando pertenece a la cuenta indicada."""
    con.execute(
        "DELETE FROM tokens_push WHERE token = ? AND usuario_id = ?",
        (token, usuario_id),
    )


def listar_notificaciones(
    con, usuario_id: str, solo_no_leidas: bool,
    cursor: tuple[str, str] | None = None, limite: int = 200,
):
    """Devuelve una página estable y el conteo global de notificaciones sin leer."""
    no_leidas = _contar_no_leidas(con, usuario_id)
    filas = _consultar_notificaciones(
        con, usuario_id, solo_no_leidas, cursor=cursor, limite=limite + 1,
    )
    return no_leidas, [dict(fila) for fila in filas]


def _consulta_base_agrupada() -> str:
    """Resuelve la conversación y el último mensaje para agrupar avisos de chat."""
    return """WITH base AS (
        SELECT n.*,
            CASE
                WHEN mv.conversacion_id IS NOT NULL THEN 'viaje:' || mv.conversacion_id
                WHEN ma.conversacion_id IS NOT NULL THEN 'amigo:' || ma.conversacion_id
                ELSE 'notificacion:' || n.id
            END AS grupo_id,
            COALESCE(mv.conversacion_id, ma.conversacion_id) AS chat_conversacion_id,
            CASE
                WHEN mv.conversacion_id IS NOT NULL THEN 'viaje'
                WHEN ma.conversacion_id IS NOT NULL THEN 'amigo'
                ELSE NULL
            END AS chat_tipo,
            COALESCE(uv.nombre, ua.nombre) AS chat_actor_nombre,
            COALESCE(mv.contenido, ma.contenido) AS chat_vista_previa
        FROM notificaciones n
        LEFT JOIN mensajes mv
            ON n.referencia_tipo = 'mensaje' AND mv.id = n.referencia_id
        LEFT JOIN mensajes_amigos ma
            ON n.referencia_tipo = 'amigo_mensaje' AND ma.id = n.referencia_id
        LEFT JOIN usuarios uv ON uv.google_id = mv.autor_id
        LEFT JOIN usuarios ua ON ua.google_id = ma.autor_id
        WHERE n.usuario_id = ?
    )"""


def _contar_no_leidas(con, usuario_id: str) -> int:
    """Cuenta avisos visibles: un grupo por conversación de chat y uno por aviso restante."""
    consulta = _consulta_base_agrupada() + """
        SELECT COUNT(*) AS cantidad
        FROM (
            SELECT grupo_id
            FROM base
            WHERE leida = 0
            GROUP BY grupo_id
        ) AS grupos_no_leidos
    """
    fila = con.execute(consulta, (usuario_id,)).fetchone()
    return int(fila["cantidad"])


def _consultar_notificaciones(
    con, usuario_id: str, solo_no_leidas: bool,
    cursor: tuple[str, str] | None = None, limite: int = 200,
):
    """Devuelve una fila por conversación de chat o por notificación no agrupable."""
    sql = _consulta_notificaciones(solo_no_leidas)
    parametros: tuple = (usuario_id, usuario_id)
    if cursor is not None:
        sql += " AND (creado < ? OR (creado = ? AND id < ?))"
        parametros += (cursor[0], cursor[0], cursor[1])
    sql += " ORDER BY creado DESC, id DESC LIMIT ?"
    return con.execute(sql, parametros + (limite,)).fetchall()


def _consulta_notificaciones(solo_no_leidas: bool) -> str:
    # El actor y la vista previa se resuelven desde el último mensaje de cada
    # conversación. Los mensajes históricos siguen en la tabla de notificaciones,
    # pero la bandeja representa un único grupo estable por chat.
    filtro = " AND cantidad_no_leidas > 0" if solo_no_leidas else ""
    return _consulta_base_agrupada() + """
        , conteos AS (
            SELECT grupo_id,
                   COUNT(*) AS cantidad_agrupada,
                   SUM(CASE WHEN leida = 0 THEN 1 ELSE 0 END) AS cantidad_no_leidas
            FROM base
            GROUP BY usuario_id, grupo_id
        ),
        clasificados AS (
            SELECT b.*,
                   c.cantidad_agrupada,
                   c.cantidad_no_leidas,
                   ROW_NUMBER() OVER (
                       PARTITION BY b.grupo_id
                       ORDER BY b.creado DESC, b.id DESC
                   ) AS posicion
            FROM base b
            JOIN conteos c
              ON c.grupo_id = b.grupo_id AND c.usuario_id = b.usuario_id
            WHERE b.usuario_id = ?
        )
        SELECT
            id,
            usuario_id,
            tipo,
            CASE WHEN chat_conversacion_id IS NOT NULL
                 THEN COALESCE(chat_actor_nombre, titulo)
                 ELSE titulo END AS titulo,
            cuerpo,
            referencia_tipo,
            referencia_id,
            creado,
            CASE WHEN cantidad_no_leidas > 0 THEN 0 ELSE 1 END AS leida,
            CASE WHEN chat_conversacion_id IS NOT NULL
                 THEN chat_actor_nombre ELSE
                 CASE
                    WHEN referencia_tipo != 'solicitud' THEN NULL
                    WHEN tipo IN ('reserva_aceptada', 'reserva_rechazada', 'punto_encuentro')
                        THEN (
                            SELECT uc.nombre
                            FROM solicitudes_reserva s
                            JOIN viajes v ON v.id = s.viaje_id
                            JOIN usuarios uc ON uc.google_id = v.conductor_id
                            WHERE s.id = clasificados.referencia_id
                        )
                    ELSE (
                            SELECT up.nombre
                            FROM solicitudes_reserva s
                            JOIN usuarios up ON up.google_id = s.pasajero_id
                            WHERE s.id = clasificados.referencia_id
                        )
                 END
            END AS actor_nombre,
            CASE WHEN referencia_tipo = 'solicitud' THEN (
                SELECT s.cantidad_asientos
                FROM solicitudes_reserva s
                WHERE s.id = clasificados.referencia_id
            ) END AS cantidad_asientos,
            cantidad_agrupada,
            cantidad_no_leidas,
            chat_conversacion_id,
            chat_tipo,
            chat_vista_previa AS vista_previa
        FROM clasificados
        WHERE posicion = 1""" + filtro


def marcar_todas_leidas(con, usuario_id: str) -> int:
    """Marca como leídas todas las notificaciones de una cuenta."""
    cursor = con.execute(
        "UPDATE notificaciones SET leida = 1 WHERE usuario_id = ? AND leida = 0",
        (usuario_id,),
    )
    return max(0, cursor.rowcount)


def _resolver_conversacion_notificacion(con, notificacion_id: str, usuario_id: str):
    """Resuelve el chat de una notificación sin confiar en IDs enviados por el cliente."""
    fila = con.execute(
        """SELECT referencia_tipo, referencia_id
           FROM notificaciones WHERE id = ? AND usuario_id = ?""",
        (notificacion_id, usuario_id),
    ).fetchone()
    if not fila:
        return None
    tablas = {
        "mensaje": ("viaje", "mensajes"),
        "amigo_mensaje": ("amigo", "mensajes_amigos"),
    }
    destino = tablas.get(fila["referencia_tipo"])
    if destino is None:
        return None
    tipo_chat, tabla = destino
    mensaje = con.execute(
        f"SELECT conversacion_id FROM {tabla} WHERE id = ?",
        (fila["referencia_id"],),
    ).fetchone()
    if not mensaje:
        return None
    return tipo_chat, str(mensaje["conversacion_id"])


def marcar_leida(con, notificacion_id: str, usuario_id: str) -> bool:
    """Marca como leído el grupo completo de chat o una notificación individual."""
    grupo = _resolver_conversacion_notificacion(con, notificacion_id, usuario_id)
    if grupo:
        tipo_chat, conversacion_id = grupo
        referencia_tipo, tabla = (
            ("mensaje", "mensajes") if tipo_chat == "viaje"
            else ("amigo_mensaje", "mensajes_amigos")
        )
        cursor = con.execute(
            f"""UPDATE notificaciones SET leida = 1
                WHERE usuario_id = ? AND referencia_tipo = ?
                  AND referencia_id IN (
                    SELECT id FROM {tabla} WHERE conversacion_id = ?
                  ) AND leida = 0""",
            (usuario_id, referencia_tipo, conversacion_id),
        )
        return cursor.rowcount > 0
    cursor = con.execute(
        "UPDATE notificaciones SET leida = 1 WHERE id = ? AND usuario_id = ? AND leida = 0",
        (notificacion_id, usuario_id),
    )
    return cursor.rowcount > 0


def eliminar_todas(con, usuario_id: str) -> int:
    """Elimina la bandeja de notificaciones de una cuenta."""
    cursor = con.execute(
        "DELETE FROM notificaciones WHERE usuario_id = ?",
        (usuario_id,),
    )
    return max(0, cursor.rowcount)


def eliminar_una(con, notificacion_id: str, usuario_id: str) -> bool:
    """Elimina el grupo completo de chat o una notificación individual propia."""
    grupo = _resolver_conversacion_notificacion(con, notificacion_id, usuario_id)
    if grupo:
        tipo_chat, conversacion_id = grupo
        referencia_tipo, tabla = (
            ("mensaje", "mensajes") if tipo_chat == "viaje"
            else ("amigo_mensaje", "mensajes_amigos")
        )
        cursor = con.execute(
            f"""DELETE FROM notificaciones
                WHERE usuario_id = ? AND referencia_tipo = ?
                  AND referencia_id IN (
                    SELECT id FROM {tabla} WHERE conversacion_id = ?
                  )""",
            (usuario_id, referencia_tipo, conversacion_id),
        )
        return cursor.rowcount > 0
    cursor = con.execute(
        "DELETE FROM notificaciones WHERE id = ? AND usuario_id = ?",
        (notificacion_id, usuario_id),
    )
    return cursor.rowcount > 0


def limpiar_historial(con, usuario_id: str) -> int:
    """Elimina únicamente las notificaciones propias de la cuenta."""
    cursor = con.execute(
        "DELETE FROM notificaciones WHERE usuario_id = ?",
        (usuario_id,),
    )
    return max(0, cursor.rowcount)


def eliminar_actividades(con, usuario_id: str) -> int:
    """Elimina el historial de actividad asociado a una cuenta."""
    cursor = con.execute(
        "DELETE FROM actividades_usuario WHERE usuario_id = ?",
        (usuario_id,),
    )
    return max(0, cursor.rowcount)


def registrar_actividad_usuario(con: sqlite3.Connection, actividad: dict) -> None:
    """Registra actividad visible; Notificaciones administra su ciclo de vida."""
    con.execute(
        """INSERT INTO actividades_usuario
           (id, usuario_id, tipo, titulo, detalle, referencia_id, creado)
           VALUES (?, ?, ?, ?, ?, ?, ?)""",
        (
            actividad["id"], actividad["usuario_id"], actividad["tipo"],
            actividad["titulo"], actividad["detalle"],
            actividad["referencia_id"], actividad["creado"],
        ),
    )


def marcar_referencias_leidas(
    con: sqlite3.Connection, usuario_id: str, referencias: list[tuple[str, str]],
) -> int:
    """Marca referencias de chat sin exponer escrituras sobre la bandeja."""
    pares = list(dict.fromkeys(referencias))
    actualizadas = 0
    for inicio in range(0, len(pares), 200):
        actualizadas += _marcar_lote_referencias(con, usuario_id, pares[inicio:inicio + 200])
    return actualizadas


def _marcar_lote_referencias(con, usuario_id: str, referencias: list[tuple[str, str]]) -> int:
    if not referencias:
        return 0
    condiciones = " OR ".join("(referencia_tipo = ? AND referencia_id = ?)" for _ in referencias)
    parametros = [usuario_id]
    for tipo, identificador in referencias:
        parametros.extend((tipo, identificador))
    cursor = con.execute(
        "UPDATE notificaciones SET leida = 1 WHERE usuario_id = ? AND (" + condiciones + ")",
        parametros,
    )
    return max(0, cursor.rowcount)
