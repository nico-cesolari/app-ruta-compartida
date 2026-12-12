# Archivo: backend/modulos/pagos/persistencia/paquetes.py
"""Persistencia de paquetes y pagos de seña vinculados a un viaje."""
from __future__ import annotations

import os
import uuid
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation

from compartido.dinero import a_centavos, centavos_o_legacy, desde_centavos
from compartido.moneda import obtener_adaptador
from compartido.fechas import normalizar_iso_utc
from compartido.persistencia import bloquear_recurso, conexion
from modulos.notificaciones.api import notificar
from modulos.pagos.paginacion_paquetes import (
    codificar_cursor, decodificar_cursor, limitar_pagina,
)


def crear_paquete(paquete: dict) -> None:
    """Persiste un paquete nuevo en una transacción propia."""
    with conexion() as con:
        insertar_paquete(con, paquete)


def insertar_paquete(con, paquete: dict) -> None:
    """Inserta un paquete dentro de la transacción del caso de uso."""
    moneda_codigo = str(
        paquete.get("moneda_sena_codigo") or obtener_adaptador().codigo
    ).strip().upper()
    con.execute(
        """INSERT INTO paquetes
           (id, usuario_id, viaje_id, viaje_resumen, descripcion, tamano,
            peso_kg, destinatario, telefono_dest, estado, creado, creado_iso,
            sena_seguridad, sena_seguridad_centavos, moneda_sena_codigo,
            estado_pago_sena, metodo_pago_sena)
           VALUES (:id, :usuario_id, :viaje_id, :viaje_resumen, :descripcion,
                   :tamano, :peso_kg, :destinatario, :telefono_dest,
                   'pendiente_pago', :creado, :creado_iso, :sena_seguridad,
                   :sena_seguridad_centavos, :moneda_sena_codigo,
                   'pendiente', :metodo_pago_sena)""",
        {
            **paquete,
            "creado_iso": paquete.get("creado_iso") or normalizar_iso_utc(paquete["creado"]),
            "sena_seguridad_centavos": paquete.get("sena_seguridad_centavos")
            if paquete.get("sena_seguridad_centavos") is not None
            else a_centavos(paquete.get("sena_seguridad", 0), codigo=moneda_codigo),
            "moneda_sena_codigo": moneda_codigo,
        },
    )


def listar_paquetes(usuario_id: str) -> list[dict]:
    """Lista los paquetes enviados por una persona."""
    with conexion() as con:
        filas = con.execute(
            """SELECT p.*, COALESCE(v.es_demo, 0) AS es_demo
               FROM paquetes p LEFT JOIN viajes v ON v.id = p.viaje_id
               WHERE p.usuario_id = ? ORDER BY p.creado_iso DESC, p.creado DESC""",
            (usuario_id,),
        ).fetchall()
    return [_presentar_paquete(fila) for fila in filas]


def listar_paquetes_pagina(
    con, usuario_id: str, cursor: str | None = None, limite: int | None = None,
) -> dict:
    """Lista una página estable de envíos propios mediante keyset pagination."""
    cantidad = limitar_pagina(limite)
    posicion = decodificar_cursor(cursor)
    consulta = """SELECT p.*, COALESCE(v.es_demo, 0) AS es_demo
                  FROM paquetes p LEFT JOIN viajes v ON v.id = p.viaje_id
                  WHERE p.usuario_id = ?"""
    parametros = [usuario_id]
    if posicion is not None:
        creado, paquete_id = posicion
        # La comparación de fila coincide con el orden del índice compuesto
        # y permite saltar directamente a la posición de la página anterior.
        consulta += " AND (p.creado, p.id) < (?, ?)"
        parametros.extend((creado, paquete_id))
    consulta += " ORDER BY p.creado DESC, p.id DESC LIMIT ?"
    parametros.append(cantidad + 1)
    filas = con.execute(consulta, parametros).fetchall()
    hay_mas = len(filas) > cantidad
    pagina = filas[:cantidad]
    return {
        "paquetes": [_presentar_paquete(fila) for fila in pagina],
        "siguiente_cursor": codificar_cursor(pagina[-1])
        if hay_mas and pagina else None,
    }


def obtener_paquete(usuario_id: str, paquete_id: str) -> dict | None:
    """Obtiene un paquete solo si pertenece al usuario solicitante."""
    with conexion() as con:
        fila = con.execute(
            "SELECT * FROM paquetes WHERE id = ? AND usuario_id = ?",
            (paquete_id, usuario_id),
        ).fetchone()
    return dict(fila) if fila else None


