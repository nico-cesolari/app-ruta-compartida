# Archivo: backend/modulos/identidad/persistencia/sesiones.py
"""Persistencia de sesiones refresh con rotación y detección de reutilización."""
from __future__ import annotations

import base64
import hashlib
import hmac
import os
import secrets
import time
import uuid

from compartido.persistencia import bloquear_recurso, conexion
from modulos.identidad.errores import ErrorIdentidad
from modulos.identidad.persistencia.cuentas import bloquear_cuenta_activa
from modulos.identidad.configuracion import JWT_SECRET

DURACION_REFRESH_SEGUNDOS = 60 * 60 * 24 * 30
VENTANA_GRACIA_REFRESH_SEGUNDOS = 10


def crear_refresh_token(usuario_id: str, token_version: int) -> str:
    """Crea una familia de sesión y devuelve el secreto que solo conserva el cliente."""
    ahora = int(time.time())
    token = secrets.token_urlsafe(48)
    with conexion() as con:
        try:
            bloquear_cuenta_activa(con, usuario_id)
        except ErrorIdentidad as error:
            raise ErrorIdentidad(
                401, "No se puede iniciar una sesión para una cuenta eliminada.",
            ) from error
        usuario = _obtener_usuario(con, usuario_id)
        if not usuario or int(usuario["token_version"]) != int(token_version):
            raise ErrorIdentidad(
                401, "La cuenta cambió durante el inicio de sesión. Volvé a ingresar.",
            )
        con.execute(
            "DELETE FROM sesiones_refresh WHERE expira_en < ?",
            (ahora - DURACION_REFRESH_SEGUNDOS,),
        )
        _insertar_token(
            con, uuid.uuid4().hex, usuario_id, token, token_version,
            ahora, ahora + DURACION_REFRESH_SEGUNDOS,
        )
    return token


def rotar_refresh_token(token_actual: str):
    """Rota un refresh y reentrega el mismo sucesor durante una breve gracia."""
    ahora = int(time.time())
    hashes = _hashes_token_compatibles(token_actual)
    hash_actual = hashes[0]
    with conexion() as con:
        # Primero resolvemos la cuenta sin bloquear; luego tomamos cuenta ->
        # refresh-token y volvemos a leer para serializar con su eliminación.
        previa = con.execute(
            "SELECT familia_id, usuario_id FROM sesiones_refresh WHERE token_hash IN (?, ?)",
            hashes,
        ).fetchone()
        if previa is None:
            return None
        try:
            bloquear_cuenta_activa(con, str(previa["usuario_id"]))
        except ErrorIdentidad:
            _revocar_familia(con, str(previa["familia_id"]), ahora)
            return None
        bloquear_recurso(con, f"refresh-token:{hash_actual}")
        fila = con.execute(
            "SELECT * FROM sesiones_refresh WHERE token_hash IN (?, ?)",
            hashes,
        ).fetchone()
        if fila is None or fila["usuario_id"] != previa["usuario_id"]:
            return None
        if int(fila["expira_en"]) <= ahora:
            _revocar_familia(con, fila["familia_id"], ahora)
            return None

        usuario = _obtener_usuario(con, fila["usuario_id"])
        if not usuario or int(usuario["token_version"]) != int(fila["token_version"]):
            _revocar_familia(con, fila["familia_id"], ahora)
            return None

        if fila["revocado_en"] is not None:
            # El cliente puede repetir la petición original si perdió la primera
            # respuesta HTTP. Solo se permite devolver el mismo sucesor, dentro
            # de la gracia y mientras ese sucesor siga siendo el único activo.
            rotacion_en = fila["rotacion_en"]
            gracia_hasta = fila["gracia_hasta"]
            hash_sucesor = fila["token_reemplazo_hash"]
            if (
                rotacion_en is not None
                and gracia_hasta is not None
                and hash_sucesor
                and ahora <= int(gracia_hasta)
            ):
                token_reentregado = _token_reemplazo_gracia(
                    token_actual, int(rotacion_en),
                )
                if hmac.compare_digest(_hash_token(token_reentregado), str(hash_sucesor)):
                    sucesor = con.execute(
                        """SELECT revocado_en, expira_en, token_version
                           FROM sesiones_refresh
                           WHERE familia_id = ? AND token_hash = ?""",
                        (fila["familia_id"], hash_sucesor),
                    ).fetchone()
                    if (
                        sucesor
                        and sucesor["revocado_en"] is None
                        and int(sucesor["expira_en"]) > ahora
                        and int(sucesor["token_version"]) == int(fila["token_version"])
                    ):
                        return usuario, token_reentregado

            # Fuera de la gracia (o si el sucesor ya no está activo) es reuso.
            _revocar_familia(con, fila["familia_id"], ahora)
            return None

        token_nuevo = _token_reemplazo_gracia(token_actual, ahora)
        hash_sucesor = _hash_token(token_nuevo)
        consumido = con.execute(
            """UPDATE sesiones_refresh
               SET revocado_en = ?, rotacion_en = ?, gracia_hasta = ?,
                   token_reemplazo_hash = ?
               WHERE id = ? AND revocado_en IS NULL AND expira_en > ?""",
            (
                ahora, ahora, ahora + VENTANA_GRACIA_REFRESH_SEGUNDOS,
                hash_sucesor, fila["id"], ahora,
            ),
        )
        if consumido.rowcount != 1:
            _revocar_familia(con, fila["familia_id"], ahora)
            return None

        _insertar_token(
            con, fila["familia_id"], fila["usuario_id"], token_nuevo,
            int(fila["token_version"]), ahora, int(fila["expira_en"]),
        )
    return usuario, token_nuevo


