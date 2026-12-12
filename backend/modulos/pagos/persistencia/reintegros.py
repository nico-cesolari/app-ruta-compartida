# Archivo: backend/modulos/pagos/persistencia/reintegros.py
"""Persistencia y auditoría de solicitudes de reintegro de señas."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone

from compartido.persistencia import bloquear_recurso, conexion


_ESTADOS_OPERATIVOS = {
    "pendiente", "solicitando", "en_proceso", "error_reintento",
    "requiere_revision", "reintegrado",
}


def _anotar_evento(
    con, reintegro_id: str, actor_id: str, accion: str,
    estado_anterior: str | None, estado_nuevo: str,
    estado_proveedor: str | None = None,
    referencia_proveedor: str | None = None,
    detalle: str | None = None,
) -> None:
    con.execute(
        """INSERT INTO historial_reintegros_sena
           (id, reintegro_id, actor_id, accion, estado_anterior, estado_nuevo,
            estado_proveedor, referencia_proveedor, detalle, creado)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            uuid.uuid4().hex, reintegro_id, actor_id or "sistema", accion,
            estado_anterior, estado_nuevo, estado_proveedor,
            referencia_proveedor, detalle, datetime.now(timezone.utc).isoformat(),
        ),
    )


def registrar_evento_creacion(con, reintegro_id: str, motivo: str) -> None:
    """Registra el origen financiero de una nueva solicitud de devolución."""
    _anotar_evento(
        con, reintegro_id, "sistema", "reintegro_encolado",
        None, "pendiente", detalle=motivo,
    )


def reservar_solicitud(
    reintegro_id: str, actor_id: str, ahora: int, duracion_lease: int = 90,
) -> dict | None:
    """Adquiere un lease y conserva la misma clave de idempotencia entre reintentos."""
    actor = str(actor_id or "").strip()
    if not actor:
        raise ValueError("El actor administrativo es obligatorio.")

    token = uuid.uuid4().hex
    with conexion() as con:
        bloquear_recurso(con, f"reintegro:{reintegro_id}")
        fila = con.execute(
            "SELECT * FROM pagos_sena_reintegros WHERE id = ?",
            (reintegro_id,),
        ).fetchone()
        if not fila:
            return None
        actual = dict(fila)
        if actual["estado"] == "reintegrado":
            return {**actual, "ya_reintegrado": True}
        # Una discrepancia financiera requiere investigación humana. No se
        # permite reintentar desde la API hasta resolverla por un flujo separado.
        if actual["estado"] == "requiere_revision":
            return {**actual, "estado_no_operable": True}
        if actual["estado"] not in _ESTADOS_OPERATIVOS - {"requiere_revision"}:
            return {**actual, "estado_no_operable": True}
        if int(actual.get("lease_hasta") or 0) > int(ahora):
            return {**actual, "ocupado": True}

        clave = str(actual.get("clave_idempotencia") or uuid.uuid4())
        lease_hasta = int(ahora) + max(30, int(duracion_lease))
        cursor = con.execute(
            """UPDATE pagos_sena_reintegros
               SET estado = 'solicitando', clave_idempotencia = ?,
                   solicitado_por = ?, solicitado_en = ?,
                   lease_token = ?, lease_hasta = ?, ultimo_error = NULL
               WHERE id = ? AND COALESCE(lease_hasta, 0) <= ?""",
            (
                clave, actor, datetime.fromtimestamp(int(ahora), timezone.utc).isoformat(), token, lease_hasta,
                reintegro_id, int(ahora),
            ),
        )
        if cursor.rowcount != 1:
            return {**actual, "ocupado": True}

        _anotar_evento(
            con, reintegro_id, actor, "solicitud_reembolso_iniciada",
            actual["estado"], "solicitando",
            detalle="Se adquirió el lease para verificar y solicitar el reembolso.",
        )
        nueva = con.execute(
            "SELECT * FROM pagos_sena_reintegros WHERE id = ?",
            (reintegro_id,),
        ).fetchone()
        return {**dict(nueva), "lease_token_operacion": token}


