# Archivo: backend/modulos/identidad/casos_uso/oauth.py
"""Casos de uso para crear o recuperar cuentas mediante proveedores externos."""
from __future__ import annotations

from modulos.identidad.errores import ErrorIdentidad
from compartido.persistencia import IntegrityError
from modulos.identidad.persistencia.perfiles import (
    guardar_usuario,
    obtener_usuario,
    correo_usado_por_otra_cuenta,
)
from modulos.identidad.casos_uso.sesiones import normalizar_email
from modulos.identidad.politicas import oauth as politicas


def sincronizar_usuario_google(
    usuario_id: str, email: str, nombre: str, foto: str | None,
    fecha_nacimiento: str | None = None,
) -> tuple[dict, bool]:
    """Fachada compatible del caso de uso de Google."""
    return GestorOAuth().sincronizar_google(
        usuario_id, email, nombre, foto, fecha_nacimiento,
    )

def sincronizar_usuario_apple(
    usuario_id: str, email_reclamado: object, email_verificado: object,
    fecha_nacimiento: str | None = None,
) -> tuple[dict, bool]:
    """Fachada compatible del caso de uso de Apple."""
    return GestorOAuth().sincronizar_apple(
        usuario_id, email_reclamado, email_verificado, fecha_nacimiento,
    )

def _resolver_email_apple(
    email_reclamado: object, email_verificado: object, existente: dict | None,
    normalizar=None, validar_email=None,
) -> str:
    normalizar_correo = normalizar_email if normalizar is None else normalizar
    correo_valido = politicas.correo_apple_valido if validar_email is None else validar_email
    email = normalizar_correo(email_reclamado) if isinstance(email_reclamado, str) else ""
    _validar_correo_verificado(email, email_verificado)
    if not email and existente:
        email = _correo_previo_valido(existente, normalizar_correo, correo_valido)
    if not correo_valido(email):
        raise ErrorIdentidad(422, "Necesitamos un correo electrónico válido para enviarte notificaciones. Apple no devolvió uno; revisá que hayas autorizado compartir tu correo e intentá de nuevo.")
    return email


def _validar_correo_verificado(email: str, verificado: object) -> None:
    valor = str(verificado).strip().lower() if verificado is not None else ""
    # Si Apple entrega un correo en el identity token, la afirmación de
    # verificación debe estar presente y ser positiva. Un claim ausente no
    # equivale a un correo verificado.
    if email and valor not in {"true", "1"}:
        raise ErrorIdentidad(
            422,
            "Apple no confirmó tu correo. Volvé a iniciar sesión con Apple "
            "y autorizá el uso de tu correo electrónico.",
        )


def _correo_previo_valido(existente: dict, normalizar=None, validar_email=None) -> str:
    normalizar_correo = normalizar_email if normalizar is None else normalizar
    correo_valido = politicas.correo_apple_valido if validar_email is None else validar_email
    correo = normalizar_correo(str(existente.get("email") or ""))
    return correo if correo_valido(correo) else ""


def _guardar_usuario_apple(usuario: dict, guardar=None) -> None:
    persistir = guardar_usuario if guardar is None else guardar
    try:
        persistir(usuario)
    except IntegrityError:
        raise ErrorIdentidad(409, "El correo de Apple ya está asociado a otra cuenta. No fusionamos cuentas automáticamente. Iniciá sesión con el proveedor que ya utilizabas o contactá soporte si perdiste el acceso.")

class GestorOAuth:
    """Controlador de sincronización de identidad con proveedores externos."""

    def __init__(
        self, consultar_usuario=None, guardar_usuario_local=None,
        normalizar_correo=None, politica_oauth=None,
        correo_ya_vinculado=None,
    ):
        self._consultar_usuario = consultar_usuario or obtener_usuario
        self._guardar_usuario = guardar_usuario_local or guardar_usuario
        self._normalizar_correo = normalizar_correo or normalizar_email
        self._politicas = politica_oauth or politicas
        self._correo_ya_vinculado = correo_ya_vinculado or correo_usado_por_otra_cuenta

    def sincronizar_google(
        self, usuario_id: str, email: str, nombre: str, foto: str | None,
        fecha_nacimiento: str | None = None,
    ) -> tuple[dict, bool]:
        existente = self._consultar_usuario(usuario_id)
        self._validar_fecha_existente(existente, fecha_nacimiento)
        self._exigir_correo_disponible(email, usuario_id, proveedor="Google")
        self._exigir_fecha_nueva_cuenta(existente, fecha_nacimiento, "Google")
        usuario = self._politicas.usuario_google(
            usuario_id, email, nombre, foto, existente, fecha_nacimiento,
        )
        try:
            self._guardar_usuario(usuario)
        except IntegrityError as error:
            raise ErrorIdentidad(
                409,
                "Ese correo ya está vinculado a otra cuenta. No fusionamos cuentas automáticamente. "
                "Iniciá sesión con el proveedor que ya utilizabas; si perdiste el acceso, "
                "contactá soporte para verificar la titularidad antes de recuperar o vincular la cuenta.",
            ) from error
        return self._consultar_usuario(usuario_id), existente is None

    def _exigir_correo_disponible(self, email: str, usuario_id: str, proveedor: str) -> None:
        correo_normalizado = self._normalizar_correo(email)
        if self._correo_ya_vinculado(correo_normalizado, usuario_id):
            raise ErrorIdentidad(
                409,
                f"Ese correo ya está vinculado a otra cuenta. No se puede asociar mediante {proveedor}.",
            )

    def _exigir_fecha_nueva_cuenta(
        self, existente: dict | None, fecha_nacimiento: str | None, proveedor: str,
    ) -> None:
        """Exige edad solo al crear una identidad; nunca al recuperar una cuenta."""
        if existente is None and not fecha_nacimiento:
            raise ErrorIdentidad(
                428,
                f"Antes de crear tu cuenta con {proveedor}, necesitamos confirmar tu edad.",
            )

    def _validar_fecha_existente(self, existente: dict | None, fecha_nacimiento: str | None) -> None:
        """Impide cambiar la fecha ya declarada para eludir el control de edad."""
        if existente and existente.get("fecha_nacimiento") and fecha_nacimiento:
            if existente["fecha_nacimiento"] != fecha_nacimiento:
                raise ErrorIdentidad(
                    401, "La fecha de nacimiento no coincide con los datos de tu cuenta.",
                )

    def sincronizar_apple(
        self, usuario_id: str, email_reclamado: object, email_verificado: object,
        fecha_nacimiento: str | None = None,
    ) -> tuple[dict, bool]:
        existente = self._consultar_usuario(usuario_id)
        self._validar_fecha_existente(existente, fecha_nacimiento)
        email = _resolver_email_apple(
            email_reclamado, email_verificado, existente,
            self._normalizar_correo, self._politicas.correo_apple_valido,
        )
        self._exigir_correo_disponible(email, usuario_id, proveedor="Apple")
        self._exigir_fecha_nueva_cuenta(existente, fecha_nacimiento, "Apple")
        usuario = self._politicas.usuario_apple(
            usuario_id, email, existente, fecha_nacimiento,
        )
        _guardar_usuario_apple(usuario, self._guardar_usuario)
        return self._consultar_usuario(usuario_id), existente is None