def obtener_paquete_presentado(
    con, usuario_id: str, paquete_id: str,
) -> dict | None:
    """Obtiene y presenta un único paquete dentro de la transacción actual."""
    fila = con.execute(
        """SELECT p.*, COALESCE(v.es_demo, 0) AS es_demo
           FROM paquetes p LEFT JOIN viajes v ON v.id = p.viaje_id
           WHERE p.id = ? AND p.usuario_id = ?""",
        (paquete_id, usuario_id),
    ).fetchone()
    return _presentar_paquete(fila) if fila else None


def obtener_paquete_por_id(paquete_id: str) -> dict | None:
    """Obtiene un paquete por su identificador para procesos internos."""
    with conexion() as con:
        fila = con.execute("SELECT * FROM paquetes WHERE id = ?", (paquete_id,)).fetchone()
    return dict(fila) if fila else None


def reservar_checkout_sena(
    paquete_id: str, token: str, ahora: int, lease_hasta: int,
) -> bool:
    """Reserva la creación de preferencia por un único proceso durante un lease."""
    with conexion() as con:
        bloquear_recurso(con, f"paquete:{paquete_id}")
        cursor = con.execute(
            """UPDATE paquetes
               SET checkout_sena_token = ?, checkout_sena_lease_hasta = ?
               WHERE id = ?
                 AND estado IN ('pendiente_pago', 'pendiente')
                 AND estado_pago_sena = 'pendiente'
                 AND metodo_pago_sena = 'mercadopago'
                 AND checkout_sena_lease_hasta < ?""",
            (token, lease_hasta, paquete_id, ahora),
        )
    return cursor.rowcount == 1


def _registrar_preferencia_sena(
    con, paquete_id: str, preferencia_id: str,
) -> None:
    """Añade una preferencia al historial sin reasignar IDs entre paquetes."""
    ahora = datetime.now(timezone.utc).isoformat()
    con.execute(
        """INSERT OR IGNORE INTO pagos_sena_preferencias
           (preferencia_id, paquete_id, registrada_en)
           VALUES (?, ?, ?)""",
        (preferencia_id, paquete_id, ahora),
    )
    existente = con.execute(
        """SELECT paquete_id FROM pagos_sena_preferencias
           WHERE preferencia_id = ?""",
        (preferencia_id,),
    ).fetchone()
    if not existente or str(existente["paquete_id"]) != str(paquete_id):
        # Se eleva la excepción para que la transacción revierta también el
        # UPDATE de paquetes: un ID de preferencia no puede pertenecer a dos.
        raise RuntimeError("La preferencia de Mercado Pago ya está asociada a otro paquete.")


def preferencia_sena_pertenece_a_paquete(
    paquete_id: str, preferencia_id: str,
) -> bool:
    """Valida contra el historial completo, no solo contra el último checkout."""
    preferencia = str(preferencia_id or "").strip()
    if not preferencia:
        return False
    with conexion() as con:
        fila = con.execute(
            """SELECT 1 FROM pagos_sena_preferencias
               WHERE paquete_id = ? AND preferencia_id = ?""",
            (paquete_id, preferencia),
        ).fetchone()
    return fila is not None


def guardar_preferencia_sena(
    paquete_id: str, preferencia_id: str, token: str | None = None,
) -> bool:
    """Guarda la preferencia y su historial en la misma transacción."""
    preferencia = str(preferencia_id or "").strip()
    if not preferencia:
        return False
    with conexion() as con:
        bloquear_recurso(con, f"paquete:{paquete_id}")
        if token is None:
            # Compatibilidad de llamadas antiguas; conserva condiciones de estado.
            cursor = con.execute(
                """UPDATE paquetes SET preferencia_pago_sena = ?
                   WHERE id = ?
                     AND estado IN ('pendiente_pago', 'pendiente')
                     AND estado_pago_sena = 'pendiente'
                     AND metodo_pago_sena = 'mercadopago'""",
                (preferencia, paquete_id),
            )
        else:
            cursor = con.execute(
                """UPDATE paquetes
                   SET preferencia_pago_sena = ?,
                       checkout_sena_token = NULL,
                       checkout_sena_lease_hasta = 0
                   WHERE id = ? AND checkout_sena_token = ?
                     AND estado IN ('pendiente_pago', 'pendiente')
                     AND estado_pago_sena = 'pendiente'
                     AND metodo_pago_sena = 'mercadopago'""",
                (preferencia, paquete_id, token),
            )
        if cursor.rowcount != 1:
            return False
        _registrar_preferencia_sena(con, paquete_id, preferencia)
    return True


