# Archivo: backend/modulos/identidad/persistencia/vehiculos.py
"""Persistencia de la flota de vehículos asociada a cada conductor."""
from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

from compartido.persistencia import bloquear_recurso, bloquear_recursos, conexion
from modulos.identidad.persistencia.cuentas import bloquear_cuenta_activa
from modulos.identidad.errores import ErrorIdentidad



def _patente_en_revision(
    con, patente: str, excluir_vehiculo_id: str | None = None,
) -> bool:
    """Indica si existe otro reclamo activo para la misma patente normalizada."""
    sql = (
        "SELECT 1 FROM vehiculos_conductor "
        "WHERE patente = ? AND estado = 'activo'"
    )
    parametros: list[object] = [patente]
    if excluir_vehiculo_id:
        sql += " AND id != ?"
        parametros.append(excluir_vehiculo_id)
    sql += " LIMIT 1"
    return con.execute(sql, parametros).fetchone() is not None


def _exigir_patente_verificada(con, usuario_id: str, vehiculo_id: str) -> None:
    """Rechaza el uso operativo de un vehículo cuya titularidad está en disputa."""
    fila = con.execute(
        """SELECT estado_patente FROM vehiculos_conductor
           WHERE id = ? AND usuario_id = ? AND estado = 'activo'""",
        (vehiculo_id, usuario_id),
    ).fetchone()
    if fila and fila["estado_patente"] == "pendiente_verificacion":
        raise ErrorIdentidad(
            409,
            "La patente está pendiente de verificación y el vehículo no puede publicarse. "
            "Si sos su titular, iniciá una disputa con un ticket de Soporte de tipo 'seguridad' "
            "e incluí el identificador del vehículo y describí la evidencia que acredita tu titularidad. "
            "El registro ya verificado conserva su habilitación mientras se revisa el reclamo.",
        )



def listar_vehiculos(usuario_id: str) -> list[dict]:
    with conexion() as con:
        filas = con.execute(
            """SELECT id, usuario_id, marca_modelo, marca, modelo, version, tipo_vehiculo, asientos_pasajeros, anio,
                      patente, color, foto_vehiculo, estado, estado_patente, es_principal,
                      creado, actualizado, revision
               FROM vehiculos_conductor
               WHERE usuario_id = ?
               ORDER BY CASE WHEN estado = 'activo' THEN 0 ELSE 1 END,
                        es_principal DESC, actualizado DESC, id""",
            (usuario_id,),
        ).fetchall()
    return [dict(fila) for fila in filas]


def obtener_vehiculo(usuario_id: str, vehiculo_id: str) -> dict | None:
    with conexion() as con:
        fila = con.execute(
            """SELECT id, usuario_id, marca_modelo, marca, modelo, version, tipo_vehiculo, asientos_pasajeros, anio,
                      patente, color, foto_vehiculo, estado, es_principal,
                      creado, actualizado, revision
               FROM vehiculos_conductor
               WHERE id = ? AND usuario_id = ?""",
            (vehiculo_id, usuario_id),
        ).fetchone()
    return dict(fila) if fila else None


def crear_vehiculo(usuario_id: str, datos: dict) -> dict:
    ahora = datetime.now(timezone.utc).isoformat()
    vehiculo_id = uuid4().hex
    with conexion() as con:
        bloquear_cuenta_activa(con, usuario_id)
        bloquear_recurso(con, f"vehiculos-conductor:{usuario_id}")
        bloquear_recurso(con, f"patente-vehiculo:{datos['patente']}")
        estado_patente = (
            "pendiente_verificacion"
            if _patente_en_revision(con, datos["patente"])
            else "verificada"
        )
        cantidad = con.execute(
            """SELECT COUNT(*) AS cantidad FROM vehiculos_conductor
               WHERE usuario_id = ? AND estado = 'activo'
                 AND estado_patente = 'verificada'""",
            (usuario_id,),
        ).fetchone()["cantidad"]
        es_principal = 1 if cantidad == 0 and estado_patente == "verificada" else 0
        con.execute(
            """INSERT INTO vehiculos_conductor
               (id, usuario_id, marca_modelo, marca, modelo, version, tipo_vehiculo,
                asientos_pasajeros, anio, patente, color, foto_vehiculo,
                estado, estado_patente, es_principal, creado, actualizado, revision)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'activo', ?, ?, ?, ?, 1)""",
            (
                vehiculo_id, usuario_id, datos["marca_modelo"], datos.get("marca"),
                datos.get("modelo"), datos.get("version"), datos.get("tipo_vehiculo", "auto"),
                datos.get("asientos_pasajeros", 4), datos["anio"], datos["patente"],
                datos.get("color", ""), datos["foto_vehiculo"],
                estado_patente, es_principal, ahora, ahora,
            ),
        )
        fila = con.execute(
            "SELECT * FROM vehiculos_conductor WHERE id = ? AND usuario_id = ?",
            (vehiculo_id, usuario_id),
        ).fetchone()
    return dict(fila)


