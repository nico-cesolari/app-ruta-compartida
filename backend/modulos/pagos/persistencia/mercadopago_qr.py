# Archivo: backend/modulos/pagos/persistencia/mercadopago_qr.py
"""Persistencia de OAuth y órdenes QR por asiento."""
from __future__ import annotations

from compartido.persistencia import bloquear_recurso, conexion


def guardar_estado_oauth(
    usuario_id: str, state_hash: str, verifier_cifrado: str,
    creado_en: int, expira_en: int,
) -> None:
    with conexion() as con:
        bloquear_recurso(con, f"mercadopago-oauth:{usuario_id}")
        con.execute(
            """INSERT INTO mercadopago_oauth_estados
               (state_hash, usuario_id, verifier_cifrado, creado_en, expira_en)
               VALUES (?, ?, ?, ?, ?)""",
            (state_hash, usuario_id, verifier_cifrado, creado_en, expira_en),
        )


def consumir_estado_oauth(state_hash: str, ahora: int) -> dict | None:
    """Consume una sola vez un state vigente y vinculado a una cuenta."""
    with conexion() as con:
        bloquear_recurso(con, f"mercadopago-state:{state_hash}")
        fila = con.execute(
            """SELECT state_hash, usuario_id, verifier_cifrado, expira_en,
                      consumido_en
               FROM mercadopago_oauth_estados WHERE state_hash = ?""",
            (state_hash,),
        ).fetchone()
        if not fila or fila["consumido_en"] is not None or int(fila["expira_en"]) < ahora:
            return None
        cursor = con.execute(
            """UPDATE mercadopago_oauth_estados SET consumido_en = ?
               WHERE state_hash = ? AND consumido_en IS NULL AND expira_en >= ?""",
            (ahora, state_hash, ahora),
        )
        if cursor.rowcount != 1:
            return None
        return dict(fila)


def guardar_cuenta(
    usuario_id: str, usuario_mp_id: str, access_token_cifrado: str,
    refresh_token_cifrado: str, expira_en: int, scope: str | None, ahora_iso: str,
) -> None:
    with conexion() as con:
        bloquear_recurso(con, f"mercadopago-cuenta:{usuario_id}")
        con.execute(
            """INSERT INTO mercadopago_cuentas
               (usuario_id, usuario_mp_id, access_token_cifrado,
                refresh_token_cifrado, expira_en, scope, conectado_en, actualizado_en)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(usuario_id) DO UPDATE SET
                 usuario_mp_id = excluded.usuario_mp_id,
                 access_token_cifrado = excluded.access_token_cifrado,
                 refresh_token_cifrado = excluded.refresh_token_cifrado,
                 expira_en = excluded.expira_en,
                 scope = excluded.scope,
                 actualizado_en = excluded.actualizado_en""",
            (
                usuario_id, usuario_mp_id, access_token_cifrado,
                refresh_token_cifrado, expira_en, scope, ahora_iso, ahora_iso,
            ),
        )


def obtener_cuenta(usuario_id: str) -> dict | None:
    with conexion() as con:
        fila = con.execute(
            """SELECT usuario_id, usuario_mp_id, access_token_cifrado,
                      refresh_token_cifrado, expira_en, scope, conectado_en,
                      actualizado_en
               FROM mercadopago_cuentas WHERE usuario_id = ?""",
            (usuario_id,),
        ).fetchone()
    return dict(fila) if fila else None


def actualizar_tokens(
    usuario_id: str, access_token_cifrado: str, refresh_token_cifrado: str,
    expira_en: int, ahora_iso: str, *,
    refresh_token_cifrado_esperado: str | None = None,
) -> bool:
    with conexion() as con:
        bloquear_recurso(con, f"mercadopago-cuenta:{usuario_id}")
        condicion = " AND refresh_token_cifrado = ?" if refresh_token_cifrado_esperado is not None else ""
        parametros = (
            access_token_cifrado, refresh_token_cifrado, expira_en,
            ahora_iso, usuario_id,
        ) + ((refresh_token_cifrado_esperado,) if refresh_token_cifrado_esperado is not None else ())
        cursor = con.execute(
            """UPDATE mercadopago_cuentas
               SET access_token_cifrado = ?, refresh_token_cifrado = ?,
                   expira_en = ?, actualizado_en = ?
               WHERE usuario_id = ?""" + condicion,
            parametros,
        )
        return cursor.rowcount == 1


def desconectar_cuenta(usuario_id: str) -> bool:
    with conexion() as con:
        bloquear_recurso(con, f"mercadopago-cuenta:{usuario_id}")
        cursor = con.execute(
            "DELETE FROM mercadopago_cuentas WHERE usuario_id = ?",
            (usuario_id,),
        )
        return cursor.rowcount == 1


