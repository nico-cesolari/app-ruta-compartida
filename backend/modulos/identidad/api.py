# Archivo: backend/modulos/identidad/api.py
"""Contrato público de identidad para los demás módulos."""
from fastapi import Request

from .modelos import RolesBody
from compartido.cifrado_correo import correo_legible, indice_correo
from .errores import ErrorAccesoIdentidad, ErrorIdentidad
from .casos_uso.autorizacion import exigir_rol
from .rutas.dependencias import obtener_usuario_actual
from .persistencia.licencias import (
    revisar_licencia_conducir,
    conductor_habilitado,
    nombres_coinciden_con_licencia,
    obtener_licencia_conducir,
    obtener_roles,
)
from .persistencia.perfiles import obtener_perfil_conductor
from .persistencia.vehiculos import (
    obtener_vehiculo_activo_para_publicacion,
    tiene_vehiculo_activo_verificado,
)
from .persistencia.roles import asegurar_pasajero, reemplazar_roles
from .almacenamiento import presentar_imagen_identidad as presentar_foto_id
from .almacenamiento import presentar_imagenes_identidad as presentar_imagenes_id
from .persistencia.storage_eliminaciones import encolar_objetos as _encolar_objetos_storage


def obtener_usuario_por_id(usuario_id: str) -> dict | None:
    """Consulta Identidad bajo demanda sin inicializar sesiones al importar la API."""
    from .casos_uso.sesiones import obtener_usuario_por_id as implementar
    return implementar(usuario_id)


def obtener_usuario_por_token(token: str) -> dict:
    """Valida un JWT solo cuando una operación necesita autenticar la petición."""
    from .casos_uso.sesiones import obtener_usuario_por_token as implementar
    return implementar(token)


def autenticar_usuario_por_token(token: str) -> tuple[dict | None, str | None]:
    """Autentica bajo demanda y conserva el contrato de usuario o motivo de rechazo."""
    from .casos_uso.sesiones import autenticar_usuario_por_token as implementar
    return implementar(token)


def exigir_limite_ip(
    operacion: str,
    ip_cliente: str | None,
    max_intentos: int,
    ventana_segundos: int,
) -> None:
    """Carga los límites persistentes solo cuando una ruta los ejecuta."""
    from .limites import exigir_limite_ip as implementar
    return implementar(operacion, ip_cliente, max_intentos, ventana_segundos)


def obtener_ip_cliente(request: Request) -> str | None:
    """Resuelve la IP de origen bajo demanda, manteniendo la API pública."""
    from .limites import obtener_ip_cliente as implementar
    return implementar(request)


def validar_configuracion_proxy():
    """Valida proxies confiables bajo demanda, manteniendo la API pública."""
    from .limites import validar_configuracion_proxy as implementar
    return implementar()


def exigir_limite_identificador(
    operacion: str, identificador: str, max_intentos: int, ventana_segundos: int,
) -> None:
    """Aplica límites de conexiones WebSocket sin exponer el módulo interno."""
    from .limites import exigir_limite_identificador as implementar
    return implementar(operacion, identificador, max_intentos, ventana_segundos)


def exigir_limite_eventos_websocket(
    operacion: str, identificador: str, max_intentos: int, ventana_segundos: int,
    *, tamano_lote: int = 5,
) -> None:
    """Limita eventos en tiempo real con checkpoints persistentes."""
    from .limites import exigir_limite_eventos_websocket as implementar
    return implementar(
        operacion, identificador, max_intentos, ventana_segundos,
        tamano_lote=tamano_lote,
    )


async def autenticar_websocket(websocket, resolver, timeout_segundos: float = 8):
    """Expone el protocolo de autenticación para los transportes WebSocket."""
    from .websocket import autenticar_websocket as implementar
    return await implementar(websocket, resolver, timeout_segundos)



def bloquear_cuenta_activa(con, usuario_id: str) -> None:
    """Contrato interno entre módulos para serializar escrituras con la baja."""
    from .persistencia.cuentas import bloquear_cuenta_activa as implementar
    return implementar(con, usuario_id)


def encolar_objetos_para_eliminar(con, rutas: list[str]) -> int:
    """Encola claves de Storage después de una compensación fallida."""
    return _encolar_objetos_storage(con, rutas)


__all__ = [
    "RolesBody",
    "ErrorAccesoIdentidad",
    "ErrorIdentidad",
    "correo_legible",
    "indice_correo",
    "exigir_rol",
    "obtener_usuario_actual",
    "obtener_usuario_por_id",
    "obtener_usuario_por_token",
    "autenticar_usuario_por_token",
    "conductor_habilitado",
    "revisar_licencia_conducir",
    "nombres_coinciden_con_licencia",
    "obtener_licencia_conducir",
    "obtener_roles",
    "obtener_perfil_conductor",
    "tiene_vehiculo_activo_verificado",
    "reemplazar_roles",
    "asegurar_pasajero",
    "obtener_vehiculo_activo_para_publicacion",
    "presentar_foto_id",
    "presentar_imagenes_id",
    "exigir_limite_ip",
    "obtener_ip_cliente",
    "validar_configuracion_proxy",
    "exigir_limite_identificador",
    "exigir_limite_eventos_websocket",
    "autenticar_websocket",
    "encolar_objetos_para_eliminar",
    "bloquear_cuenta_activa",
]