def actualizar_vehiculo(
    usuario_id: str, vehiculo_id: str, datos: dict, revision: int,
) -> dict:
    ahora = datetime.now(timezone.utc).isoformat()
    with conexion() as con:
        bloquear_cuenta_activa(con, usuario_id)
        bloquear_recurso(con, f"vehiculos-conductor:{usuario_id}")
        bloquear_recurso(con, f"vehiculo-conductor:{vehiculo_id}")
        actual = con.execute(
            """SELECT id, foto_vehiculo, revision, estado, tipo_vehiculo,
                      patente, estado_patente
               FROM vehiculos_conductor WHERE id = ? AND usuario_id = ?""",
            (vehiculo_id, usuario_id),
        ).fetchone()
        if not actual:
            raise ErrorIdentidad(404, "No encontramos ese vehículo en tu cuenta.")
        if actual["estado"] != "activo":
            raise ErrorIdentidad(409, "Este vehículo está dado de baja y no se puede editar.")
        bloquear_recursos(con, [
            f"patente-vehiculo:{actual['patente']}",
            f"patente-vehiculo:{datos['patente']}",
        ])
        # Relee después de adquirir ambos locks de patente: el estado de
        # verificación puede haber cambiado desde la primera lectura.
        actual = con.execute(
            """SELECT id, foto_vehiculo, revision, estado, tipo_vehiculo,
                      patente, estado_patente
               FROM vehiculos_conductor WHERE id = ? AND usuario_id = ?""",
            (vehiculo_id, usuario_id),
        ).fetchone()
        if not actual:
            raise ErrorIdentidad(404, "No encontramos ese vehículo en tu cuenta.")
        if actual["estado"] != "activo":
            raise ErrorIdentidad(409, "Este vehículo está dado de baja y no se puede editar.")
        if actual["revision"] != revision:
            raise ErrorIdentidad(409, "El vehículo cambió desde que lo abriste. Actualizá la lista e intentá de nuevo.")
        hay_otro_reclamo = _patente_en_revision(
            con, datos["patente"], excluir_vehiculo_id=vehiculo_id,
        )
        estado_patente = (
            "pendiente_verificacion"
            if (
                actual["estado_patente"] == "pendiente_verificacion"
                or (datos["patente"] != actual["patente"] and hay_otro_reclamo)
            )
            else "verificada"
        )
        foto = datos.get("foto_vehiculo") or actual["foto_vehiculo"]
        cursor = con.execute(
            """UPDATE vehiculos_conductor
               SET marca_modelo = ?, marca = ?, modelo = ?, version = ?, anio = ?,
                   patente = ?, color = ?, tipo_vehiculo = ?, asientos_pasajeros = ?,
                   foto_vehiculo = ?,
                   estado_patente = ?,
                   es_principal = CASE WHEN ? = 0 THEN 0 ELSE es_principal END,
                   actualizado = ?, revision = revision + 1
               WHERE id = ? AND usuario_id = ? AND revision = ? AND estado = 'activo'""",
            (
                datos["marca_modelo"], datos.get("marca"), datos.get("modelo"),
                datos.get("version"), datos["anio"], datos["patente"],
                datos.get("color", ""), datos.get("tipo_vehiculo") or actual["tipo_vehiculo"],
                datos.get("asientos_pasajeros", 4), foto, estado_patente, 0 if estado_patente == "pendiente_verificacion" else 1,
                ahora, vehiculo_id, usuario_id, revision,
            ),
        )
        if cursor.rowcount != 1:
            raise ErrorIdentidad(409, "El vehículo cambió durante la edición. Actualizá la lista e intentá de nuevo.")
        fila = con.execute(
            "SELECT * FROM vehiculos_conductor WHERE id = ? AND usuario_id = ?",
            (vehiculo_id, usuario_id),
        ).fetchone()
    return dict(fila)


