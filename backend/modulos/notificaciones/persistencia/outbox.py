# Archivo: backend/modulos/notificaciones/persistencia/outbox.py
"""Persistencia y coordinación de entregas push pendientes."""
from __future__ import annotations

import json
import random
import uuid
from datetime import datetime, timedelta, timezone

from compartido.persistencia import bloquear_recurso, usa_postgres

MAX_INTENTOS = 8
_MINUTOS_RECLAMO = 5
_MAX_AGOTADOS_POR_RECLAMO = 100


def _espera_reintento(intentos: int) -> timedelta:
    """Calcula backoff exponencial con jitter para evitar reintentos sincronizados."""
    espera_maxima = min(2 ** max(0, intentos - 1), 60)
    espera_minima = espera_maxima / 2
    return timedelta(minutes=random.uniform(espera_minima, espera_maxima))


def encolar(con, *, evento_id: str, usuario_id: str, titulo: str,
            cuerpo: str, datos: dict[str, str], creada_en: str) -> None:
    """Guarda el mensaje en la misma transacción que la notificación de bandeja."""
    con.execute(
        """INSERT INTO notificaciones_outbox
           (id, usuario_id, titulo, cuerpo, datos, estado, intentos,
            disponible_en, creada_en)
           VALUES (?, ?, ?, ?, ?, 'pendiente', 0, ?, ?)
           ON CONFLICT(id) DO NOTHING""",
        (evento_id, usuario_id, titulo, cuerpo, json.dumps(datos), creada_en, creada_en),
    )


def reclamar_siguiente(con, ahora: datetime | None = None):
    """Reclama atómicamente un mensaje vencido o pendiente para un solo worker."""
    instante = ahora or datetime.now(timezone.utc)
    marca = instante.isoformat()
    # SQLite necesita serializar la transacción de lectura/escritura. En PostgreSQL,
    # el bloqueo se aplica únicamente a la fila elegida mediante SKIP LOCKED para
    # permitir que varios workers reclamen eventos diferentes en paralelo.
    if not usa_postgres:
        bloquear_recurso(con, "notificaciones-outbox")
    if usa_postgres:
        # Recupera un lote acotado y saltea filas que otro worker ya está
        # finalizando. Evita que un backlog grande de leases agotados monopolice
        # el reclamo de notificaciones nuevas.
        con.execute(
            """WITH agotados AS (
                   SELECT id FROM notificaciones_outbox
                   WHERE estado = 'procesando' AND intentos >= ?
                     AND disponible_en <= ?
                   ORDER BY disponible_en, creada_en, id
                   LIMIT ? FOR UPDATE SKIP LOCKED
               )
               UPDATE notificaciones_outbox
               SET estado = 'fallida', reclamo_id = NULL,
                   ultimo_error = COALESCE(
                       ultimo_error,
                       'Se agotaron los intentos tras una interrupción.'
                   )
               WHERE id IN (SELECT id FROM agotados)""",
            (MAX_INTENTOS, marca, _MAX_AGOTADOS_POR_RECLAMO),
        )
    else:
        # SQLite toma el bloqueo de escritura al principio de la transacción;
        # mantiene su actualización directa para conservar la semántica actual.
        con.execute(
            """UPDATE notificaciones_outbox SET estado = 'fallida', reclamo_id = NULL,
               ultimo_error = COALESCE(ultimo_error, 'Se agotaron los intentos tras una interrupción.')
               WHERE estado = 'procesando' AND intentos >= ? AND disponible_en <= ?""",
            (MAX_INTENTOS, marca),
        )
    consulta_reclamable = """SELECT * FROM notificaciones_outbox
           WHERE estado IN ('pendiente', 'procesando')
             AND intentos < ? AND disponible_en <= ?
           ORDER BY disponible_en, creada_en, id LIMIT 1"""
    if usa_postgres:
        consulta_reclamable += " FOR UPDATE SKIP LOCKED"
    fila = con.execute(
        consulta_reclamable,
        (MAX_INTENTOS, marca),
    ).fetchone()
    if fila is None:
        return None
    reclamo_id = uuid.uuid4().hex
    actualizado = con.execute(
        """UPDATE notificaciones_outbox
           SET estado = 'procesando', intentos = intentos + 1,
               disponible_en = ?, reclamo_id = ?
           WHERE id = ? AND intentos < ?
             AND estado IN ('pendiente', 'procesando')
             AND disponible_en <= ?""",
        (
            (instante + timedelta(minutes=_MINUTOS_RECLAMO)).isoformat(),
            reclamo_id, fila["id"], MAX_INTENTOS, marca,
        ),
    )
    if actualizado.rowcount != 1:
        return None
    resultado = dict(fila)
    resultado["intentos"] = int(fila["intentos"]) + 1
    resultado["reclamo_id"] = reclamo_id
    resultado["datos"] = json.loads(fila["datos"] or "{}")
    return resultado