def reservar_solicitud_qr(
    datos: dict,
    ahora: int,
    duracion_lease: int = 45,
) -> tuple[dict, bool]:
    """Reserva idempotentemente un QR para el asiento; True indica nueva creación."""
    clave = f"qr-cobro:{datos['solicitud_id']}:{datos['asiento_numero']}"
    with conexion() as con:
        bloquear_recurso(con, clave)
        existente = con.execute(
            """SELECT * FROM pagos_qr_viaje
               WHERE solicitud_id = ? AND asiento_numero = ?
                 AND estado IN ('creando', 'pendiente')
               ORDER BY creado_en DESC LIMIT 1""",
            (datos["solicitud_id"], datos["asiento_numero"]),
        ).fetchone()
        if existente:
            fila = dict(existente)
            if (
                fila["estado"] == "pendiente"
                and fila.get("qr_data")
                and int(fila.get("expira_en") or 0) > ahora
            ):
                return fila, False
            if fila["estado"] == "pendiente":
                # Un QR vencido no se recicla: el siguiente intento recibe otro ID,
                # referencia externa y clave de idempotencia.
                con.execute(
                    """UPDATE pagos_qr_viaje SET estado = 'vencido',
                       actualizado_en = ?, lease_hasta = 0 WHERE id = ?""",
                    (datos["actualizado_en"], fila["id"]),
                )
                existente = None
            elif (
                fila["estado"] == "creando"
                and int(fila.get("lease_hasta") or 0) > ahora
            ):
                return fila, False
            elif fila["estado"] == "creando":
                # El POST anterior pudo llegar al proveedor aunque el cliente haya agotado tiempo.
                # Repetimos la misma clave de idempotencia y la misma referencia externa.
                con.execute(
                    """UPDATE pagos_qr_viaje
                       SET lease_hasta = ?, actualizado_en = ?
                       WHERE id = ?""",
                    (ahora + duracion_lease, datos["actualizado_en"], fila["id"]),
                )
                fila["lease_hasta"] = ahora + duracion_lease
                return fila, True

        con.execute(
            """INSERT INTO pagos_qr_viaje
               (id, referencia_externa, clave_idempotencia, viaje_id, solicitud_id,
                pasajero_id, conductor_id, asiento_numero, importe_centavos,
                moneda_codigo, estado, lease_hasta, creado_en, actualizado_en)
               VALUES (:id, :referencia_externa, :clave_idempotencia, :viaje_id,
                :solicitud_id, :pasajero_id, :conductor_id, :asiento_numero,
                :importe_centavos, :moneda_codigo, 'creando', :lease_hasta,
                :creado_en, :actualizado_en)""",
            {
                **datos,
                "lease_hasta": ahora + duracion_lease,
            },
        )
        return {**datos, "estado": "creando", "lease_hasta": ahora + duracion_lease}, True


def guardar_orden_qr(
    pago_id: str, orden_id: str, qr_data: str, expira_en: int,
    estado_proveedor: str, ahora_iso: str,
) -> bool:
    with conexion() as con:
        bloquear_recurso(con, f"qr-pago:{pago_id}")
        cursor = con.execute(
            """UPDATE pagos_qr_viaje
               SET orden_id = ?, qr_data = ?, expira_en = ?, estado = 'pendiente',
                   estado_proveedor = ?, lease_hasta = 0, actualizado_en = ?
               WHERE id = ? AND estado = 'creando'""",
            (orden_id, qr_data, expira_en, estado_proveedor, ahora_iso, pago_id),
        )
        return cursor.rowcount == 1


def actualizar_estado_qr(
    pago_id: str, estado: str, estado_proveedor: str | None, ahora_iso: str,
) -> None:
    with conexion() as con:
        bloquear_recurso(con, f"qr-pago:{pago_id}")
        con.execute(
            """UPDATE pagos_qr_viaje
               SET estado = ?, estado_proveedor = ?, actualizado_en = ?
               WHERE id = ?""",
            (estado, estado_proveedor, ahora_iso, pago_id),
        )


def obtener_solicitud_qr(pago_id: str) -> dict | None:
    with conexion() as con:
        fila = con.execute(
            "SELECT * FROM pagos_qr_viaje WHERE id = ?", (pago_id,),
        ).fetchone()
    return dict(fila) if fila else None


def obtener_solicitud_qr_por_orden(orden_id: str) -> dict | None:
    with conexion() as con:
        fila = con.execute(
            "SELECT * FROM pagos_qr_viaje WHERE orden_id = ?", (orden_id,),
        ).fetchone()
    return dict(fila) if fila else None


def marcar_pago_qr_confirmado(
    con, pago_id: str, confirmacion_id: str, ahora_iso: str,
) -> None:
    con.execute(
        """UPDATE pagos_qr_viaje
           SET estado = 'pagado', confirmacion_id = ?, pagado_en = ?,
               actualizado_en = ?, lease_hasta = 0
           WHERE id = ?""",
        (confirmacion_id, ahora_iso, ahora_iso, pago_id),
    )


def listar_solicitudes_qr_viaje(viaje_id: str) -> list[dict]:
    with conexion() as con:
        filas = con.execute(
            """SELECT id, solicitud_id, pasajero_id, asiento_numero,
                      importe_centavos, moneda_codigo, estado, orden_id,
                      expira_en, creado_en, pagado_en, estado_proveedor, qr_data
               FROM pagos_qr_viaje WHERE viaje_id = ?
               ORDER BY creado_en DESC, id DESC""",
            (viaje_id,),
        ).fetchall()
    return [dict(fila) for fila in filas]
