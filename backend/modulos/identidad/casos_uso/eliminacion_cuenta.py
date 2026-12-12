# Archivo: backend/modulos/identidad/casos_uso/eliminacion_cuenta.py
"""Coordinación transaccional del borrado de cuenta."""
from __future__ import annotations

from types import SimpleNamespace
from collections.abc import Callable

from compartido.almacenamiento_privado import eliminar_objetos_privados
from compartido.persistencia import bloquear_recurso, conexion
from modulos.identidad.errores import ErrorIdentidad
from modulos.identidad.persistencia import cuentas as repositorio
from modulos.identidad.persistencia import storage_eliminaciones as repositorio_storage
import logging

_LOG = logging.getLogger("ruta.identidad.eliminacion")


def _limpiar_soporte(con, usuario_id: str) -> None:
    """Delega la limpieza de reportes a la API pública de Soporte."""
    from modulos.soporte.api import eliminar_reportes_de_cuenta

    eliminar_reportes_de_cuenta(con, usuario_id)


def _limpiar_notificaciones(con, usuario_id: str) -> None:
    """Delega la limpieza de referencias a la API pública de Notificaciones."""
    from modulos.notificaciones.api import eliminar_referencias_de_cuenta

    eliminar_referencias_de_cuenta(con, usuario_id)


def _limpiar_mensajeria(con, usuario_id: str) -> None:
    """Delega la limpieza de conversaciones a la API pública de Mensajería."""
    from modulos.mensajeria.api import eliminar_datos_de_cuenta

    eliminar_datos_de_cuenta(con, usuario_id)


def _obtener_objetos_chat(con, usuario_id: str) -> list[str]:
    """Recopila claves privadas antes de borrar las filas que las referencian."""
    from modulos.mensajeria.api import obtener_objetos_de_cuenta

    return obtener_objetos_de_cuenta(con, usuario_id)


def _limpiar_social(con, usuario_id: str) -> None:
    """Delega la limpieza social a la API pública de Social."""
    from modulos.social.api import eliminar_datos_de_cuenta

    eliminar_datos_de_cuenta(con, usuario_id)


def _limpiar_pagos(con, usuario_id: str) -> None:
    """Delega la limpieza financiera a la API pública de Pagos."""
    from modulos.pagos.api import eliminar_datos_de_cuenta

    eliminar_datos_de_cuenta(con, usuario_id)


def _limpiar_viajes(con, usuario_id: str) -> None:
    """Delega la limpieza de viajes a la API pública de Viajes."""
    from modulos.viajes.api import eliminar_datos_de_cuenta

    eliminar_datos_de_cuenta(con, usuario_id)


# Puntos de sustitución compatibles para pruebas y composición controlada.
soporte = SimpleNamespace(eliminar_reportes_de_cuenta=_limpiar_soporte)
notificaciones = SimpleNamespace(eliminar_referencias_de_cuenta=_limpiar_notificaciones)
mensajeria = SimpleNamespace(eliminar_datos_de_cuenta=_limpiar_mensajeria)
social = SimpleNamespace(eliminar_datos_de_cuenta=_limpiar_social)
pagos = SimpleNamespace(eliminar_datos_de_cuenta=_limpiar_pagos)
viajes = SimpleNamespace(eliminar_datos_de_cuenta=_limpiar_viajes)


def _encolar_objetos_storage(con, rutas: list[str]) -> int:
    """Registra borrados de Storage dentro de la transacción del borrado de cuenta."""
    return repositorio_storage.encolar_objetos(con, rutas)


def eliminar_cuenta(
    usuario_id: str, email: str | None = None,
    objetos_adicionales: list[str] | Callable[[object, str], list[str]] | None = None,
) -> bool:
    """Fachada compatible del caso de uso transversal de eliminación."""
    return GestorEliminacionCuenta().ejecutar(
        usuario_id, email, objetos_adicionales=objetos_adicionales,
    )


def _exigir_sin_viajes_activos(con, usuario_id: str) -> None:
    """Impide borrar una cuenta mientras ofrezca viajes futuros o tenga seguimiento abierto."""
    # Un viaje publicado/completo sigue activo hasta su cancelación o finalización,
    # aunque su fecha/hora de salida ya haya pasado.
    activos = con.execute(
        """SELECT id FROM viajes
           WHERE conductor_id = ? AND estado IN ('publicado', 'completo')""",
        (usuario_id,),
    ).fetchall()
    seguimiento = con.execute(
        """SELECT viaje_id FROM seguimiento_viajes
           WHERE iniciado IS NOT NULL AND finalizado IS NULL
             AND viaje_id IN (SELECT id FROM viajes WHERE conductor_id = ?)""",
        (usuario_id,),
    ).fetchall()
    if activos or seguimiento:
        raise ErrorIdentidad(
            409,
            "No podés eliminar tu cuenta mientras tengas viajes futuros o un seguimiento en curso. "
            "Cancelá o finalizá esos viajes y volvé a intentarlo.",
        )


