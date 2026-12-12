# Archivo: backend/modulos/viajes/casos_uso/solicitudes_viaje.py
"""Casos de uso para solicitudes de viaje publicadas por pasajeros."""
from __future__ import annotations

import re
import unicodedata
import uuid
from datetime import datetime, time, timedelta, timezone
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
    valor: str, ahora: datetime | None = None,
) -> datetime:
    """Interpreta fechas sin zona como hora de Córdoba y devuelve UTC.

    La API puede ejecutarse en servidores configurados en cualquier zona
    horaria; la zona local del host nunca debe alterar una fecha ingresada
    por el usuario.
    """
    try:
        fecha_utc = fecha_hora_usuario_a_utc(valor, zona_naive=ZONA_HORARIA_LOCAL)
    except (TypeError, ValueError) as error:
        raise ErrorSolicitudViaje(
            "La fecha y hora no tienen un formato válido."
        ) from error

    instante_actual = ahora or datetime.now(timezone.utc)
    if instante_actual.tzinfo is None:
        raise ValueError("El instante actual de comparación debe incluir zona horaria.")
    instante_actual = instante_actual.astimezone(timezone.utc)

    if fecha_utc <= instante_actual:
        raise ErrorSolicitudViaje("La fecha y hora del viaje deben ser futuras.")
    return fecha_utc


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

        fecha_utc = _normalizar_fecha_salida(body.fecha_salida)
        fecha_local = fecha_utc.astimezone(ZONA_HORARIA_LOCAL)

        solicitud_id = uuid.uuid4().hex
        pasajero_id = usuario["google_id"]
        creado = self._reloj()
        with self._abrir_conexion() as con:
            # Serializa el cupo diario por pasajero en ambos motores:
            # advisory lock transaccional en PostgreSQL y BEGIN IMMEDIATE en SQLite.
            bloquear_recurso(con, f"solicitudes-viaje:{pasajero_id}")
            instante_creacion = datetime.fromisoformat(creado.replace('Z', '+00:00'))
            if instante_creacion.tzinfo is None:
                instante_creacion = instante_creacion.replace(tzinfo=timezone.utc)
            dia_creacion = instante_creacion.astimezone(ZONA_HORARIA_LOCAL).date()
            inicio_dia = datetime.combine(dia_creacion, time.min, ZONA_HORARIA_LOCAL)
            fin_dia = datetime.combine(dia_creacion + timedelta(days=1), time.min, ZONA_HORARIA_LOCAL)
            cantidad_hoy = con.execute(
                "SELECT COUNT(*) FROM solicitudes_viaje WHERE pasajero_id = ? AND creado >= ? AND creado < ?",
                (pasajero_id, datetime_a_iso_utc(inicio_dia), datetime_a_iso_utc(fin_dia)),
            ).fetchone()[0]
            if cantidad_hoy >= 3:
                raise ErrorSolicitudViaje(
                    "Alcanzaste el máximo de 3 alertas por día. Podés crear otra mañana.",
                    codigo=429,
                )
            tiene_rol = con.execute(
                "SELECT 1 FROM roles_usuario WHERE usuario_id = ? AND rol = 'pasajero'",
                (pasajero_id,),
            ).fetchone()
            if not tiene_rol:
                raise ErrorSolicitudViaje("Necesitás tener habilitado el rol pasajero para publicar un pedido.")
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
            con.execute(
                """INSERT INTO solicitudes_viaje
                   (id, pasajero_id, origen, destino, fecha_salida, creado,
                    origen_latitud, origen_longitud, destino_latitud, destino_longitud,
                    evento_id, evento_nombre, evento_ubicacion)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    solicitud_id, pasajero_id, origen, destino,
                    datetime_a_iso_utc(fecha_utc), creado,
                    body.origen_latitud, body.origen_longitud,
                    body.destino_latitud, body.destino_longitud,
                    evento_id, evento_nombre, evento_ubicacion,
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
            detalle_alerta = (
                f"{origen} → {destino} · {fecha_local.strftime('%d/%m/%Y %H:%M')}"
                f"{referencia_evento}"
            )
            for conductor_id in destinatarios:
                notificar(
                    con, conductor_id, "solicitud_viaje",
                    "Nuevo pedido cerca de tu localidad",
                    detalle_alerta,
                    "solicitud_viaje", solicitud_id, enviar_push=True, creado=creado,
                )
        return {
            "id": solicitud_id, "origen": origen, "destino": destino,
            "fecha_salida": datetime_a_iso_utc(fecha_utc), "estado": "activa", "creado": creado,
            "evento_id": evento_id, "evento_nombre": evento_nombre,
            "evento_ubicacion": evento_ubicacion,
            "conductores_notificados": len(destinatarios),
        }

    def retirar_todas(self, usuario: dict[str, Any]) -> dict[str, Any]:
        """Retira las alertas propias sin borrar el historial ni liberar el cupo diario."""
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
            # Comparte el mismo bloqueo que la creación para que retirar y publicar
            # no compitan por el límite diario ni dejen estados intermedios.
            bloquear_recurso(con, f"solicitudes-viaje:{pasajero_id}")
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
                    return {"solicitudes": [], "alertas_publicadas_hoy": 0}
                candidatas = con.execute(
                    """SELECT s.id, s.origen, s.destino, s.fecha_salida, s.estado, s.creado,
                              s.evento_id, s.evento_nombre, s.evento_ubicacion,
                              u.nombre AS pasajero_nombre
                       FROM solicitudes_viaje s
                       JOIN usuarios u ON u.google_id = s.pasajero_id
                       WHERE s.estado = 'activa' AND s.fecha_salida >= ?
                       ORDER BY s.fecha_salida ASC, s.id ASC LIMIT 1000""",
                    (datetime_a_iso_utc(datetime.now(timezone.utc)),),
                ).fetchall()
                filas = [
                    fila for fila in candidatas
                    if _coincide_localidad(
                        ciudad, fila["origen"], fila["destino"], fila["evento_ubicacion"],
                    )
                ][:200]
            else:
                filas = con.execute(
                    """SELECT id, origen, destino, fecha_salida, estado, creado,
                              evento_id, evento_nombre, evento_ubicacion,
                              NULL AS pasajero_nombre
                       FROM solicitudes_viaje
                       WHERE pasajero_id = ? AND estado = 'activa'
                       ORDER BY creado DESC, id DESC LIMIT 100""",
                    (usuario_id,),
                ).fetchall()
                instante_actual = datetime.fromisoformat(
                    self._reloj().replace("Z", "+00:00")
                )
                if instante_actual.tzinfo is None:
                    instante_actual = instante_actual.replace(tzinfo=timezone.utc)
                dia_local = instante_actual.astimezone(ZONA_HORARIA_LOCAL).date()
                inicio_dia = datetime.combine(dia_local, time.min, ZONA_HORARIA_LOCAL)
                fin_dia = datetime.combine(dia_local + timedelta(days=1), time.min, ZONA_HORARIA_LOCAL)
                alertas_publicadas_hoy = int(con.execute(
                    """SELECT COUNT(*) FROM solicitudes_viaje
                       WHERE pasajero_id = ? AND creado >= ? AND creado < ?""",
                    (
                        usuario_id,
                        datetime_a_iso_utc(inicio_dia),
                        datetime_a_iso_utc(fin_dia),
                    ),
                ).fetchone()[0])
        if es_conductor:
            alertas_publicadas_hoy = 0
        return {
            "solicitudes": [dict(fila) for fila in filas],
            "alertas_publicadas_hoy": alertas_publicadas_hoy,
        }


def crear_solicitud_viaje(body, usuario):
    return GestorSolicitudesViaje().crear(body, usuario)


def listar_solicitudes_viaje(usuario, modo=None):
    return GestorSolicitudesViaje().listar(usuario, modo=modo)
