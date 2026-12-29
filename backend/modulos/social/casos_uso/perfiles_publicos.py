# Archivo: backend/modulos/social/casos_uso/perfiles_publicos.py
"""Caso de uso que compone la vista pública y sus políticas de acceso."""
from __future__ import annotations

import sqlite3
from datetime import date
from typing import Any

from compartido.persistencia import conexion
from modulos.social.persistencia import perfiles_publicos as repositorio
from modulos.viajes.api import ahora_iso
from modulos.identidad.api import presentar_foto_id
from modulos.mochileros.catalogo import buscar_destino


class ErrorPerfilPublico(Exception):
    """Error de acceso o existencia al consultar un perfil público."""

    def __init__(self, codigo: int, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje


class GestorPerfilesPublicos:
    """Controlador de consulta pública con política de visibilidad aplicada."""

    def __init__(
        self, abrir_conexion=None, repositorio_perfiles=None,
        reloj=None, fecha_actual=None, presentar_foto=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_perfiles or repositorio
        self._reloj = reloj or ahora_iso
        self._fecha_actual = fecha_actual or (lambda: date.today().isoformat())
        self._presentar_foto = presentar_foto or presentar_foto_id

    def consultar(self, usuario_id: str, usuario: dict[str, Any]) -> dict[str, Any]:
        actual, objetivo = _normalizar_identificadores(usuario_id, usuario)
        with self._abrir_conexion() as con:
            persona = self._repositorio.obtener_persona(con, objetivo)
            _validar_acceso(
                con, actual, objetivo, persona, self._repositorio, self._reloj,
            )
            datos = _datos_conductor(
                con, objetivo, self._repositorio, self._fecha_actual,
            )
            datos["mochilero"] = _datos_mochilero(con, actual, objetivo)
        return _presentar_perfil(objetivo, persona, datos, self._presentar_foto)


def obtener_perfil_publico(
    usuario_id: str, usuario: dict[str, Any],
) -> dict[str, Any]:
    """Fachada compatible del caso de uso de perfil público."""
    return GestorPerfilesPublicos().consultar(usuario_id, usuario)


def _normalizar_identificadores(usuario_id: str, usuario: dict[str, Any]):
    actual = str(usuario.get("google_id") or "").strip()
    objetivo = str(usuario_id or "").strip()
    if not objetivo:
        raise ErrorPerfilPublico(422, "El usuario solicitado no es válido.")
    return actual, objetivo


def _validar_acceso(
    con, actual: str, objetivo: str, persona, destino=None, reloj=None,
) -> None:
    origen = repositorio if destino is None else destino
    ahora = ahora_iso if reloj is None else reloj
    if not persona:
        raise ErrorPerfilPublico(404, "No encontramos ese perfil.")
    if actual != objetivo:
        _exigir_visibilidad(con, actual, objetivo, origen, ahora)


def _exigir_visibilidad(con, actual: str, objetivo: str, origen, ahora) -> None:
    if origen.tiene_bloqueo(con, actual, objetivo):
        raise ErrorPerfilPublico(
            403, "No podés ver este perfil porque hay un bloqueo entre las cuentas."
        )
    tiene_viajes = origen.tiene_viajes_publicados(con, objetivo, ahora())
    if tiene_viajes or origen.comparte_actividad(con, actual, objetivo):
        return
    raise ErrorPerfilPublico(
        403,
        "Solo podés ver perfiles de personas con quienes compartís un viaje, "
        "una reserva o un chat, o que tengan viajes publicados.",
    )


def _datos_mochilero(con, actual: str, objetivo: str) -> dict[str, Any] | None:
    """Devuelve solo datos viajeros publicados voluntariamente por su titular."""
    try:
        perfil = con.execute(
            """SELECT activo, mostrar_insignia, mostrar_destinos_visitados, visibilidad
               FROM mochileros_perfiles WHERE usuario_id = ?""",
            (objetivo,),
        ).fetchone()
    except sqlite3.OperationalError:
        # Una base previa a la migración no debe romper la consulta del perfil público.
        return None
    if not perfil or not bool(perfil["activo"]):
        return None

    if actual != objetivo:
        visibilidad = str(perfil["visibilidad"] or "privado")
        if visibilidad == "privado":
            return None
        if visibilidad == "amigos":
            primero, segundo = sorted((actual, objetivo))
            try:
                amistad = con.execute(
                    """SELECT 1 FROM amistades
                       WHERE usuario_1_id = ? AND usuario_2_id = ?
                         AND estado = 'aceptada' LIMIT 1""",
                    (primero, segundo),
                ).fetchone()
            except sqlite3.OperationalError:
                return None
            if not amistad:
                return None

    destinos: list[dict[str, Any]] = []
    if bool(perfil["mostrar_destinos_visitados"]):
        try:
            visitas = con.execute(
                """SELECT destino_id, confirmado_en
                   FROM mochileros_destinos_visitados
                   WHERE usuario_id = ? ORDER BY confirmado_en DESC""",
                (objetivo,),
            ).fetchall()
        except sqlite3.OperationalError:
            visitas = []
        for visita in visitas:
            destino = buscar_destino(str(visita["destino_id"]))
            if not destino:
                continue
            destinos.append({
                "id": str(destino["id"]),
                "nombre": str(destino["nombre"]),
                "localidad": str(destino["localidad"]),
                "provincia": str(destino["provincia"]),
            })

    insignia_visible = bool(perfil["mostrar_insignia"])
    if not insignia_visible and not destinos:
        return None
    return {
        "insignia_visible": insignia_visible,
        "destinos_visitados": destinos,
    }


def _datos_conductor(
    con, usuario_id: str, destino=None, fecha_actual=None,
) -> dict[str, Any]:
    origen = repositorio if destino is None else destino
    hoy = date.today().isoformat() if fecha_actual is None else fecha_actual()
    es_conductor = "conductor" in origen.obtener_roles(con, usuario_id)
    datos = {"es_conductor": es_conductor, "licencia": False, "viajes": 0}
    if not es_conductor:
        return datos
    obtener_inicio = getattr(origen, "obtener_inicio_conductor", None)
    datos["conductor_desde"] = obtener_inicio(con, usuario_id) if obtener_inicio else None
    referencial = getattr(origen, "inicio_conductor_es_referencial", None)
    datos["conductor_desde_referencial"] = bool(referencial(con, usuario_id)) if referencial else False
    datos["licencia"] = origen.conductor_verificado(con, usuario_id, hoy)
    datos["viajes"] = origen.contar_viajes_finalizados(con, usuario_id)
    datos["valoracion"] = origen.obtener_valoracion(con, usuario_id)
    datos["resenas"] = origen.listar_resenas(con, usuario_id)
    datos["vehiculo"] = origen.obtener_vehiculo(con, usuario_id)
    return datos


def _presentar_resenas(filas) -> list[dict[str, Any]]:
    return [
        {
            "comentario": str(fila["comentario"] or ""),
            "puntaje": int(fila["puntaje"]),
            "fecha": fila["creado"],
            "nombre": fila["autor_nombre"] or "Usuario",
        }
        for fila in filas
    ]


def _presentar_vehiculo(fila, presentar_foto=None) -> dict[str, Any] | None:
    if not fila:
        return None
    presentar = presentar_foto_id if presentar_foto is None else presentar_foto
    return {
        "marca_modelo": fila["marca_modelo"],
        "marca": fila["marca"],
        "modelo": fila["modelo"],
        "version": fila["version"],
        "anio": fila["anio"],
        "color": fila["color"],
        "foto_vehiculo": presentar(fila["foto_vehiculo"]),
    }


def _presentar_valoracion(agregado):
    if not agregado:
        return None, 0
    total = int(agregado["total"] or 0)
    promedio = agregado["promedio"]
    return (round(float(promedio), 2) if promedio is not None else None), total


def _presentar_perfil(
    objetivo: str, persona, datos, presentar_foto=None,
) -> dict[str, Any]:
    foto = presentar_foto_id if presentar_foto is None else presentar_foto
    promedio, cantidad = _presentar_valoracion(datos.get("valoracion"))
    return {
        "usuario_id": objetivo, "nombre": persona["nombre"] or "Usuario",
        "foto": foto(persona["foto"]), "ciudad": persona["ciudad"], "bio": persona["bio"],
        "miembro_desde": persona["creado"], "es_conductor": datos["es_conductor"],
        "conductor_desde": datos.get("conductor_desde"),
        "conductor_desde_referencial": datos.get("conductor_desde_referencial", False),
        "conductor_verificado": datos["licencia"], "viajes_finalizados": datos["viajes"],
        "valoracion_promedio": promedio, "cantidad_calificaciones": cantidad,
        "resenas": _presentar_resenas(datos.get("resenas", [])),
        "vehiculo": _presentar_vehiculo(datos.get("vehiculo"), foto),
        "mochilero": datos.get("mochilero"),
    }
