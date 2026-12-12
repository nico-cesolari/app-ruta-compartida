# Archivo: backend/modulos/identidad/persistencia/registros.py
"""Persistencia de altas locales y verificaciones pendientes por correo."""
from __future__ import annotations

from datetime import datetime, timezone

from compartido.fechas import epoch_a_iso_utc
from compartido.persistencia import IntegrityError, conexion
from . import roles
from . import perfiles
from . import credenciales
from modulos.identidad.cifrado_correo import fila_con_correo_legible, indice_correo, preparar_correo


def crear_registro_pendiente(registro: dict) -> None:
    with conexion() as con:
        _exigir_correo_disponible(con, registro["email"])
        _guardar_registro_pendiente(con, registro)


def _exigir_correo_disponible(con, email: str) -> None:
    if perfiles.correo_en_uso(con, email):
        raise IntegrityError("email duplicado")


def _guardar_registro_pendiente(con, registro: dict) -> None:
    correo_cifrado, correo_hash = preparar_correo(registro["email"])
    valores = {**registro, "email": correo_cifrado, "email_hash": correo_hash}
    valores.setdefault("creado_iso", epoch_a_iso_utc(valores["creado"]))
    con.execute(
        """INSERT INTO registros_pendientes
           (email, email_hash, google_id, nombre, foto, salt, hash, codigo_hash,
            expira, intentos, reenvios, creado, creado_iso, fecha_nacimiento)
           VALUES (:email, :email_hash, :google_id, :nombre, :foto, :salt, :hash,
                   :codigo_hash, :expira, :intentos, :reenvios, :creado, :creado_iso,
                   :fecha_nacimiento)
           ON CONFLICT(email_hash) DO UPDATE SET
             email = excluded.email, google_id = excluded.google_id,
             nombre = excluded.nombre, foto = excluded.foto,
             salt = excluded.salt, hash = excluded.hash, codigo_hash = excluded.codigo_hash,
             expira = excluded.expira, intentos = 0, reenvios = 0,
             creado = excluded.creado, creado_iso = excluded.creado_iso,
             fecha_nacimiento = excluded.fecha_nacimiento""",
        valores,
    )


def obtener_registro_pendiente(email: str) -> dict | None:
    with conexion() as con:
        fila = con.execute(
            "SELECT * FROM registros_pendientes WHERE email_hash = ?",
            (indice_correo(email),),
        ).fetchone()
    return fila_con_correo_legible(dict(fila)) if fila else None


def actualizar_codigo_registro(
    email: str, codigo_hash: str, expira: int, incrementar_reenvios: bool = False
) -> None:
    with conexion() as con:
        con.execute(
            """UPDATE registros_pendientes SET codigo_hash = ?, expira = ?, intentos = 0,
               reenvios = reenvios + ? WHERE email_hash = ?""",
            (codigo_hash, expira, int(incrementar_reenvios), indice_correo(email)),
        )


def sumar_intento_registro(email: str) -> int:
    with conexion() as con:
        return _sumar_intento(con, email)


def _sumar_intento(con, email: str) -> int:
    correo_hash = indice_correo(email)
    con.execute("UPDATE registros_pendientes SET intentos = intentos + 1 WHERE email_hash = ?", (correo_hash,))
    fila = con.execute("SELECT intentos FROM registros_pendientes WHERE email_hash = ?", (correo_hash,)).fetchone()
    intentos = int(fila["intentos"]) if fila else 5
    if intentos >= 5:
        con.execute("DELETE FROM registros_pendientes WHERE email_hash = ?", (correo_hash,))
    return intentos


def eliminar_registro_pendiente(email: str) -> None:
    with conexion() as con:
        con.execute("DELETE FROM registros_pendientes WHERE email_hash = ?", (indice_correo(email),))


def finalizar_registro_pendiente(email: str) -> dict:
    with conexion() as con:
        registro = _obtener_registro_confirmable(con, email)
        _crear_cuenta_confirmada(con, registro)
        con.execute("DELETE FROM registros_pendientes WHERE email_hash = ?", (indice_correo(email),))
        fila = con.execute("SELECT * FROM usuarios WHERE google_id = ?", (registro["google_id"],)).fetchone()
    return fila_con_correo_legible(dict(fila))


def _obtener_registro_confirmable(con, email: str) -> dict:
    fila = con.execute(
        "SELECT * FROM registros_pendientes WHERE email_hash = ?",
        (indice_correo(email),),
    ).fetchone()
    if not fila:
        raise IntegrityError("registro pendiente inexistente")
    _exigir_correo_disponible(con, email)
    return fila_con_correo_legible(dict(fila))


def _crear_cuenta_confirmada(con, registro: dict) -> None:
    _insertar_usuario(con, registro)
    credenciales.insertar_credencial(
        con, registro["email"], registro["google_id"],
        registro["salt"], registro["hash"],
    )
    roles.asegurar_pasajero(con, registro["google_id"])


def _insertar_usuario(con, usuario: dict) -> None:
    """Inserta una cuenta sin verificar el nombre, reutilizada por ambas altas."""
    correo_cifrado, correo_hash = preparar_correo(usuario["email"])
    creado = usuario.get("creado") or datetime.now(timezone.utc).isoformat()
    con.execute(
        """INSERT INTO usuarios
           (google_id, email, email_hash, nombre, foto, fecha_nacimiento, nombre_confirmado, creado)
           VALUES (?, ?, ?, ?, ?, ?, 0, ?)""",
        (
            usuario["google_id"], correo_cifrado, correo_hash,
            usuario["nombre"], usuario.get("foto"), usuario.get("fecha_nacimiento"), creado,
        ),
    )


def crear_cuenta_local(usuario: dict, salt: bytes, hash_: bytes) -> None:
    with conexion() as con:
        _exigir_correo_disponible(con, usuario["email"])
        _insertar_usuario(con, usuario)
        credenciales.insertar_credencial(
            con, usuario["email"], usuario["google_id"], salt, hash_,
        )
        roles.asegurar_pasajero(con, usuario["google_id"])


