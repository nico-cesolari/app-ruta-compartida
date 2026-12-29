# Archivo: backend/modulos/viajes/casos_uso/solicitudes_viaje.py
"""Casos de uso para solicitudes de viaje publicadas por pasajeros."""
from __future__ import annotations

import re
import secrets
import unicodedata
import uuid
from datetime import datetime, time, timezone
from typing import Any, Literal
from zoneinfo import ZoneInfo

from compartido.persistencia import bloquear_recurso, conexion
from compartido.fechas import fecha_hora_usuario_a_utc, datetime_a_iso_utc
from modulos.notificaciones.api import notificar
from modulos.viajes.modelos import SolicitudViajeBody

ZONA_HORARIA_LOCAL = ZoneInfo("America/Argentina/Cordoba")


class ErrorSolicitudViaje(Exception):
    """Error de validación o acceso a una solicitud."""

    def __init__(self, mensaje: str, codigo: int = 422):
        super().__init__(mensaje)
        self.codigo = codigo


def _normalizar_fecha_salida(
    valor: str,
    ahora: datetime | None = None,
    hora_salida: str | None = None,
) -> datetime:
    """Interpreta una fecha local con hora opcional y devuelve UTC.

    Sin hora, la alerta se mantiene disponible hasta el final del día local.
    """
    try:
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", valor):
            fecha = datetime.strptime(valor, "%Y-%m-%d").date()
            hora = time.fromisoformat(hora_salida) if hora_salida else time(23, 59, 59)
            fecha_local = datetime.combine(fecha, hora).replace(tzinfo=ZONA_HORARIA_LOCAL)
            fecha_utc = fecha_local.astimezone(timezone.utc)
        else:
            fecha_utc = fecha_hora_usuario_a_utc(valor, zona_naive=ZONA_HORARIA_LOCAL)
    except (TypeError, ValueError) as error:
        raise ErrorSolicitudViaje(
            "La fecha o la hora no tienen un formato válido."
        ) from error

    instante_actual = ahora or datetime.now(timezone.utc)
    if instante_actual.tzinfo is None:
        raise ValueError("El instante actual de comparación debe incluir zona horaria.")
    instante_actual = instante_actual.astimezone(timezone.utc)
    if fecha_utc <= instante_actual:
        raise ErrorSolicitudViaje("La fecha de salida debe ser futura.")
    return fecha_utc


def _codigo_compartir_unico(con) -> str:
    """Genera un código corto, opaco y único para el enlace de una alerta."""
    caracteres = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    for _ in range(12):
        codigo = "".join(secrets.choice(caracteres) for _ in range(8))
        bloquear_recurso(con, f"alerta-codigo-compartir:{codigo}")
        existe = con.execute(
            "SELECT 1 FROM solicitudes_viaje WHERE codigo_compartir = ?",
            (codigo,),
        ).fetchone()
        if existe is None:
            return codigo
    raise RuntimeError("No se pudo generar un código único para la alerta.")


def _normalizar_fragmento_ubicacion(valor: str) -> str:
    """Normaliza una localidad sin depender de mayúsculas ni acentos."""
    texto = unicodedata.normalize("NFKD", str(valor or ""))
    texto = "".join(caracter for caracter in texto if not unicodedata.combining(caracter))
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]+", " ", texto.casefold())).strip()


def _partes_ubicacion(valor: str | None) -> list[str]:
    if not valor:
        return []
    partes = re.split(r"\s*(?:,|;|\||·|–|—)\s*|\s+-\s+", str(valor).strip())
    return [
        clave for parte in partes
        if (clave := _normalizar_fragmento_ubicacion(parte))
    ]


def _nombres_equivalentes(primero: str, segundo: str) -> bool:
    if primero == segundo:
        return True
    corto, largo = sorted((primero, segundo), key=len)
    return len(corto) >= 7 and largo.startswith(corto + " ")