def liberar_checkout_sena(paquete_id: str, token: str) -> bool:
    """Libera solo la reserva perteneciente a la solicitud que la adquirió."""
    with conexion() as con:
        bloquear_recurso(con, f"paquete:{paquete_id}")
        cursor = con.execute(
            """UPDATE paquetes
               SET checkout_sena_token = NULL, checkout_sena_lease_hasta = 0
               WHERE id = ? AND checkout_sena_token = ?""",
            (paquete_id, token),
        )
    return cursor.rowcount == 1


def _registrar_reintegro_sena(
    con, paquete: dict, motivo: str, importe_centavos: int | None = None,
    pago_id: str | None = None, moneda_codigo: str | None = None,
) -> bool:
    """Registra un importe que debe volver al pagador sin ejecutar el reintegro."""
    paquete_id = str(paquete["id"])
    pago = str(pago_id or paquete.get("pago_sena_id") or "").strip()
    if not pago:
        principal = con.execute(
            "SELECT pago_id FROM pagos_sena_confirmados WHERE paquete_id = ?",
            (paquete_id,),
        ).fetchone()
        pago = str(principal["pago_id"] or "") if principal else ""
    if not pago:
        return False

    moneda = str(
        moneda_codigo or paquete.get("moneda_sena_codigo") or "ARS"
    ).strip().upper()
    importe = importe_centavos
    if importe is None:
        importe = centavos_o_legacy(
            paquete.get("sena_seguridad_centavos"),
            paquete.get("sena_seguridad", 0),
            codigo=moneda,
        )
    try:
        valor = Decimal(str(importe))
    except (InvalidOperation, TypeError, ValueError):
        return False
    if not valor.is_finite() or valor != valor.to_integral_value():
        return False
    importe = int(valor)
    if importe <= 0:
        return False
    try:
        obtener_adaptador(moneda)
    except ValueError:
        return False

    if motivo not in {"paquete_cancelado", "pago_excedente"}:
        return False
    tipo_movimiento = "excedente" if motivo == "pago_excedente" else "principal"
    if not _movimiento_pago_sena_coincide(
        con, paquete_id, pago, tipo_movimiento, importe, moneda,
    ):
        return False

    reintegro_id = uuid.uuid4().hex
    cursor = con.execute(
        """INSERT OR IGNORE INTO pagos_sena_reintegros
           (id, pago_id, paquete_id, importe_centavos, moneda_codigo,
            motivo, estado, registrado_en)
           VALUES (?, ?, ?, ?, ?, ?, 'pendiente', ?)""",
        (
            reintegro_id, pago, paquete_id, importe, moneda, motivo,
            datetime.now(timezone.utc).isoformat(),
        ),
    )
    existente = con.execute(
        """SELECT id, paquete_id, importe_centavos, moneda_codigo, motivo
           FROM pagos_sena_reintegros WHERE pago_id = ?""",
        (pago,),
    ).fetchone()
    if cursor.rowcount == 1 and existente:
        from modulos.pagos.persistencia.reintegros import registrar_evento_creacion
        registrar_evento_creacion(con, existente["id"], motivo)
    return bool(
        existente
        and existente["paquete_id"] == paquete_id
        and int(existente["importe_centavos"]) == importe
        and str(existente["moneda_codigo"]).upper() == moneda
        and str(existente["motivo"]) == motivo
    )


def registrar_reintegro_paquete_cancelado(con, paquete_id: str) -> bool:
    """Encola la seña de un paquete cancelado/rechazado sin ejecutar su devolución."""
    paquete = con.execute(
        """SELECT id, estado, estado_pago_sena, pago_sena_id,
                  sena_seguridad_centavos, sena_seguridad, moneda_sena_codigo
           FROM paquetes WHERE id = ?""",
        (paquete_id,),
    ).fetchone()
    if (
        not paquete
        or paquete["estado"] not in ("cancelado", "rechazado")
        or paquete["estado_pago_sena"] != "pagada"
    ):
        return False
    return _registrar_reintegro_sena(con, dict(paquete), "paquete_cancelado")


def _registrar_movimiento_pago_sena(
    con, paquete_id: str, pago_id: str, tipo: str,
    importe_centavos: int, moneda_codigo: str, registrado_en: str,
) -> bool:
    """Reclama globalmente un ID de pago dentro de la misma transacción del ledger."""
    if tipo not in {"principal", "excedente"}:
        return False
    cursor = con.execute(
        """INSERT OR IGNORE INTO pagos_sena_movimientos
           (pago_id, paquete_id, tipo, importe_centavos, moneda_codigo, registrado_en)
           VALUES (?, ?, ?, ?, ?, ?)""",
        (
            pago_id, paquete_id, tipo, importe_centavos,
            moneda_codigo, registrado_en,
        ),
    )
    return cursor.rowcount == 1


