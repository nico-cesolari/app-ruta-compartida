# Archivo: backend/modulos/mochileros/casos_uso/gestor.py
"""Reglas de negocio de perfil viajero y acreditación de destinos."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from modulos.mochileros.catalogo import DESTINOS, buscar_destino, distancia_metros

DURACION_MINIMA_SEGUNDOS = 300
INTERVALO_MAXIMO_PULSOS_SEGUNDOS = 45
PRECISION_MAXIMA_METROS = 20.0
ESTILOS_VALIDOS = {"aventura", "tranquilo", "cultural", "naturaleza", "equilibrado"}
VISIBILIDADES_VALIDAS = {"privado", "amigos", "publico"}


class ErrorMochileros(Exception):
    """Error esperado del dominio Mochileros."""

    def __init__(self, codigo: str, mensaje: str, estado_http: int = 422) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje
        self.estado_http = estado_http


def _ahora() -> datetime:
    return datetime.now(timezone.utc)


def _iso(valor: datetime) -> str:
    return valor.astimezone(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def _fecha(valor: str) -> datetime:
    return datetime.fromisoformat(valor.replace("Z", "+00:00")).astimezone(timezone.utc)


def _validar_coordenadas(latitud: float, longitud: float, precision_m: float) -> None:
    if not (-90 <= latitud <= 90 and -180 <= longitud <= 180):
        raise ErrorMochileros("coordenadas_invalidas", "La ubicación recibida no es válida.")
    if precision_m <= 0 or precision_m > PRECISION_MAXIMA_METROS:
        raise ErrorMochileros(
            "precision_insuficiente",
            "Necesitamos una ubicación precisa (20 metros o menos) para acreditar el destino.",
        )


def _validar_presencia(destino: dict[str, Any], latitud: float, longitud: float, precision_m: float) -> None:
    _validar_coordenadas(latitud, longitud, precision_m)
    distancia = distancia_metros(
        latitud,
        longitud,
        float(destino["latitud"]),
        float(destino["longitud"]),
    )
    if distancia > float(destino["radio_m"]):
        raise ErrorMochileros(
            "fuera_del_destino",
            "Estás fuera de la zona de acreditación de este destino.",
        )


class GestorMochileros:
    """Coordina operaciones transaccionales de Mochileros."""

    def __init__(self, abrir_conexion=None, reloj=None, crear_id=None, bloquear=None) -> None:
        if abrir_conexion is None or bloquear is None:
            from compartido.persistencia import bloquear_recurso, conexion
            if abrir_conexion is None:
                abrir_conexion = conexion
            if bloquear is None:
                bloquear = bloquear_recurso
        self._abrir_conexion = abrir_conexion
        self._reloj = reloj or _ahora
        self._crear_id = crear_id or (lambda: uuid.uuid4().hex)
        self._bloquear = bloquear

    def obtener_estado(self, usuario: dict[str, Any]) -> dict[str, Any]:
        usuario_id = usuario["google_id"]
        ahora = _iso(self._reloj())
        with self._abrir_conexion() as con:
            con.execute(
                """INSERT INTO mochileros_perfiles
                   (usuario_id, estilo, descripcion, visibilidad, actualizado)
                   VALUES (?, 'equilibrado', '', 'amigos', ?)
                   ON CONFLICT(usuario_id) DO NOTHING""",
                (usuario_id, ahora),
            )
            perfil = con.execute(
                """SELECT estilo, descripcion, visibilidad, actualizado,
                          activo, mostrar_insignia, mostrar_destinos_visitados
                   FROM mochileros_perfiles WHERE usuario_id = ?""",
                (usuario_id,),
            ).fetchone()
            filas = con.execute(
                """SELECT destino_id, confirmado_en, precision_maxima_m
                   FROM mochileros_destinos_visitados WHERE usuario_id = ?""",
                (usuario_id,),
            ).fetchall()
        visitados = {
            str(fila["destino_id"]): {
                "confirmado_en": fila["confirmado_en"],
                "precision_maxima_m": float(fila["precision_maxima_m"]),
            }
            for fila in filas
        }
        destinos = []
        medallas = []
        for destino in DESTINOS:
            destino_id = str(destino["id"])
            visita = visitados.get(destino_id)
            destinos.append({
                "id": destino_id,
                "nombre": destino["nombre"],
                "localidad": destino["localidad"],
                "provincia": destino["provincia"],
                "visitado": visita is not None,
                "visitado_en": visita["confirmado_en"] if visita else None,
            })
            medallas.append({
                "id": destino["medalla"],
                "nombre": destino["nombre_medalla"],
                "destino_id": destino_id,
                "desbloqueada": visita is not None,
                "desbloqueada_en": visita["confirmado_en"] if visita else None,
            })
        return {
            "perfil": {
                "estilo": perfil["estilo"],
                "descripcion": perfil["descripcion"],
                "visibilidad": perfil["visibilidad"],
                "activo": bool(perfil["activo"]),
                "mostrar_insignia": bool(perfil["mostrar_insignia"]),
                "mostrar_destinos_visitados": bool(perfil["mostrar_destinos_visitados"]),
                "actualizado": perfil["actualizado"],
            },
            "destinos": destinos,
            "medallas": medallas,
            "destinos_visitados": len(visitados),
            "total_destinos": len(DESTINOS),
        }

    def actualizar_perfil(self, body: dict[str, Any], usuario: dict[str, Any]) -> dict[str, Any]:
        estilo = str(body.get("estilo", "equilibrado"))
        descripcion = str(body.get("descripcion", "")).strip()
        visibilidad = str(body.get("visibilidad", "amigos"))
        if estilo not in ESTILOS_VALIDOS:
            raise ErrorMochileros("estilo_invalido", "Elegí un estilo de viaje válido.")
        if visibilidad not in VISIBILIDADES_VALIDAS:
            raise ErrorMochileros("visibilidad_invalida", "Elegí una opción de privacidad válida.")
        if len(descripcion) > 240:
            raise ErrorMochileros("descripcion_extensa", "La descripción admite hasta 240 caracteres.")

        ahora = _iso(self._reloj())
        usuario_id = usuario["google_id"]
        with self._abrir_conexion() as con:
            anterior = con.execute(
                """SELECT activo, mostrar_insignia, mostrar_destinos_visitados
                   FROM mochileros_perfiles WHERE usuario_id = ?""",
                (usuario_id,),
            ).fetchone()

            # Los campos nuevos son opcionales para no resetear preferencias
            # cuando una versión anterior de la app actualiza estilo o descripción.
            activo = body.get("activo")
            mostrar_insignia = body.get("mostrar_insignia")
            mostrar_destinos = body.get("mostrar_destinos_visitados")
            activo = bool(activo) if activo is not None else bool(anterior["activo"]) if anterior else False
            mostrar_insignia = bool(mostrar_insignia) if mostrar_insignia is not None else bool(anterior["mostrar_insignia"]) if anterior else False
            mostrar_destinos = bool(mostrar_destinos) if mostrar_destinos is not None else bool(anterior["mostrar_destinos_visitados"]) if anterior else False

            con.execute(
                """INSERT INTO mochileros_perfiles
                   (usuario_id, estilo, descripcion, visibilidad, actualizado,
                    activo, mostrar_insignia, mostrar_destinos_visitados)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                   ON CONFLICT(usuario_id) DO UPDATE SET
                     estilo = excluded.estilo,
                     descripcion = excluded.descripcion,
                     visibilidad = excluded.visibilidad,
                     actualizado = excluded.actualizado,
                     activo = excluded.activo,
                     mostrar_insignia = excluded.mostrar_insignia,
                     mostrar_destinos_visitados = excluded.mostrar_destinos_visitados""",
                (usuario_id, estilo, descripcion, visibilidad, ahora,
                 int(activo), int(mostrar_insignia), int(mostrar_destinos)),
            )
        return {"ok": True, "perfil": {
            "estilo": estilo,
            "descripcion": descripcion,
            "visibilidad": visibilidad,
            "activo": activo,
            "mostrar_insignia": mostrar_insignia,
            "mostrar_destinos_visitados": mostrar_destinos,
            "actualizado": ahora,
        }}

    def iniciar_visita(self, destino_id: str, body: dict[str, Any], usuario: dict[str, Any]) -> dict[str, Any]:
        destino = buscar_destino(destino_id)
        if destino is None:
            raise ErrorMochileros("destino_inexistente", "Ese destino no está en el catálogo.", 404)
        latitud = float(body["latitud"])
        longitud = float(body["longitud"])
        precision = float(body["precision_m"])
        _validar_presencia(destino, latitud, longitud, precision)
        usuario_id = usuario["google_id"]
        ahora_dt = self._reloj()
        ahora = _iso(ahora_dt)
        with self._abrir_conexion() as con:
            self._bloquear(con, f"mochileros-visita:{usuario_id}:{destino_id}")
            visitado = con.execute(
                """SELECT confirmado_en FROM mochileros_destinos_visitados
                   WHERE usuario_id = ? AND destino_id = ?""",
                (usuario_id, destino_id),
            ).fetchone()
            if visitado:
                return {"estado": "visitado", "confirmado_en": visitado["confirmado_en"]}
            activa = con.execute(
                """SELECT id, ultimo_pulso_en FROM mochileros_sesiones_visita
                   WHERE usuario_id = ? AND destino_id = ? AND estado = 'activa'
                   ORDER BY iniciada_en DESC LIMIT 1""",
                (usuario_id, destino_id),
            ).fetchone()
            if activa:
                ultima = _fecha(str(activa["ultimo_pulso_en"]))
                if (ahora_dt - ultima).total_seconds() <= INTERVALO_MAXIMO_PULSOS_SEGUNDOS:
                    return {"estado": "en_progreso", "sesion_id": activa["id"], "segundos_requeridos": DURACION_MINIMA_SEGUNDOS}
                con.execute(
                    "UPDATE mochileros_sesiones_visita SET estado = 'expirada' WHERE id = ?",
                    (activa["id"],),
                )
            sesion_id = self._crear_id()
            con.execute(
                """INSERT INTO mochileros_sesiones_visita
                   (id, usuario_id, destino_id, iniciada_en, ultimo_pulso_en, estado)
                   VALUES (?, ?, ?, ?, ?, 'activa')""",
                (sesion_id, usuario_id, destino_id, ahora, ahora),
            )
        return {"estado": "en_progreso", "sesion_id": sesion_id, "segundos_requeridos": DURACION_MINIMA_SEGUNDOS}

    def registrar_pulso(self, destino_id: str, body: dict[str, Any], usuario: dict[str, Any]) -> dict[str, Any]:
        destino = buscar_destino(destino_id)
        if destino is None:
            raise ErrorMochileros("destino_inexistente", "Ese destino no está en el catálogo.", 404)
        latitud = float(body["latitud"])
        longitud = float(body["longitud"])
        precision = float(body["precision_m"])
        _validar_presencia(destino, latitud, longitud, precision)
        usuario_id = usuario["google_id"]
        ahora_dt = self._reloj()
        ahora = _iso(ahora_dt)
        interrupcion = False
        respuesta_en_progreso = None
        visita = None
        with self._abrir_conexion() as con:
            self._bloquear(con, f"mochileros-visita:{usuario_id}:{destino_id}")
            sesion = con.execute(
                """SELECT id, iniciada_en, ultimo_pulso_en
                   FROM mochileros_sesiones_visita
                   WHERE usuario_id = ? AND destino_id = ? AND estado = 'activa'
                   ORDER BY iniciada_en DESC LIMIT 1""",
                (usuario_id, destino_id),
            ).fetchone()
            if sesion is None:
                raise ErrorMochileros("seguimiento_no_iniciado", "Iniciá el seguimiento para este destino.", 409)
            segundos_sin_pulso = (ahora_dt - _fecha(str(sesion["ultimo_pulso_en"]))).total_seconds()
            if segundos_sin_pulso < 0 or segundos_sin_pulso > INTERVALO_MAXIMO_PULSOS_SEGUNDOS:
                con.execute(
                    "UPDATE mochileros_sesiones_visita SET estado = 'expirada' WHERE id = ?",
                    (sesion["id"],),
                )
                interrupcion = True
            else:
                con.execute(
                    """UPDATE mochileros_sesiones_visita
                       SET ultimo_pulso_en = ?
                       WHERE id = ? AND estado = 'activa'""",
                    (ahora, sesion["id"]),
                )
                segundos_acumulados = (ahora_dt - _fecha(str(sesion["iniciada_en"]))).total_seconds()
                if segundos_acumulados < DURACION_MINIMA_SEGUNDOS:
                    respuesta_en_progreso = {
                        "estado": "en_progreso",
                        "segundos_transcurridos": max(0, int(segundos_acumulados)),
                        "segundos_restantes": max(0, int(DURACION_MINIMA_SEGUNDOS - segundos_acumulados)),
                    }
                else:
                    con.execute(
                        """INSERT INTO mochileros_destinos_visitados
                           (usuario_id, destino_id, confirmado_en, precision_maxima_m)
                           VALUES (?, ?, ?, ?)
                           ON CONFLICT(usuario_id, destino_id) DO NOTHING""",
                        (usuario_id, destino_id, ahora, precision),
                    )
                    con.execute(
                        "UPDATE mochileros_sesiones_visita SET estado = 'confirmada' WHERE id = ?",
                        (sesion["id"],),
                    )
                    visita = con.execute(
                        """SELECT confirmado_en FROM mochileros_destinos_visitados
                           WHERE usuario_id = ? AND destino_id = ?""",
                        (usuario_id, destino_id),
                    ).fetchone()
        if interrupcion:
            raise ErrorMochileros(
                "seguimiento_interrumpido",
                "El seguimiento se interrumpió. Volvé a iniciarlo con la app abierta.",
                409,
            )
        if respuesta_en_progreso is not None:
            return respuesta_en_progreso
        return {"estado": "visitado", "destino_id": destino_id, "confirmado_en": visita["confirmado_en"]}

    def cancelar_visita(self, destino_id: str, usuario: dict[str, Any]) -> dict[str, bool]:
        with self._abrir_conexion() as con:
            self._bloquear(con, f"mochileros-visita:{usuario['google_id']}:{destino_id}")
            con.execute(
                """UPDATE mochileros_sesiones_visita SET estado = 'cancelada'
                   WHERE usuario_id = ? AND destino_id = ? AND estado = 'activa'""",
                (usuario["google_id"], destino_id),
            )
        return {"ok": True}


def obtener_gestor() -> GestorMochileros:
    """Construye el gestor de casos de uso."""
    return GestorMochileros()