def revocar_refresh_token(token: str) -> bool:
    """Revoca una familia cuando el dispositivo cierra sesión sin un access token válido."""
    hashes = _hashes_token_compatibles(token)
    hash_token = hashes[0]
    ahora = int(time.time())
    with conexion() as con:
        bloquear_recurso(con, f"refresh-token:{hash_token}")
        fila = con.execute(
            "SELECT familia_id FROM sesiones_refresh WHERE token_hash IN (?, ?)",
            hashes,
        ).fetchone()
        if fila is None:
            return False
        _revocar_familia(con, fila["familia_id"], ahora)
    return True


def revocar_todas_las_sesiones(usuario_id: str) -> None:
    """Revoca todas las familias refresh asociadas a una cuenta."""
    ahora = int(time.time())
    with conexion() as con:
        con.execute(
            """UPDATE sesiones_refresh SET revocado_en = ?
               WHERE usuario_id = ? AND revocado_en IS NULL""",
            (ahora, usuario_id),
        )


def _insertar_token(
    con, familia_id: str, usuario_id: str, token: str,
    token_version: int, creado_en: int, expira_en: int,
) -> None:
    """Guarda únicamente el HMAC del secreto refresh."""
    con.execute(
        """INSERT INTO sesiones_refresh
           (id, familia_id, usuario_id, token_hash, token_version,
            creado_en, expira_en, revocado_en)
           VALUES (?, ?, ?, ?, ?, ?, ?, NULL)""",
        (
            uuid.uuid4().hex, familia_id, usuario_id, _hash_token(token),
            token_version, creado_en, expira_en,
        ),
    )


def _obtener_usuario(con, usuario_id: str):
    fila = con.execute(
        "SELECT * FROM usuarios WHERE google_id = ? AND eliminada_en IS NULL",
        (usuario_id,),
    ).fetchone()
    return dict(fila) if fila else None


def _revocar_familia(con, familia_id: str, ahora: int) -> None:
    """Cierra todos los tokens emitidos durante una misma sesión de dispositivo."""
    con.execute(
        """UPDATE sesiones_refresh SET revocado_en = ?
           WHERE familia_id = ? AND revocado_en IS NULL""",
        (ahora, familia_id),
    )


def _hash_token(token: str) -> str:
    """Protege nuevos refresh tokens con una clave HMAC dedicada K1."""
    secreto = (os.getenv("REFRESH_TOKEN_HASH_KEY_K1") or "").strip() or JWT_SECRET
    mensaje = b"ruta-compartida-refresh:k1:" + token.encode("utf-8")
    digest = hmac.new(secreto.encode("utf-8"), mensaje, hashlib.sha256).hexdigest()
    return "k1:" + digest


def _hash_token_legado(token: str) -> str:
    """Calcula el hash de los refresh tokens emitidos con JWT_SECRET."""
    mensaje = b"ruta-compartida-refresh:" + token.encode("utf-8")
    return hmac.new(JWT_SECRET.encode("utf-8"), mensaje, hashlib.sha256).hexdigest()


def _hashes_token_compatibles(token: str) -> tuple[str, str]:
    """Busca el hash K1 y el hash heredado para permitir rotación sin logout masivo."""
    actual = _hash_token(token)
    legado = _hash_token_legado(token)
    return actual, legado



def _token_reemplazo_gracia(token_actual: str, rotacion_en: int) -> str:
    """Deriva el mismo sucesor sin persistir nunca el token en claro."""
    secreto = (os.getenv("REFRESH_TOKEN_HASH_KEY_K1") or "").strip() or JWT_SECRET
    mensaje = (
        b"ruta-compartida-refresh-grace:k1:"
        + token_actual.encode("utf-8")
        + b":"
        + str(rotacion_en).encode("ascii")
    )
    digest = hmac.new(secreto.encode("utf-8"), mensaje, hashlib.sha512).digest()
    return base64.urlsafe_b64encode(digest).decode("ascii").rstrip("=")