def _coincide_localidad(
    ciudad_conductor: str | None,
    origen: str,
    destino: str,
    ubicacion_evento: str | None = None,
) -> bool:
    """Compara la localidad del perfil con los extremos o la sede del evento.

    Los recorridos se guardan como «localidad, provincia»: se compara la primera
    parte para no notificar a toda una provincia. La sede de un evento suele
    incluir el espacio físico y la localidad al final.
    """
    partes_ciudad = _partes_ubicacion(ciudad_conductor)
    if not partes_ciudad:
        return False
    ciudad = partes_ciudad[0]

    for referencia in (origen, destino):
        partes = _partes_ubicacion(referencia)
        if partes and _nombres_equivalentes(ciudad, partes[0]):
            return True

    partes_evento = _partes_ubicacion(ubicacion_evento)
    if any(_nombres_equivalentes(ciudad, parte) for parte in partes_evento):
        return True
    # Las sedes también suelen escribirse como "Anfiteatro Villa María"
    # sin separadores entre el nombre del lugar y la localidad.
    evento_normalizado = _normalizar_fragmento_ubicacion(ubicacion_evento or "")
    if evento_normalizado and f" {ciudad} " in f" {evento_normalizado} ":
        return True
    return False


class GestorSolicitudesViaje:
    def __init__(self, abrir_conexion=None, reloj=None):
        self._abrir_conexion = abrir_conexion or conexion
        self._reloj = reloj or (lambda: datetime_a_iso_utc(datetime.now(timezone.utc)))

    def crear(self, body: SolicitudViajeBody, usuario: dict[str, Any]) -> dict[str, Any]:
        origen = body.origen.strip()
        destino = body.destino.strip()
        if origen.casefold() == destino.casefold():
            raise ErrorSolicitudViaje("El origen y el destino deben ser diferentes.")

        fecha_utc = _normalizar_fecha_salida(
            body.fecha_salida, hora_salida=body.hora_salida,
        )
        fecha_local = fecha_utc.astimezone(ZONA_HORARIA_LOCAL)
        hora_salida = body.hora_salida
        if hora_salida is None and len(body.fecha_salida.strip()) > 10:
            hora_salida = fecha_local.strftime("%H:%M")

        solicitud_id = uuid.uuid4().hex
        pasajero_id = usuario["google_id"]
        creado = self._reloj()
        with self._abrir_conexion() as con:
            tiene_rol = con.execute(
                "SELECT 1 FROM roles_usuario WHERE usuario_id = ? AND rol = 'pasajero'",
                (pasajero_id,),
            ).fetchone()
            if not tiene_rol:
                raise ErrorSolicitudViaje("Necesitás tener habilitado el rol pasajero para publicar una alerta.")
            evento = None
            if body.evento_id:
                evento = con.execute(
                    """SELECT id, nombre, ubicacion FROM eventos
                       WHERE id = ? AND COALESCE(estado_moderacion, 'aprobado') = 'aprobado'""",
                    (body.evento_id,),
                ).fetchone()
                if evento is None:
                    raise ErrorSolicitudViaje("El evento seleccionado ya no está disponible.", 404)

            evento_id = str(evento["id"]) if evento else None
            evento_nombre = str(evento["nombre"]) if evento else None
            evento_ubicacion = str(evento["ubicacion"]) if evento else None
            codigo_compartir = _codigo_compartir_unico(con)
            con.execute(
                """INSERT INTO solicitudes_viaje
                   (id, pasajero_id, origen, destino, fecha_salida, hora_salida,
                    cantidad_pasajeros, codigo_compartir, creado, origen_latitud, origen_longitud,
                    destino_latitud, destino_longitud, evento_id, evento_nombre, evento_ubicacion)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    solicitud_id, pasajero_id, origen, destino,
                    datetime_a_iso_utc(fecha_utc), hora_salida, body.cantidad_pasajeros,
                    codigo_compartir, creado, body.origen_latitud, body.origen_longitud,
                    body.destino_latitud, body.destino_longitud, evento_id, evento_nombre,
                    evento_ubicacion,
                ),
            )
            conductores = con.execute(
                """SELECT ru.usuario_id, u.ciudad
                   FROM roles_usuario ru
                   JOIN usuarios u ON u.google_id = ru.usuario_id
                   WHERE ru.rol = 'conductor'
                     AND ru.usuario_id <> ?
                     AND u.eliminada_en IS NULL
                     AND u.ciudad IS NOT NULL
                     AND trim(u.ciudad) != ''""",
                (pasajero_id,),
            ).fetchall()
            destinatarios = [
                str(fila["usuario_id"])
                for fila in conductores
                if _coincide_localidad(
                    fila["ciudad"], origen, destino, evento_ubicacion,
                )
            ]
            referencia_evento = f" · {evento_nombre}" if evento_nombre else ""
            horario = f" · {hora_salida}" if hora_salida else ""
            detalle_alerta = (
                f"{origen} → {destino} · {fecha_local.strftime('%d/%m/%Y')}{horario}"
                f"{referencia_evento}"
            )
            for conductor_id in destinatarios:
                notificar(
                    con, conductor_id, "solicitud_viaje",
                    "Nueva alerta de ruta cerca de tu localidad",
                    detalle_alerta,
                    "solicitud_viaje", solicitud_id, enviar_push=True, creado=creado,
                )
        return {
            "id": solicitud_id, "origen": origen, "destino": destino,
            "fecha_salida": datetime_a_iso_utc(fecha_utc), "estado": "activa", "creado": creado,
            "hora_salida": hora_salida, "cantidad_pasajeros": body.cantidad_pasajeros,
            "codigo_compartir": codigo_compartir,
            "evento_id": evento_id, "evento_nombre": evento_nombre,
            "evento_ubicacion": evento_ubicacion,
            "conductores_notificados": len(destinatarios),
        }

    def cancelar(self, alerta_id: str, usuario: dict[str, Any]) -> dict[str, Any]:
        """Cancela una alerta propia y conserva su registro histórico."""
        pasajero_id = str(usuario["google_id"])
        with self._abrir_conexion() as con:
            alerta = con.execute(
                "SELECT id, estado FROM solicitudes_viaje WHERE id = ? AND pasajero_id = ?",
                (alerta_id, pasajero_id),
            ).fetchone()
            if alerta is None:
                raise ErrorSolicitudViaje("No encontramos esa alerta.", 404)
            if alerta["estado"] == "cancelada":
                return {"ok": True, "estado": "cancelada"}
            if alerta["estado"] != "activa":
                raise ErrorSolicitudViaje("Esta alerta ya no se puede cancelar.", 409)
            con.execute(
                "UPDATE solicitudes_viaje SET estado = 'cancelada' WHERE id = ? AND pasajero_id = ?",
                (alerta_id, pasajero_id),
            )
        return {"ok": True, "estado": "cancelada"}

    def retirar_todas(self, usuario: dict[str, Any]) -> dict[str, Any]:
        """Retira las alertas propias sin borrar el historial."""
        pasajero_id = str(usuario["google_id"])
        with self._abrir_conexion() as con:
            tiene_rol = con.execute(
                "SELECT 1 FROM roles_usuario WHERE usuario_id = ? AND rol = 'pasajero'",
                (pasajero_id,),
            ).fetchone()
            if not tiene_rol:
                raise ErrorSolicitudViaje(
                    "Necesitás tener habilitado el rol pasajero para limpiar tus alertas.",
                    codigo=403,
                )
            cursor = con.execute(
                """UPDATE solicitudes_viaje
                   SET estado = 'cancelada'
                   WHERE pasajero_id = ? AND estado = 'activa'""",
                (pasajero_id,),
            )
            retiradas = max(0, int(cursor.rowcount or 0))
        return {"ok": True, "retiradas": retiradas}

    def listar(
        self,
        usuario: dict[str, Any],
        modo: Literal["pasajero", "conductor"] | None = None,
    ) -> dict[str, Any]:
        usuario_id = usuario["google_id"]
        with self._abrir_conexion() as con:
            roles = {
                str(fila["rol"])
                for fila in con.execute(
                    "SELECT rol FROM roles_usuario WHERE usuario_id = ?",
                    (usuario_id,),
                ).fetchall()
            }
            if modo is not None and modo not in {"pasajero", "conductor"}:
                raise ErrorSolicitudViaje("El modo solicitado no es válido.", 422)
            if modo is not None and modo not in roles:
                raise ErrorSolicitudViaje(
                    "No tenés habilitado el rol seleccionado para consultar estas alertas.",
                    403,
                )
            es_conductor = modo == "conductor" if modo is not None else "conductor" in roles
            if es_conductor:
                perfil = con.execute(
                    "SELECT ciudad FROM usuarios WHERE google_id = ? AND eliminada_en IS NULL",
                    (usuario_id,),
                ).fetchone()
                ciudad = perfil["ciudad"] if perfil else None
                if not ciudad or not str(ciudad).strip():
                    return {"solicitudes": []}
                candidatas = con.execute(
                    """SELECT s.id, s.origen, s.destino, s.fecha_salida, s.hora_salida,
                              s.cantidad_pasajeros, s.estado, s.creado,
                              s.evento_id, s.evento_nombre, s.evento_ubicacion,
                              u.nombre AS pasajero_nombre
                       FROM solicitudes_viaje s
                       JOIN usuarios u ON u.google_id = s.pasajero_id
                       WHERE s.estado = 'activa' AND s.fecha_salida >= ?
                       ORDER BY s.fecha_salida ASC, s.id ASC""",
                    (datetime_a_iso_utc(datetime.now(timezone.utc)),),
                ).fetchall()
                # El detalle agrupado debe contener todas las solicitudes activas
                # coincidentes para que el conductor pueda revisar la demanda completa.
                filas = [
                    fila for fila in candidatas
                    if _coincide_localidad(
                        ciudad, fila["origen"], fila["destino"], fila["evento_ubicacion"],
                    )
                ]
            else:
                filas = con.execute(
                    """SELECT id, origen, destino, fecha_salida, hora_salida,
                              cantidad_pasajeros, codigo_compartir, estado, creado,
                              evento_id, evento_nombre, evento_ubicacion,
                              NULL AS pasajero_nombre
                       FROM solicitudes_viaje
                       WHERE pasajero_id = ? AND estado IN ('activa', 'cancelada', 'cerrada')
                       ORDER BY creado DESC, id DESC""",
                    (usuario_id,),
                ).fetchall()
            instante_actual = datetime_a_iso_utc(datetime.now(timezone.utc))
            alertas = []
            for fila in filas:
                item = dict(fila)
                if not es_conductor:
                    if item["estado"] == "activa" and item["fecha_salida"] < instante_actual:
                        # Estado derivado: no se escribe «vencida» porque el CHECK histórico
                        # de SQLite conserva el conjunto de estados original.
                        item["estado"] = "vencida"
                    if not item.get("codigo_compartir"):
                        codigo = _codigo_compartir_unico(con)
                        con.execute(
                            "UPDATE solicitudes_viaje SET codigo_compartir = ? WHERE id = ?",
                            (codigo, item["id"]),
                        )
                        item["codigo_compartir"] = codigo
                alertas.append(item)
        return {
            "solicitudes": alertas,
        }


def crear_solicitud_viaje(body, usuario):
    return GestorSolicitudesViaje().crear(body, usuario)


def listar_solicitudes_viaje(usuario, modo=None):
    return GestorSolicitudesViaje().listar(usuario, modo=modo)