def establecer_vehiculo_principal(usuario_id: str, vehiculo_id: str) -> dict:
    ahora = datetime.now(timezone.utc).isoformat()
    with conexion() as con:
        bloquear_cuenta_activa(con, usuario_id)
        bloquear_recurso(con, f"vehiculos-conductor:{usuario_id}")
        actual = con.execute(
            """SELECT id, estado_patente FROM vehiculos_conductor
               WHERE id = ? AND usuario_id = ? AND estado = 'activo'""",
            (vehiculo_id, usuario_id),
        ).fetchone()
        if actual and actual["estado_patente"] == "pendiente_verificacion":
            raise ErrorIdentidad(
                409,
                "No podés elegir como principal un vehículo con patente pendiente. "
                "Resolvé la disputa con un ticket de Soporte de tipo 'seguridad'.",
            )
        if not actual:
            _exigir_patente_verificada(con, usuario_id, vehiculo_id)
            raise ErrorIdentidad(404, "Solo podés elegir como principal un vehículo activo y verificado de tu cuenta.")
        # La revisión también cambia en el vehículo que deja de ser principal:
        # otra sesión no debe poder guardar una edición sobre una ficha obsoleta.
        con.execute(
            """UPDATE vehiculos_conductor
               SET es_principal = 0, actualizado = ?, revision = revision + 1
               WHERE usuario_id = ? AND estado = 'activo'
                 AND es_principal = 1 AND id != ?""",
            (ahora, usuario_id, vehiculo_id),
        )
        con.execute(
            """UPDATE vehiculos_conductor SET es_principal = 1,
                      actualizado = ?, revision = revision + 1
               WHERE id = ? AND usuario_id = ? AND estado = 'activo'""",
            (ahora, vehiculo_id, usuario_id),
        )
        fila = con.execute(
            "SELECT * FROM vehiculos_conductor WHERE id = ? AND usuario_id = ?",
            (vehiculo_id, usuario_id),
        ).fetchone()
    return dict(fila)


def dar_de_baja_vehiculo(usuario_id: str, vehiculo_id: str) -> dict:
    ahora = datetime.now(timezone.utc).isoformat()
    with conexion() as con:
        bloquear_cuenta_activa(con, usuario_id)
        bloquear_recurso(con, f"vehiculos-conductor:{usuario_id}")
        bloquear_recurso(con, f"vehiculo-conductor:{vehiculo_id}")
        actual = con.execute(
            """SELECT id, es_principal, estado, patente FROM vehiculos_conductor
               WHERE id = ? AND usuario_id = ?""",
            (vehiculo_id, usuario_id),
        ).fetchone()
        if not actual:
            raise ErrorIdentidad(404, "No encontramos ese vehículo en tu cuenta.")
        if actual["estado"] == "baja":
            return {"ok": True, "estado": "baja"}
        bloquear_recurso(con, f"patente-vehiculo:{actual['patente']}")
        viajes_activos = con.execute(
            """SELECT 1 FROM viajes v
               WHERE v.vehiculo_id = ? AND v.conductor_id = ?
                 AND (
                     v.estado IN ('publicado', 'completo')
                     OR EXISTS (
                         SELECT 1 FROM seguimiento_viajes s
                         WHERE s.viaje_id = v.id
                           AND s.iniciado IS NOT NULL
                           AND s.finalizado IS NULL
                     )
                 )
               LIMIT 1""",
            (vehiculo_id, usuario_id),
        ).fetchone()
        if viajes_activos:
            raise ErrorIdentidad(
                409,
                "No podés dar de baja este vehículo mientras tenga viajes publicados o completos. "
                "Cancelá o finalizá esos viajes primero.",
            )
        con.execute(
            """UPDATE vehiculos_conductor
               SET estado = 'baja', es_principal = 0, actualizado = ?,
                   revision = revision + 1
               WHERE id = ? AND usuario_id = ? AND estado = 'activo'""",
            (ahora, vehiculo_id, usuario_id),
        )
        if actual["es_principal"]:
            siguiente = con.execute(
                """SELECT id FROM vehiculos_conductor
                   WHERE usuario_id = ? AND estado = 'activo'
                     AND estado_patente = 'verificada'
                   ORDER BY actualizado DESC, creado ASC, id LIMIT 1""",
                (usuario_id,),
            ).fetchone()
            if siguiente:
                con.execute(
                    """UPDATE vehiculos_conductor SET es_principal = 1,
                              actualizado = ?, revision = revision + 1
                       WHERE id = ? AND usuario_id = ?""",
                    (ahora, siguiente["id"], usuario_id),
                )
    return {"ok": True, "estado": "baja"}