def _movimiento_pago_sena_coincide(
    con, paquete_id: str, pago_id: str, tipo: str,
    importe_centavos: int, moneda_codigo: str,
) -> bool:
    """Comprueba una repetición idempotente sin aceptar colisiones entre entidades."""
    fila = con.execute(
        """SELECT paquete_id, tipo, importe_centavos, moneda_codigo,
                  conflicto_integridad
           FROM pagos_sena_movimientos WHERE pago_id = ?""",
        (pago_id,),
    ).fetchone()
    return bool(
        fila
        and int(fila["conflicto_integridad"] or 0) == 0
        and str(fila["paquete_id"]) == str(paquete_id)
        and str(fila["tipo"]) == tipo
        and int(fila["importe_centavos"]) == importe_centavos
        and str(fila["moneda_codigo"]).upper() == moneda_codigo
    )


def pago_sena_ya_registrado(pago_id: str) -> bool:
    """Indica si el ID externo ya pertenece a un movimiento financiero íntegro.

    Se usa para reconocer reintentos de webhooks antes de consultar nuevamente
    a Mercado Pago. Los movimientos puestos en cuarentena por conflictos
    históricos no habilitan este atajo.
    """
    identificador = str(pago_id or "").strip()
    if not identificador:
        return False
    with conexion() as con:
        fila = con.execute(
            """SELECT 1 FROM pagos_sena_movimientos
               WHERE pago_id = ? AND conflicto_integridad = 0""",
            (identificador,),
        ).fetchone()
    return fila is not None


def confirmar_sena_paquete(paquete_id: str, pago_id: str) -> bool:
    """Confirma una única vez un pago, incluso si el paquete ya se canceló.

    El bloqueo se comparte con la cancelación para serializar ambas operaciones.
    Una cancelación nunca borra la trazabilidad de un pago aprobado.
    """
    pago = str(pago_id).strip()
    if not pago:
        return False

    with conexion() as con:
        bloquear_recurso(con, f"paquete:{paquete_id}")
        paquete_actual = con.execute(
            """SELECT p.id, p.usuario_id, p.estado, p.estado_pago_sena,
                      p.pago_sena_id, p.sena_seguridad_centavos,
                      p.sena_seguridad, p.moneda_sena_codigo, v.conductor_id
               FROM paquetes p
               LEFT JOIN viajes v ON v.id = p.viaje_id
               WHERE p.id = ?""",
            (paquete_id,),
        ).fetchone()
        if not paquete_actual:
            return False

        moneda = str(
            paquete_actual["moneda_sena_codigo"] or "ARS"
        ).strip().upper()
        try:
            obtener_adaptador(moneda)
            importe = centavos_o_legacy(
                paquete_actual["sena_seguridad_centavos"],
                paquete_actual["sena_seguridad"],
                codigo=moneda,
            )
        except (TypeError, ValueError):
            return False
        if importe <= 0:
            return False

        # Las comprobaciones locales dan mensajes claros; la PK global resuelve
        # la carrera entre paquetes que usan el mismo ID de Mercado Pago.
        excedente_previo = con.execute(
            "SELECT paquete_id FROM pagos_sena_excedentes WHERE pago_id = ?",
            (pago,),
        ).fetchone()
        reintegro_previo = con.execute(
            "SELECT paquete_id FROM pagos_sena_reintegros WHERE pago_id = ?",
            (pago,),
        ).fetchone()
        if excedente_previo or reintegro_previo:
            return False

        ahora = datetime.now(timezone.utc).isoformat()
        movimiento_nuevo = _registrar_movimiento_pago_sena(
            con, paquete_id, pago, "principal", importe, moneda, ahora,
        )
        if not movimiento_nuevo:
            return False

        auditoria = con.execute(
            """INSERT OR IGNORE INTO pagos_sena_confirmados
               (id, pago_id, paquete_id, confirmado_en)
               VALUES (?, ?, ?, ?)""",
            (uuid.uuid4().hex, pago, paquete_id, ahora),
        )
        if auditoria.rowcount == 0:
            con.execute(
                "DELETE FROM pagos_sena_movimientos WHERE pago_id = ?", (pago,)
            )
            return False

        actualizacion = con.execute(
            """UPDATE paquetes SET estado_pago_sena = 'pagada',
               estado = CASE WHEN estado = 'pendiente_pago' THEN 'pendiente' ELSE estado END,
               pago_sena_id = ?, sena_pagada_en = ?
               WHERE id = ? AND estado_pago_sena != 'pagada'""",
            (pago, ahora, paquete_id),
        )
        if actualizacion.rowcount == 0:
            con.execute(
                "DELETE FROM pagos_sena_confirmados WHERE pago_id = ?", (pago,)
            )
            con.execute(
                "DELETE FROM pagos_sena_movimientos WHERE pago_id = ?", (pago,)
            )
            return False

        # Una seña aprobada tras cancelar o rechazar el paquete debe quedar en la cola.
        pago_tardio = paquete_actual["estado"] in {"cancelado", "rechazado"}
        if pago_tardio and not _registrar_reintegro_sena(
            con, dict(paquete_actual), "paquete_cancelado", pago_id=pago,
        ):
            raise RuntimeError(
                "No se pudo encolar el reintegro del pago tardío; se revierte la confirmación."
            )

        # Inbox y outbox push se escriben antes de confirmar esta misma
        # transacción. Si falla una notificación, se revierte también el ledger.
        _notificar_confirmacion_sena(con, dict(paquete_actual), pago_tardio)
    return True