def _normalizar_correo(correo_db: str | None, correo_sesion: str | None) -> str:
    return str(correo_db or correo_sesion or "").strip().lower()


def _eliminar_referencias_de_dominios(con, usuario_id: str) -> None:
    """Coordina limpiezas por APIs públicas con la misma conexión de negocio."""
    soporte.eliminar_reportes_de_cuenta(con, usuario_id)
    notificaciones.eliminar_referencias_de_cuenta(con, usuario_id)
    mensajeria.eliminar_datos_de_cuenta(con, usuario_id)
    social.eliminar_datos_de_cuenta(con, usuario_id)
    pagos.eliminar_datos_de_cuenta(con, usuario_id)
    viajes.eliminar_datos_de_cuenta(con, usuario_id)

class GestorEliminacionCuenta:
    """Controlador de purga coordinada de datos en todos los módulos."""

    def __init__(
        self, abrir_conexion=None, repositorio_cuentas=None,
        limpiar_soporte=None, limpiar_notificaciones=None,
        limpiar_mensajeria=None, limpiar_social=None,
        limpiar_pagos=None, limpiar_viajes=None,
        obtener_objetos_chat=None, eliminar_objetos_storage=None,
        encolar_objetos_storage=None,
    ):
        self._abrir_conexion = abrir_conexion or conexion
        self._repositorio = repositorio_cuentas or repositorio
        self._obtener_objetos_chat = obtener_objetos_chat or _obtener_objetos_chat
        self._eliminar_objetos_storage = eliminar_objetos_storage or eliminar_objetos_privados
        self._encolar_objetos_storage = encolar_objetos_storage or _encolar_objetos_storage
        self._limpiezas = (
            limpiar_soporte or soporte.eliminar_reportes_de_cuenta,
            limpiar_notificaciones or notificaciones.eliminar_referencias_de_cuenta,
            limpiar_mensajeria or mensajeria.eliminar_datos_de_cuenta,
            limpiar_social or social.eliminar_datos_de_cuenta,
            limpiar_pagos or pagos.eliminar_datos_de_cuenta,
            limpiar_viajes or viajes.eliminar_datos_de_cuenta,
        )

    def ejecutar(
        self, usuario_id: str, email: str | None = None,
        objetos_adicionales: list[str] | Callable[[object, str], list[str]] | None = None,
    ) -> bool:
        objetos_storage: list[str] = []
        with self._abrir_conexion() as con:
            # Serializa la baja con altas/cambios de la misma cuenta antes
            # de leerla: evita que una operación concurrente recree PII.
            bloquear_recurso(con, f"cuenta:{usuario_id}")
            cuenta = self._repositorio.obtener_cuenta(con, usuario_id)
            if not cuenta:
                return False
            _exigir_sin_viajes_activos(con, usuario_id)
            correo = _normalizar_correo(cuenta["email"], email)
            objetos_chat = self._obtener_objetos_chat(con, usuario_id)
            # Las referencias de perfil/licencia/flota se obtienen dentro del
            # mismo bloqueo de cuenta: una edición concurrente no puede crear
            # una foto nueva que quede fuera de la cola de borrado.
            adicionales = (
                objetos_adicionales(con, usuario_id)
                if callable(objetos_adicionales)
                else (objetos_adicionales or [])
            )
            objetos_storage = sorted(set(objetos_chat + adicionales))
            # La cola y el borrado de referencias comparten transacción: un fallo
            # posterior de Storage no pierde las claves que todavía hay que borrar.
            self._encolar_objetos_storage(con, objetos_storage)
            self._limpiar_dominios(con, usuario_id)
            self._repositorio.eliminar_datos_identidad(con, usuario_id, correo)
        self._procesar_storage_inmediato(objetos_storage)
        return True

    def _procesar_storage_inmediato(self, rutas: list[str]) -> None:
        """Intenta borrar ahora; si falla, el worker durable reintentará."""
        for ruta in rutas:
            try:
                eliminado = self._eliminar_objetos_storage([ruta])
            except Exception:
                eliminado = False
                _LOG.exception("No se pudo borrar inmediatamente el objeto privado %s.", ruta)
            if not eliminado:
                continue
            with self._abrir_conexion() as con:
                repositorio_storage.marcar_ruta_completada(con, ruta)

    def _limpiar_dominios(self, con, usuario_id: str) -> None:
        for limpiar in self._limpiezas:
            limpiar(con, usuario_id)