def reactivar_vehiculo(usuario_id: str, vehiculo_id: str) -> dict:
    """Restaura un vehículo en baja sin alterar viajes ni datos históricos."""
    ahora = datetime.now(timezone.utc).isoformat()
    with conexion() as con:
        bloquear_cuenta_activa(con, usuario_id)
        bloquear_recurso(con, f"vehiculos-conductor:{usuario_id}")
        bloquear_recurso(con, f"vehiculo-conductor:{vehiculo_id}")
        actual = con.execute(
            """SELECT id, estado, estado_patente, patente
               FROM vehiculos_conductor WHERE id = ? AND usuario_id = ?""",
            (vehiculo_id, usuario_id),
        ).fetchone()
        if not actual:
            raise ErrorIdentidad(404, "No encontramos ese vehículo en tu cuenta.")
        if actual["estado"] == "activo":
            fila = con.execute(
                "SELECT * FROM vehiculos_conductor WHERE id = ? AND usuario_id = ?",
                (vehiculo_id, usuario_id),
            ).fetchone()
            return dict(fila)
        bloquear_recurso(con, f"patente-vehiculo:{actual['patente']}")
        hay_otro_verificado = con.execute(
            """SELECT 1 FROM vehiculos_conductor
               WHERE patente = ? AND estado = 'activo'
                 AND estado_patente = 'verificada' AND id != ?
               LIMIT 1""",
            (actual["patente"], vehiculo_id),
        ).fetchone() is not None
        estado_patente = (
            "pendiente_verificacion"
            if hay_otro_verificado or actual["estado_patente"] == "pendiente_verificacion"
            else "verificada"
        )
        cantidad = con.execute(
            """SELECT COUNT(*) AS cantidad FROM vehiculos_conductor
               WHERE usuario_id = ? AND estado = 'activo'
                 AND estado_patente = 'verificada'""",
            (usuario_id,),
        ).fetchone()["cantidad"]
        es_principal = 1 if cantidad == 0 and estado_patente == "verificada" else 0
        con.execute(
            """UPDATE vehiculos_conductor
               SET estado = 'activo', estado_patente = ?, es_principal = ?,
                   actualizado = ?, revision = revision + 1
               WHERE id = ? AND usuario_id = ? AND estado = 'baja'""",
            (estado_patente, es_principal, ahora, vehiculo_id, usuario_id),
        )
        fila = con.execute(
            "SELECT * FROM vehiculos_conductor WHERE id = ? AND usuario_id = ?",
            (vehiculo_id, usuario_id),
        ).fetchone()
    return dict(fila)


def listar_fotos_vehiculos(usuario_id: str) -> list[str]:
    """Obtiene fotos actuales e históricas asociadas a la flota del conductor."""
    with conexion() as con:
        filas = con.execute(
            """SELECT foto_vehiculo AS foto FROM vehiculos_conductor
               WHERE usuario_id = ?
               UNION
               SELECT vehiculo_foto_snapshot AS foto FROM viajes
               WHERE conductor_id = ? AND vehiculo_foto_snapshot IS NOT NULL""",
            (usuario_id, usuario_id),
        ).fetchall()
    return list(dict.fromkeys(
        fila["foto"] for fila in filas if isinstance(fila["foto"], str) and fila["foto"]
    ))


def foto_referenciada_en_viajes(foto_vehiculo: str) -> bool:
    """Evita eliminar una foto privada todavía referenciada por snapshots históricos."""
    if not foto_vehiculo:
        return False
    with conexion() as con:
        return con.execute(
            """SELECT 1 FROM viajes
               WHERE vehiculo_foto_snapshot = ?
               LIMIT 1""",
            (foto_vehiculo,),
        ).fetchone() is not None


