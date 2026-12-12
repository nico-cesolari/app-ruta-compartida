# Archivo: backend/modulos/identidad/persistencia/perfiles.py
"""Persistencia de cuentas y perfiles públicos de Identidad."""
from __future__ import annotations

import sqlite3
from datetime import datetime, timezone

from compartido.persistencia import conexion, IntegrityError, bloquear_recurso
from modulos.identidad.persistencia.cuentas import bloquear_cuenta_activa
from . import roles
from modulos.identidad.cifrado_correo import fila_con_correo_legible, indice_correo, preparar_correo

CAMPOS_PERFIL = ("nombre", "telefono", "ciudad", "bio", "foto", "fecha_nacimiento")
_SIN_CONTROL_FOTO = object()
_SIN_CONTROL_REVISION = object()


class ConflictoPerfilConductor(Exception):
    """La foto o los datos del vehículo cambiaron durante una edición concurrente."""



def guardar_usuario(usuario: dict) -> None:
    correo_cifrado, correo_hash = preparar_correo(usuario["email"])
    with conexion() as con:
        cursor = con.execute(
            """INSERT INTO usuarios
               (google_id, email, email_hash, nombre, foto, fecha_nacimiento, creado)
               VALUES (:google_id, :email, :email_hash, :nombre, :foto, :fecha_nacimiento, :creado)
               ON CONFLICT(google_id) DO UPDATE SET
                 email = excluded.email, email_hash = excluded.email_hash,
                 nombre = excluded.nombre, foto = excluded.foto,
                 fecha_nacimiento = COALESCE(usuarios.fecha_nacimiento, excluded.fecha_nacimiento)
               WHERE usuarios.eliminada_en IS NULL""",
            {
                **usuario,
                "fecha_nacimiento": usuario.get("fecha_nacimiento"),
                "email": correo_cifrado,
                "email_hash": correo_hash,
                "creado": usuario.get("creado") or datetime.now(timezone.utc).isoformat(),
            },
        )
        if cursor.rowcount == 0:
            raise IntegrityError("La cuenta fue eliminada y requiere asistencia para reactivarse.")
        roles.asegurar_pasajero(con, usuario["google_id"])


def guardar_perfil_conductor(
    perfil: dict,
    foto_anterior=_SIN_CONTROL_FOTO,
    revision_anterior=_SIN_CONTROL_REVISION,
) -> dict:
    """Guarda el vehículo mediante comparación e incremento atómicos de revisión."""
    with conexion() as con:
        bloquear_cuenta_activa(con, perfil['usuario_id'])
        bloquear_recurso(con, f"perfil-conductor:{perfil['usuario_id']}")
        if revision_anterior is not _SIN_CONTROL_REVISION:
            fila_actual = con.execute(
                "SELECT revision FROM perfiles_conductor WHERE usuario_id = ?",
                (perfil["usuario_id"],),
            ).fetchone()
            revision_actual = fila_actual["revision"] if fila_actual else None
            if revision_actual != revision_anterior:
                raise ConflictoPerfilConductor(
                    "El vehículo fue modificado por otra operación."
                )
        elif foto_anterior is not _SIN_CONTROL_FOTO:
            # Compatibilidad temporal con llamadas anteriores al control por revisión.
            fila_actual = con.execute(
                "SELECT foto_vehiculo FROM perfiles_conductor WHERE usuario_id = ?",
                (perfil["usuario_id"],),
            ).fetchone()
            foto_actual = fila_actual["foto_vehiculo"] if fila_actual else None
            if foto_actual != foto_anterior:
                raise ConflictoPerfilConductor(
                    "El vehículo fue modificado por otra operación."
                )
        _guardar_perfil_conductor(con, perfil)
        fila = con.execute(
            """SELECT usuario_id, marca_modelo, marca, modelo, version, anio, patente, color,
                      foto_vehiculo, creado, actualizado, revision
               FROM perfiles_conductor WHERE usuario_id = ?""",
            (perfil["usuario_id"],),
        ).fetchone()
    return dict(fila)