def _notificar_confirmacion_sena(con, paquete: dict, pago_tardio: bool) -> None:
    """Comunica una única vez el resultado financiero confirmado del envío."""
    paquete_id = str(paquete["id"])
    propietario = str(paquete.get("usuario_id") or "").strip()
    conductor = str(paquete.get("conductor_id") or "").strip()
    if not propietario:
        raise RuntimeError("El paquete confirmado no tiene un destinatario para la notificación.")

    if pago_tardio:
        _notificar_reintegro_sena_pendiente(
            con, propietario, paquete_id, pago_tardio=True,
            estado_paquete=str(paquete.get("estado") or ""),
        )
        return

    notificar(
        con, propietario, "sena_paquete_pagada",
        "Seña de seguridad verificada",
        "Mercado Pago confirmó la seña de seguridad de tu envío. "
        "El pago quedó registrado y el envío puede continuar.",
        "paquete", paquete_id,
    )
    if conductor and conductor != propietario:
        notificar(
            con, conductor, "sena_paquete_pagada",
            "Seña de seguridad verificada",
            "La seña de seguridad de este envío fue confirmada por Mercado Pago. "
            "Ya podés revisar y gestionar el paquete.",
            "paquete", paquete_id,
        )


def _notificar_reintegro_sena_pendiente(
    con, usuario_id: str, paquete_id: str, *, pago_tardio: bool = False,
    estado_paquete: str | None = None,
) -> None:
    """Informa que el reintegro fue encolado, sin presentarlo como completado."""
    if not usuario_id:
        raise RuntimeError("El paquete no tiene un propietario para notificar el reintegro.")
    if pago_tardio and estado_paquete == "rechazado":
        titulo = "Pago recibido después del rechazo"
        cuerpo = (
            "Mercado Pago aprobó la seña después de que el conductor rechazó el envío. "
            "El pago quedó registrado y se incorporó a la cola de reintegros. "
            "La devolución todavía no figura como completada."
        )
    elif pago_tardio:
        titulo = "Pago recibido después de cancelar"
        cuerpo = (
            "Mercado Pago aprobó la seña después de que cancelaste el envío. "
            "El pago quedó registrado y se incorporó a la cola de reintegros. "
            "La devolución todavía no figura como completada."
        )
    else:
        titulo = "Reintegro de seña pendiente"
        cuerpo = (
            "Cancelaste un envío cuya seña ya estaba pagada. El reintegro quedó "
            "registrado para su procesamiento; la devolución todavía no figura "
            "como completada."
        )
    notificar(
        con, usuario_id, "sena_paquete_reintegro_pendiente",
        titulo, cuerpo, "paquete", paquete_id,
    )


