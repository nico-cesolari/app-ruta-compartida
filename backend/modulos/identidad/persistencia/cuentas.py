# Archivo: backend/modulos/identidad/persistencia/cuentas.py
"""Persistencia de la cuenta principal y datos personales de Identidad."""
from __future__ import annotations

import sqlite3
import uuid
from datetime import datetime, timezone

from compartido.persistencia import IntegrityError, bloquear_recurso
from modulos.identidad.errores import ErrorIdentidad
from modulos.identidad.cifrado_correo import correo_legible, indice_correo, preparar_correo



def bloquear_cuenta_activa(con: sqlite3.Connection, usuario_id: str) -> None:
    """Serializa una escritura con la baja y exige que la cuenta siga activa."""
    bloquear_recurso(con, f"cuenta:{usuario_id}")
    fila = con.execute(
        "SELECT 1 FROM usuarios WHERE google_id = ? AND eliminada_en IS NULL",
        (usuario_id,),
    ).fetchone()
    if not fila:
        raise ErrorIdentidad(404, "La cuenta ya no existe o fue eliminada.")


def obtener_cuenta(con: sqlite3.Connection, usuario_id: str):
    fila = con.execute(
        "SELECT email FROM usuarios WHERE google_id = ? AND eliminada_en IS NULL", (usuario_id,)
    ).fetchone()
    if not fila:
        return None
    return {"email": correo_legible(fila["email"])}


def eliminar_datos_identidad(
    con: sqlite3.Connection, usuario_id: str, correo: str
) -> None:
    con.execute(
        "DELETE FROM identidades_externas WHERE usuario_id = ?",
        (usuario_id,),
    )
    _eliminar_credenciales(con, usuario_id, correo)
    _eliminar_registros_pendientes(con, usuario_id, correo)
    _eliminar_perfil_y_roles(con, usuario_id)
    _anonimizar_cuenta(con, usuario_id)


def _anonimizar_cuenta(con: sqlite3.Connection, usuario_id: str) -> None:
    """Conserva una referencia sin PII para mantener integridad de los libros financieros."""
    email_sintetico = f"eliminado-{uuid.uuid4().hex}@cuentas.invalid"
    email_cifrado, email_hash = preparar_correo(email_sintetico)
    ahora = datetime.now(timezone.utc).isoformat(timespec="microseconds").replace("+00:00", "Z")
    con.execute(
        """UPDATE usuarios SET
               email = ?, email_hash = ?, nombre = 'Cuenta eliminada', foto = NULL,
               telefono = NULL, ciudad = NULL, bio = NULL, fecha_nacimiento = NULL,
               nombre_confirmado = 0, token_version = token_version + 1,
               eliminada_en = ?
           WHERE google_id = ?""",
        (email_cifrado, email_hash, ahora, usuario_id),
    )
    # Al no eliminar la fila padre, se pueden conservar FK de pagos históricos.
    con.execute("DELETE FROM sesiones_refresh WHERE usuario_id = ?", (usuario_id,))


def _eliminar_credenciales(con: sqlite3.Connection, usuario_id: str, correo: str) -> None:
    con.execute("DELETE FROM credenciales WHERE usuario_id = ?", (usuario_id,))
    if correo:
        con.execute(
            "DELETE FROM tokens_recuperacion_contrasena WHERE email_hash = ?",
            (indice_correo(correo),),
        )


def _eliminar_registros_pendientes(
    con: sqlite3.Connection, usuario_id: str, correo: str
) -> None:
    if correo:
        con.execute(
            "DELETE FROM registros_pendientes WHERE email_hash = ? OR google_id = ?",
            (indice_correo(correo), usuario_id),
        )
    else:
        con.execute("DELETE FROM registros_pendientes WHERE google_id = ?", (usuario_id,))


def _eliminar_perfil_y_roles(con: sqlite3.Connection, usuario_id: str) -> None:
    con.execute("DELETE FROM roles_usuario WHERE usuario_id = ?", (usuario_id,))
    con.execute("DELETE FROM licencias_conducir WHERE usuario_id = ?", (usuario_id,))
    con.execute("DELETE FROM perfiles_conductor WHERE usuario_id = ?", (usuario_id,))
    con.execute("DELETE FROM vehiculos_conductor WHERE usuario_id = ?", (usuario_id,))


def eliminar_cuenta(usuario_id: str, email: str | None = None) -> bool:
    from modulos.identidad.servicio_eliminacion_cuenta import eliminar_cuenta as caso_uso
    return caso_uso(usuario_id, email)