def _guardar_perfil_conductor(con, perfil: dict) -> None:
    con.execute(
        """INSERT INTO perfiles_conductor
           (usuario_id, marca_modelo, marca, modelo, version, anio, patente, color,
            foto_vehiculo, creado, actualizado)
           VALUES (:usuario_id, :marca_modelo, :marca, :modelo, :version, :anio,
                   :patente, :color, :foto_vehiculo, :creado, :actualizado)
           ON CONFLICT(usuario_id) DO UPDATE SET
             marca_modelo = excluded.marca_modelo,
             marca = excluded.marca, modelo = excluded.modelo, version = excluded.version,
             anio = excluded.anio, patente = excluded.patente, color = excluded.color,
             foto_vehiculo = excluded.foto_vehiculo, actualizado = excluded.actualizado,
             revision = perfiles_conductor.revision + 1""",
        {
            **perfil,
            "marca": perfil.get("marca"),
            "modelo": perfil.get("modelo"),
            "version": perfil.get("version"),
        },
    )


def existe_perfil_conductor(con, usuario_id: str) -> bool:
    """Comprueba el perfil del vehículo sin abrir una segunda conexión."""
    return con.execute(
        "SELECT 1 FROM perfiles_conductor WHERE usuario_id = ?",
        (usuario_id,),
    ).fetchone() is not None


def obtener_perfil_conductor(usuario_id: str) -> dict | None:
    with conexion() as con:
        fila = con.execute(
            """SELECT usuario_id, marca_modelo, marca, modelo, version, anio, patente, color,
                      foto_vehiculo, creado, actualizado, revision
               FROM perfiles_conductor WHERE usuario_id = ?""",
            (usuario_id,),
        ).fetchone()
    return dict(fila) if fila else None


def obtener_usuario_para_autenticacion(google_id: str) -> dict | None:
    """Carga solo la identidad necesaria para autorizar requests y WebSockets."""
    with conexion() as con:
        fila = con.execute(
            """SELECT google_id, nombre, token_version
               FROM usuarios
               WHERE google_id = ? AND eliminada_en IS NULL""",
            (google_id,),
        ).fetchone()
    return fila_con_correo_legible(dict(fila)) if fila else None


def obtener_usuario(google_id: str) -> dict | None:
    with conexion() as con:
        fila = con.execute("SELECT * FROM usuarios WHERE google_id = ? AND eliminada_en IS NULL", (google_id,)).fetchone()
    return fila_con_correo_legible(dict(fila)) if fila else None


def correo_en_uso(con, email: str) -> bool:
    return con.execute(
        "SELECT 1 FROM usuarios WHERE email_hash = ? AND eliminada_en IS NULL LIMIT 1",
        (indice_correo(email),),
    ).fetchone() is not None


def correo_usado_por_otra_cuenta(email: str, usuario_id: str) -> bool:
    """Comprueba si otra cuenta activa ya reclama el mismo correo normalizado."""
    correo_hash = indice_correo(email)
    if not correo_hash:
        return False
    with conexion() as con:
        return con.execute(
            """SELECT 1 FROM usuarios
               WHERE email_hash = ? AND google_id != ?
                 AND eliminada_en IS NULL
               LIMIT 1""",
            (correo_hash, usuario_id),
        ).fetchone() is not None


def correo_ya_registrado(email: str) -> bool:
    with conexion() as con:
        return correo_en_uso(con, email)


def actualizar_perfil(google_id: str, cambios: dict) -> dict | None:
    campos = {clave: valor for clave, valor in cambios.items() if clave in CAMPOS_PERFIL}
    with conexion() as con:
        bloquear_cuenta_activa(con, google_id)
        if campos:
            _actualizar_campos_perfil(con, google_id, campos)
        fila = con.execute(
            "SELECT * FROM usuarios WHERE google_id = ? AND eliminada_en IS NULL",
            (google_id,),
        ).fetchone()
    return fila_con_correo_legible(dict(fila)) if fila else None


def _actualizar_campos_perfil(con, google_id: str, campos: dict) -> None:
    asignaciones = ", ".join(f"{clave} = :{clave}" for clave in campos)
    if "nombre" in campos:
        asignaciones += ", nombre_confirmado = 1"
    con.execute(
        f"UPDATE usuarios SET {asignaciones} WHERE google_id = :google_id AND eliminada_en IS NULL",
        {**campos, "google_id": google_id},
    )


def incrementar_version_token(usuario_id: str) -> bool:
    """Revoca todas las sesiones existentes de una cuenta autenticada."""
    with conexion() as con:
        cursor = con.execute(
            "UPDATE usuarios SET token_version = token_version + 1 WHERE google_id = ?",
            (usuario_id,),
        )
    return cursor.rowcount == 1