def registrar_pago_sena_excedente(
    paquete_id: str, pago_id: str, importe_centavos: int, moneda_codigo: str,
) -> bool:
    """Registra un segundo pago aprobado sin alterar la seña principal del paquete.

    El pago adicional queda visible para conciliación y eventual reintegro.
    Una repetición del mismo webhook es idempotente.
    """
    pago = str(pago_id).strip()
    moneda = str(moneda_codigo).strip().upper()
    try:
        valor = Decimal(str(importe_centavos))
    except (InvalidOperation, TypeError, ValueError):
        return False
    if not valor.is_finite() or valor != valor.to_integral_value():
        return False
    importe = int(valor)
    if not pago or importe <= 0:
        return False
    try:
        obtener_adaptador(moneda)
    except ValueError:
        return False

    with conexion() as con:
        bloquear_recurso(con, f"paquete:{paquete_id}")
        paquete = con.execute(
            """SELECT id, usuario_id, estado_pago_sena, pago_sena_id,
                      moneda_sena_codigo
               FROM paquetes WHERE id = ?""",
            (paquete_id,),
        ).fetchone()
        if not paquete or paquete["estado_pago_sena"] != "pagada":
            return False
        # Una fila anterior al snapshot se interpreta como ARS, nunca como
        # la moneda activa nueva que podría haberse configurado posteriormente.
        moneda_paquete = str(
            paquete["moneda_sena_codigo"] or "ARS"
        ).strip().upper()
        if moneda != moneda_paquete:
            return False

        pago_principal = str(paquete["pago_sena_id"] or "")
        if not pago_principal:
            principal = con.execute(
                "SELECT pago_id FROM pagos_sena_confirmados WHERE paquete_id = ?",
                (paquete_id,),
            ).fetchone()
            pago_principal = str(principal["pago_id"] or "") if principal else ""
        if pago == pago_principal:
            return False

        # Repetición del mismo pago excedente: devolver éxito idempotente.
        excedente_previo = con.execute(
            "SELECT paquete_id FROM pagos_sena_excedentes WHERE pago_id = ?",
            (pago,),
        ).fetchone()
        if excedente_previo:
            if excedente_previo["paquete_id"] != paquete_id:
                return False
            if not _movimiento_pago_sena_coincide(
                con, paquete_id, pago, "excedente", importe, moneda,
            ):
                return False
            return _registrar_reintegro_sena(
                con, {"id": paquete_id}, "pago_excedente",
                importe_centavos=importe, pago_id=pago, moneda_codigo=moneda,
            )

        pago_principal_en_otro_paquete = con.execute(
            "SELECT paquete_id FROM pagos_sena_confirmados WHERE pago_id = ?",
            (pago,),
        ).fetchone()
        reintegro_previo = con.execute(
            "SELECT paquete_id, motivo FROM pagos_sena_reintegros WHERE pago_id = ?",
            (pago,),
        ).fetchone()
        if pago_principal_en_otro_paquete:
            return False
        if reintegro_previo and (
            reintegro_previo["paquete_id"] != paquete_id
            or reintegro_previo["motivo"] != "pago_excedente"
        ):
            return False

        ahora = datetime.now(timezone.utc).isoformat()
        if not _registrar_movimiento_pago_sena(
            con, paquete_id, pago, "excedente", importe, moneda, ahora,
        ):
            return False

        cursor = con.execute(
            """INSERT OR IGNORE INTO pagos_sena_excedentes
               (id, pago_id, paquete_id, importe_centavos, moneda_codigo,
                estado_conciliacion, registrado_en)
               VALUES (?, ?, ?, ?, ?, 'reintegro_pendiente', ?)""",
            (uuid.uuid4().hex, pago, paquete_id, importe, moneda, ahora),
        )
        if cursor.rowcount != 1:
            con.execute(
                "DELETE FROM pagos_sena_movimientos WHERE pago_id = ?", (pago,)
            )
            return False

        if not _registrar_reintegro_sena(
            con, {"id": paquete_id}, "pago_excedente",
            importe_centavos=importe, pago_id=pago, moneda_codigo=moneda,
        ):
            con.execute(
                "DELETE FROM pagos_sena_excedentes WHERE pago_id = ?", (pago,)
            )
            con.execute(
                "DELETE FROM pagos_sena_movimientos WHERE pago_id = ?", (pago,)
            )
            return False

        _notificar_pago_excedente_sena(con, str(paquete["usuario_id"]), paquete_id)
        return True


def _notificar_pago_excedente_sena(con, usuario_id: str, paquete_id: str) -> None:
    """Explica que el pago adicional se registró y su reintegro está pendiente."""
    if not usuario_id:
        raise RuntimeError("El paquete no tiene un propietario para notificar el pago adicional.")
    notificar(
        con, usuario_id, "sena_paquete_pago_excedente",
        "Pago adicional detectado",
        "Mercado Pago informó un segundo pago para la seña de este envío. "
        "Se registró por separado y se incorporó a la cola de reintegros; "
        "no modifica la seña principal. La devolución todavía está pendiente.",
        "paquete", paquete_id,
    )