def obtener_vehiculo_activo_para_publicacion(
    con, usuario_id: str, vehiculo_id: str | None,
) -> dict:
    """Resuelve vehículo propio y activo dentro de la transacción de publicación."""
    if vehiculo_id:
        bloquear_recurso(con, f"vehiculo-conductor:{vehiculo_id}")
        fila = con.execute(
            """SELECT id, marca_modelo, marca, modelo, version, tipo_vehiculo, asientos_pasajeros, anio, patente,
                      color, foto_vehiculo
               FROM vehiculos_conductor
               WHERE id = ? AND usuario_id = ? AND estado = 'activo'
                 AND estado_patente = 'verificada'""",
            (vehiculo_id, usuario_id),
        ).fetchone()
        if not fila:
            _exigir_patente_verificada(con, usuario_id, vehiculo_id)
            raise ErrorIdentidad(409, "El vehículo seleccionado no está disponible en tu cuenta. Actualizá tus vehículos.")
        return dict(fila)
    candidato = con.execute(
        """SELECT id FROM vehiculos_conductor
           WHERE usuario_id = ? AND estado = 'activo'
             AND estado_patente = 'verificada'
           ORDER BY es_principal DESC, actualizado DESC LIMIT 1""",
        (usuario_id,),
    ).fetchone()
    if candidato:
        bloquear_recurso(con, f"vehiculo-conductor:{candidato['id']}")
        fila = con.execute(
            """SELECT id, marca_modelo, marca, modelo, version, tipo_vehiculo, asientos_pasajeros, anio, patente,
                      color, foto_vehiculo
               FROM vehiculos_conductor
               WHERE id = ? AND usuario_id = ? AND estado = 'activo'
                 AND estado_patente = 'verificada'""",
            (candidato["id"], usuario_id),
        ).fetchone()
        if not fila:
            raise ErrorIdentidad(409, "El vehículo dejó de estar disponible. Actualizá la lista e intentá de nuevo.")
        return dict(fila)
    pendiente = con.execute(
        """SELECT 1 FROM vehiculos_conductor
           WHERE usuario_id = ? AND estado = 'activo'
             AND estado_patente = 'pendiente_verificacion'
           LIMIT 1""",
        (usuario_id,),
    ).fetchone()
    if pendiente:
        raise ErrorIdentidad(
            409,
            "Tenés un vehículo con patente pendiente de verificación. "
            "No podés publicar viajes con esa unidad. Iniciá una disputa mediante "
            "un ticket de Soporte de tipo 'seguridad' e indicá qué evidencia de titularidad podés presentar.",
        )
    raise ErrorIdentidad(
        409,
        "No tenés vehículos activos con patente verificada. Asociá uno desde Perfil → Mis vehículos para publicar.",
    )

def tiene_vehiculo_activo_verificado(con, usuario_id: str) -> bool:
    """Comprueba la flota vigente sin consultar la tabla legada de perfiles."""
    return con.execute(
        """SELECT 1 FROM vehiculos_conductor
           WHERE usuario_id = ?
             AND estado = 'activo'
             AND estado_patente = 'verificada'
           LIMIT 1""",
        (usuario_id,),
    ).fetchone() is not None




def listar_conductores_piloto() -> list[dict]:
    """Devuelve solo perfiles públicos de muestra, sin correo, patente ni métricas."""
    with conexion() as con:
        filas = con.execute(
            """SELECT
                   u.google_id AS usuario_id,
                   u.nombre,
                   u.foto,
                   u.ciudad,
                   u.bio,
                   v.marca_modelo,
                   v.anio,
                   v.color,
                   v.tipo_vehiculo,
                   v.foto_vehiculo,
                   v.es_principal
               FROM usuarios u
               JOIN roles_usuario r
                 ON r.usuario_id = u.google_id AND r.rol = 'conductor'
               LEFT JOIN vehiculos_conductor v
                 ON v.usuario_id = u.google_id AND v.estado = 'activo'
               WHERE u.google_id LIKE 'piloto-demo-%'
               ORDER BY u.nombre, v.es_principal DESC, v.actualizado DESC, v.id"""
        ).fetchall()

    conductores: dict[str, dict] = {}
    for fila in filas:
        usuario_id = str(fila["usuario_id"])
        if usuario_id not in conductores:
            conductores[usuario_id] = {
                "id": f"conductor-muestra-{len(conductores) + 1}",
                "nombre": str(fila["nombre"] or "Conductor de muestra"),
                "foto": fila["foto"],
                "ciudad": str(fila["ciudad"] or "Localidad de muestra"),
                "bio": str(fila["bio"] or ""),
                "es_demo": True,
                "vehiculos": [],
            }
        if fila["marca_modelo"]:
            conductores[usuario_id]["vehiculos"].append({
                "marca_modelo": str(fila["marca_modelo"]),
                "anio": int(fila["anio"] or 0),
                "color": str(fila["color"] or ""),
                "tipo_vehiculo": str(fila["tipo_vehiculo"] or "auto"),
                "foto_vehiculo": fila["foto_vehiculo"],
                "es_principal": bool(fila["es_principal"]),
            })
    return list(conductores.values())