def registrar_dispositivos(
    con, evento_id: str, hashes_tokens: list[str], actualizado_en: str,
) -> None:
    """Inicializa idempotentemente los destinos sin almacenar tokens en claro."""
    inicializacion = con.execute(
        """INSERT INTO notificaciones_outbox_destinos (evento_id, preparado_en)
           VALUES (?, ?) ON CONFLICT(evento_id) DO NOTHING""",
        (evento_id, actualizado_en),
    )
    if inicializacion.rowcount != 1:
        return
    hashes_unicos = list(dict.fromkeys(hashes_tokens))
    if not hashes_unicos:
        return
    con.executemany(
        """INSERT INTO notificaciones_outbox_dispositivos
           (evento_id, token_hash, estado, actualizado_en)
           VALUES (?, ?, 'pendiente', ?)
           ON CONFLICT(evento_id, token_hash) DO NOTHING""",
        [(evento_id, token_hash, actualizado_en) for token_hash in hashes_unicos],
    )


def listar_dispositivos_pendientes(con, evento_id: str) -> list[str]:
    """Devuelve hashes de dispositivos que todavía requieren una respuesta."""
    filas = con.execute(
        """SELECT token_hash FROM notificaciones_outbox_dispositivos
           WHERE evento_id = ? AND estado = 'pendiente'
           ORDER BY token_hash""",
        (evento_id,),
    ).fetchall()
    return [str(fila["token_hash"]) for fila in filas]


def actualizar_dispositivos(
    con, evento_id: str, resultados: list[tuple[str, str, str | None]],
    actualizado_en: str, reclamo_id: str | None = None,
) -> None:
    """Persiste resultados solo para el worker que conserva el fencing token."""
    if not resultados:
        return
    estados_validos = {"pendiente", "enviada", "descartada"}
    if any(estado not in estados_validos for _, estado, _ in resultados):
        raise ValueError("Estado de entrega push no permitido.")
    if reclamo_id is None:
        consulta = """UPDATE notificaciones_outbox_dispositivos
           SET estado = ?, actualizado_en = ?,
               procesado_en = CASE WHEN ? = 'pendiente' THEN NULL ELSE ? END,
               ultimo_error = ?
           WHERE evento_id = ? AND token_hash = ? AND estado = 'pendiente'"""
        parametros = [
            (
                estado, actualizado_en, estado, actualizado_en, error,
                evento_id, token_hash,
            )
            for token_hash, estado, error in resultados
        ]
    else:
        consulta = """UPDATE notificaciones_outbox_dispositivos
           SET estado = ?, actualizado_en = ?,
               procesado_en = CASE WHEN ? = 'pendiente' THEN NULL ELSE ? END,
               ultimo_error = ?
           WHERE evento_id = ? AND token_hash = ? AND estado = 'pendiente'
             AND EXISTS (
                 SELECT 1 FROM notificaciones_outbox
                 WHERE id = ? AND estado = 'procesando' AND reclamo_id = ?
             )"""
        parametros = [
            (
                estado, actualizado_en, estado, actualizado_en, error,
                evento_id, token_hash, evento_id, reclamo_id,
            )
            for token_hash, estado, error in resultados
        ]
    con.executemany(consulta, parametros)


def contar_dispositivos_pendientes(con, evento_id: str) -> int:
    """Cuenta solo los destinos aún no resueltos."""
    fila = con.execute(
        """SELECT COUNT(*) AS total FROM notificaciones_outbox_dispositivos
           WHERE evento_id = ? AND estado = 'pendiente'""",
        (evento_id,),
    ).fetchone()
    return int(fila["total"] or 0)