def cancelar_paquete_en_transaccion(
    con, usuario_id: str, paquete_id: str,
) -> bool:
    """Cancela un envío dentro de la transacción y conserva su trazabilidad financiera."""
    cursor = con.execute(
        """UPDATE paquetes SET estado = 'cancelado'
           WHERE id = ? AND usuario_id = ? AND estado IN ('pendiente_pago', 'pendiente')""",
        (paquete_id, usuario_id),
    )
    if cursor.rowcount == 1:
        paquete = con.execute(
            """SELECT id, usuario_id, estado_pago_sena, pago_sena_id,
                      sena_seguridad_centavos, sena_seguridad, moneda_sena_codigo
               FROM paquetes WHERE id = ?""",
            (paquete_id,),
        ).fetchone()
        if paquete and paquete["estado_pago_sena"] == "pagada":
            if not _registrar_reintegro_sena(con, dict(paquete), "paquete_cancelado"):
                raise RuntimeError(
                    "No se pudo encolar el reintegro de la seña; se revierte la cancelación."
                )
            _notificar_reintegro_sena_pendiente(
                con, str(paquete["usuario_id"]), paquete_id,
            )
    return cursor.rowcount == 1


def cancelar_paquete(usuario_id: str, paquete_id: str) -> bool:
    """Cancela un envío solo mientras no esté en curso."""
    with conexion() as con:
        bloquear_recurso(con, f"paquete:{paquete_id}")
        return cancelar_paquete_en_transaccion(con, usuario_id, paquete_id)


def _presentar_paquete(fila) -> dict:
    """Presenta el importe usando la moneda histórica persistida del envío."""
    resultado = dict(fila)
    moneda_codigo = str(
        resultado.get("moneda_sena_codigo") or "ARS"
    ).strip().upper()
    centavos = centavos_o_legacy(
        resultado.get("sena_seguridad_centavos"),
        resultado.get("sena_seguridad", 0),
        codigo=moneda_codigo,
    )
    adaptador_moneda = obtener_adaptador(moneda_codigo)
    resultado["sena_seguridad"] = desde_centavos(
        centavos, codigo=moneda_codigo,
    )
    resultado["moneda_codigo"] = moneda_codigo
    resultado["moneda_simbolo"] = adaptador_moneda.simbolo
    resultado["moneda_decimales"] = adaptador_moneda.decimales
    resultado.pop("sena_seguridad_centavos", None)
    if (os.getenv("APP_ENV") or "production").strip().lower() not in {"development", "test"}:
        resultado.pop("es_demo", None)
    return resultado


def listar_paquetes_recibidos(con, conductor_id: str) -> list[dict]:
    """Lista paquetes vinculados a viajes del conductor."""
    filas = con.execute(
        """SELECT p.*, COALESCE(v.es_demo, 0) AS es_demo
           FROM paquetes p JOIN viajes v ON v.id = p.viaje_id
           WHERE v.conductor_id = ? AND p.estado != 'cancelado'
           ORDER BY p.creado_iso DESC, p.creado DESC""",
        (conductor_id,),
    ).fetchall()
    return [_presentar_paquete(fila) for fila in filas]


def obtener_paquete_recibido_presentado(
    con, conductor_id: str, paquete_id: str,
) -> dict | None:
    """Presenta un único envío que pertenece a la bandeja del conductor."""
    fila = con.execute(
        """SELECT p.*, COALESCE(v.es_demo, 0) AS es_demo
           FROM paquetes p JOIN viajes v ON v.id = p.viaje_id
           WHERE p.id = ? AND v.conductor_id = ? AND p.estado != 'cancelado'""",
        (paquete_id, conductor_id),
    ).fetchone()
    return _presentar_paquete(fila) if fila else None


def listar_paquetes_recibidos_pagina(
    con, conductor_id: str, cursor: str | None = None,
    limite: int | None = None,
) -> dict:
    """Lista una página de envíos recibidos con orden total y cursor estable."""
    cantidad = limitar_pagina(limite)
    posicion = decodificar_cursor(cursor)
    consulta = """SELECT p.*, COALESCE(v.es_demo, 0) AS es_demo
                  FROM paquetes p JOIN viajes v ON v.id = p.viaje_id
                  WHERE v.conductor_id = ? AND p.estado != 'cancelado'"""
    parametros = [conductor_id]
    if posicion is not None:
        creado, paquete_id = posicion
        # La comparación de fila coincide con el orden del índice compuesto
        # y permite saltar directamente a la posición de la página anterior.
        consulta += " AND (p.creado, p.id) < (?, ?)"
        parametros.extend((creado, paquete_id))
    consulta += " ORDER BY p.creado DESC, p.id DESC LIMIT ?"
    parametros.append(cantidad + 1)
    filas = con.execute(consulta, parametros).fetchall()
    hay_mas = len(filas) > cantidad
    pagina = filas[:cantidad]
    return {
        "paquetes": [_presentar_paquete(fila) for fila in pagina],
        "siguiente_cursor": codificar_cursor(pagina[-1])
        if hay_mas and pagina else None,
    }