def registrar_resultado(
    reintegro_id: str, lease_token: str, actor_id: str,
    estado: str, estado_proveedor: str | None = None,
    referencia_proveedor: str | None = None,
    detalle: str | None = None,
) -> bool:
    """Guarda el resultado del proveedor solo si la operación conserva el lease."""
    if estado not in _ESTADOS_OPERATIVOS - {"pendiente", "solicitando"}:
        raise ValueError("Estado de reintegro no permitido.")
    with conexion() as con:
        bloquear_recurso(con, f"reintegro:{reintegro_id}")
        fila = con.execute(
            "SELECT estado, lease_token FROM pagos_sena_reintegros WHERE id = ?",
            (reintegro_id,),
        ).fetchone()
        if not fila or fila["lease_token"] != lease_token:
            return False
        anterior = fila["estado"]
        ahora = datetime.now(timezone.utc).isoformat()
        cursor = con.execute(
            """UPDATE pagos_sena_reintegros
               SET estado = ?, estado_proveedor = ?,
                   referencia_reintegro = COALESCE(?, referencia_reintegro),
                   resuelto_en = CASE WHEN ? = 'reintegrado' THEN ? ELSE resuelto_en END,
                   ultimo_error = NULL, detalle_estado = ?,
                   lease_token = NULL, lease_hasta = 0
               WHERE id = ? AND lease_token = ?""",
            (
                estado, estado_proveedor, referencia_proveedor, estado, ahora,
                detalle, reintegro_id, lease_token,
            ),
        )
        if cursor.rowcount != 1:
            return False
        estado_ledger = {
            "reintegrado": "reintegrado",
            "en_proceso": "reintegro_en_proceso",
            "requiere_revision": "requiere_revision",
            "error_reintento": "reintegro_pendiente",
        }.get(estado)
        if estado_ledger:
            con.execute(
                """UPDATE pagos_sena_excedentes
                   SET estado_conciliacion = ?
                   WHERE pago_id = (SELECT pago_id FROM pagos_sena_reintegros WHERE id = ?)""",
                (estado_ledger, reintegro_id),
            )
        _anotar_evento(
            con, reintegro_id, actor_id, "respuesta_proveedor",
            anterior, estado, estado_proveedor, referencia_proveedor, detalle,
        )
        return True


def registrar_error(
    reintegro_id: str, lease_token: str, actor_id: str,
    detalle: str, requiere_revision: bool = False,
) -> bool:
    """Libera el lease conservando la clave para un reintento idempotente."""
    estado = "requiere_revision" if requiere_revision else "error_reintento"
    with conexion() as con:
        bloquear_recurso(con, f"reintegro:{reintegro_id}")
        fila = con.execute(
            "SELECT estado, lease_token FROM pagos_sena_reintegros WHERE id = ?",
            (reintegro_id,),
        ).fetchone()
        if not fila or fila["lease_token"] != lease_token:
            return False
        anterior = fila["estado"]
        cursor = con.execute(
            """UPDATE pagos_sena_reintegros
               SET estado = ?, ultimo_error = ?, detalle_estado = NULL,
                   lease_token = NULL, lease_hasta = 0
               WHERE id = ? AND lease_token = ?""",
            (estado, detalle[:300], reintegro_id, lease_token),
        )
        if cursor.rowcount != 1:
            return False
        estado_ledger = (
            "requiere_revision" if requiere_revision else "reintegro_pendiente"
        )
        con.execute(
            """UPDATE pagos_sena_excedentes
               SET estado_conciliacion = ?
               WHERE pago_id = (SELECT pago_id FROM pagos_sena_reintegros WHERE id = ?)""",
            (estado_ledger, reintegro_id),
        )
        _anotar_evento(
            con, reintegro_id, actor_id, "error_solicitud",
            anterior, estado, detalle=detalle[:300],
        )
        return True


def existe_reintegro(reintegro_id: str) -> bool:
    """Comprueba la existencia de una devolución sin exponer su fila interna."""
    with conexion() as con:
        return con.execute(
            "SELECT 1 FROM pagos_sena_reintegros WHERE id = ?",
            (reintegro_id,),
        ).fetchone() is not None


def listar_historial(reintegro_id: str) -> list[dict]:
    """Devuelve la auditoría de un reintegro en orden cronológico."""
    with conexion() as con:
        existe = con.execute(
            "SELECT 1 FROM pagos_sena_reintegros WHERE id = ?",
            (reintegro_id,),
        ).fetchone()
        if not existe:
            return []
        filas = con.execute(
            """SELECT id, reintegro_id, actor_id, accion,
                      estado_anterior, estado_nuevo, estado_proveedor,
                      referencia_proveedor, detalle, creado
               FROM historial_reintegros_sena
               WHERE reintegro_id = ?
               ORDER BY creado ASC, id ASC""",
            (reintegro_id,),
        ).fetchall()
    return [dict(fila) for fila in filas]