def renovar_reclamo(
    con, evento_id: str, reclamo_id: str,
    ahora: datetime | None = None,
) -> bool:
    """Extiende el lease solo al worker que conserva el fencing token."""
    instante = ahora or datetime.now(timezone.utc)
    actualizado = con.execute(
        """UPDATE notificaciones_outbox
           SET disponible_en = ?
           WHERE id = ? AND estado = 'procesando' AND reclamo_id = ?""",
        (
            (instante + timedelta(minutes=_MINUTOS_RECLAMO)).isoformat(),
            evento_id, reclamo_id,
        ),
    )
    return actualizado.rowcount == 1


def marcar_enviada(
    con, evento_id: str, procesada_en: str, reclamo_id: str | None = None,
) -> None:
    """Marca el evento completado y libera el reclamo del worker."""
    if reclamo_id is None:
        con.execute(
            """UPDATE notificaciones_outbox
               SET estado = 'enviada', procesada_en = ?, ultimo_error = NULL,
                   reclamo_id = NULL
               WHERE id = ? AND estado = 'procesando'""",
            (procesada_en, evento_id),
        )
        return
    con.execute(
        """UPDATE notificaciones_outbox
           SET estado = 'enviada', procesada_en = ?, ultimo_error = NULL,
               reclamo_id = NULL
           WHERE id = ? AND estado = 'procesando' AND reclamo_id = ?""",
        (procesada_en, evento_id, reclamo_id),
    )


def registrar_fallo(
    con, evento_id: str, intentos: int, error: str,
    ahora: datetime | None = None, reclamo_id: str | None = None,
) -> None:
    """Programa reintento exponencial o cierra el evento al agotar intentos."""
    instante = ahora or datetime.now(timezone.utc)
    agotado = intentos >= MAX_INTENTOS
    estado = "fallida" if agotado else "pendiente"
    disponible = instante.isoformat() if agotado else (
        instante + _espera_reintento(intentos)
    ).isoformat()
    if reclamo_id is None:
        con.execute(
            """UPDATE notificaciones_outbox
               SET estado = ?, disponible_en = ?, ultimo_error = ?,
                   reclamo_id = NULL
               WHERE id = ? AND estado = 'procesando'""",
            (estado, disponible, error[:1000], evento_id),
        )
        return
    con.execute(
        """UPDATE notificaciones_outbox
           SET estado = ?, disponible_en = ?, ultimo_error = ?, reclamo_id = NULL
           WHERE id = ? AND estado = 'procesando' AND reclamo_id = ?""",
        (estado, disponible, error[:1000], evento_id, reclamo_id),
    )



def limpiar_entregas_completadas(
    con, antes_de: str, limite: int = 1000,
) -> int:
    """Elimina por lote metadatos push exitosos fuera del período de retención.

    Los estados pendientes y fallidos se conservan para reintentos y revisión.
    La bandeja de notificaciones del usuario no se modifica.
    """
    if not 1 <= limite <= 10_000:
        raise ValueError("El límite de limpieza debe estar entre 1 y 10000.")
    # Serializa la poda entre procesos y réplicas, no solo entre hilos locales.
    bloquear_recurso(con, "notificaciones-outbox-limpieza")
    filtro_antiguas = """SELECT id FROM notificaciones_outbox
        WHERE estado = 'enviada' AND procesada_en IS NOT NULL
          AND procesada_en < ?
        ORDER BY procesada_en, id LIMIT ?"""
    parametros = (antes_de, limite)
    eliminadas = con.execute(
        f"""DELETE FROM notificaciones_outbox_dispositivos
            WHERE evento_id IN ({filtro_antiguas})""",
        parametros,
    ).rowcount
    con.execute(
        f"""DELETE FROM notificaciones_outbox_destinos
            WHERE evento_id IN ({filtro_antiguas})""",
        parametros,
    )
    eliminadas = con.execute(
        f"""DELETE FROM notificaciones_outbox
            WHERE estado = 'enviada' AND id IN ({filtro_antiguas})""",
        parametros,
    ).rowcount
    return max(0, int(eliminadas))