def obtener_paquete_para_conductor(con, paquete_id: str):
    """Obtiene el paquete y el conductor responsable del viaje."""
    return con.execute(
        """SELECT p.*, v.conductor_id, v.estado AS estado_viaje
           FROM paquetes p JOIN viajes v ON v.id = p.viaje_id WHERE p.id = ?""",
        (paquete_id,),
    ).fetchone()


def actualizar_estado(
    con, paquete_id: str, estado: str, estado_actual: str
) -> bool:
    """Aplica una transición solo si el estado previo sigue vigente y la seña está paga."""
    cursor = con.execute(
        """UPDATE paquetes SET estado = ?
           WHERE id = ? AND estado = ? AND estado_pago_sena = 'pagada'
             AND estado != 'cancelado'""",
        (estado, paquete_id, estado_actual),
    )
    if cursor.rowcount == 1 and estado in ("cancelado", "rechazado"):
        registrar_reintegro_paquete_cancelado(con, paquete_id)
    return cursor.rowcount == 1


def listar_paquetes_recibidos_del_conductor(
    conductor_id: str,
) -> list[dict]:
    """Abre una transacción para consultar paquetes recibidos."""
    with conexion() as con:
        return listar_paquetes_recibidos(con, conductor_id)



def listar_pendientes_de_viaje(con, viaje_id: str) -> list[dict]:
    """Consulta los paquetes que todavía pueden cancelarse por cierre de viaje."""
    filas = con.execute(
        """SELECT id, usuario_id FROM paquetes
           WHERE viaje_id = ? AND estado IN ('pendiente_pago', 'pendiente')""",
        (viaje_id,),
    ).fetchall()
    return [dict(fila) for fila in filas]


def cancelar_pendientes_de_viaje(con, viaje_id: str) -> list[dict]:
    """Cancela cada paquete con el mismo bloqueo usado por la confirmación de seña.

    Se vuelve a comprobar su estado después de adquirir el bloqueo: así una
    confirmación concurrente no queda descartada por una lectura anterior.
    """
    # Un viaje cancelado no puede dejar envíos aceptados en un estado operativo
    # imposible de completar. Se conservan los terminales y la trazabilidad del pago.
    candidatos = con.execute(
        """SELECT id FROM paquetes
           WHERE viaje_id = ?
             AND estado NOT IN ('cancelado', 'rechazado', 'completado', 'entregado')
           ORDER BY id""",
        (viaje_id,),
    ).fetchall()
    cancelados = []
    for candidato in candidatos:
        paquete_id = candidato["id"]
        bloquear_recurso(con, f"paquete:{paquete_id}")
        actualizado = con.execute(
            """UPDATE paquetes SET estado = 'cancelado'
               WHERE id = ? AND viaje_id = ?
                 AND estado NOT IN ('cancelado', 'rechazado', 'completado', 'entregado')""",
            (paquete_id, viaje_id),
        )
        if actualizado.rowcount == 1:
            paquete = con.execute(
                """SELECT id, usuario_id, estado_pago_sena, pago_sena_id,
                          sena_seguridad_centavos, sena_seguridad, moneda_sena_codigo
                   FROM paquetes WHERE id = ?""",
                (paquete_id,),
            ).fetchone()
            if paquete:
                if paquete["estado_pago_sena"] == "pagada":
                    if not _registrar_reintegro_sena(
                        con, dict(paquete), "paquete_cancelado",
                    ):
                        raise RuntimeError(
                            "No se pudo encolar el reintegro de un envío; "
                            "se revierte la cancelación del viaje."
                        )
                    _notificar_reintegro_sena_pendiente(
                        con, str(paquete["usuario_id"]), paquete_id,
                    )
                cancelados.append({
                    "id": paquete["id"],
                    "usuario_id": paquete["usuario_id"],
                    "estado_pago_sena": paquete["estado_pago_sena"],
                })
    return cancelados
