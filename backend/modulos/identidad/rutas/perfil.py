# Archivo: backend/modulos/identidad/rutas/perfil.py
"""Endpoints de perfil, licencia de conducir y perfil del conductor."""
from __future__ import annotations

from fastapi import APIRouter, Depends
from compartido.modo_piloto import modo_piloto_activo
from modulos.identidad.api import obtener_usuario_actual, obtener_roles
from modulos.identidad.persistencia import vehiculos as repositorio_vehiculos
from modulos.identidad.errores import ErrorIdentidad
from modulos.identidad.modelos import (
    PerfilBody, LicenciaConducirBody, PerfilConductorBody,
    VehiculoConductorBody, ActualizarVehiculoConductorBody,
)
from modulos.identidad.casos_uso.perfil import (
    GestorPerfilCuenta, GestorLicenciaConducir,
)
from modulos.identidad.casos_uso.vehiculos import GestorVehiculosConductor

gestor_perfil = GestorPerfilCuenta()
gestor_licencia = GestorLicenciaConducir()
gestor_vehiculos = GestorVehiculosConductor()


def crear_router() -> APIRouter:
    """Compone las rutas de perfil con sus dependencias de identidad."""
    router = APIRouter(tags=["identidad"])
    _registrar_rutas_perfil(router)
    return router


def _registrar_rutas_perfil(router: APIRouter) -> None:
    """Registra las rutas autenticadas de consulta y actualización del perfil."""
    router.add_api_route("/me", mi_perfil, methods=["GET"])
    router.add_api_route("/me", eliminar_mi_cuenta, methods=["DELETE"])
    router.add_api_route("/me", actualizar_mi_perfil, methods=["PUT"])
    router.add_api_route("/me/licencia-conducir", validar_licencia_conducir, methods=["POST"])
    router.add_api_route("/me/licencia-conducir", consultar_licencia_conducir, methods=["GET"])
    router.add_api_route("/me/perfil-conductor", obtener_mi_perfil_conductor, methods=["GET"])
    router.add_api_route("/me/perfil-conductor", guardar_mi_perfil_conductor, methods=["PUT"])

    router.add_api_route("/me/vehiculos", listar_mis_vehiculos, methods=["GET"])
    router.add_api_route("/piloto/conductores", listar_conductores_piloto, methods=["GET"])
    router.add_api_route("/me/vehiculos", asociar_vehiculo, methods=["POST"], status_code=201)
    router.add_api_route("/me/vehiculos/{vehiculo_id}", editar_vehiculo, methods=["PUT"])
    router.add_api_route("/me/vehiculos/{vehiculo_id}", dar_de_baja_vehiculo, methods=["DELETE"])
    router.add_api_route("/me/vehiculos/{vehiculo_id}/principal", elegir_vehiculo_principal, methods=["POST"])
    router.add_api_route("/me/vehiculos/{vehiculo_id}/reactivar", reactivar_vehiculo, methods=["POST"])


def mi_perfil(usuario: dict = Depends(obtener_usuario_actual)) -> dict | None:
    """Devuelve el perfil completo; la autenticación no firma imágenes."""
    return gestor_perfil.consultar(usuario["google_id"])


def eliminar_mi_cuenta(usuario: dict = Depends(obtener_usuario_actual)) -> dict:
    """Delega el borrado coordinado de los datos de la cuenta."""
    return gestor_perfil.eliminar_cuenta(usuario["google_id"], None)


def actualizar_mi_perfil(
    body: PerfilBody, usuario: dict = Depends(obtener_usuario_actual)
) -> dict | None:
    """Actualiza únicamente los campos enviados por el cliente."""
    cambios = body.model_dump(exclude_unset=True)
    return gestor_perfil.actualizar(usuario["google_id"], cambios)


def validar_licencia_conducir(
    body: LicenciaConducirBody, usuario: dict = Depends(obtener_usuario_actual)
) -> dict:
    """Delega el análisis y registro de la licencia al caso de uso."""
    return gestor_licencia.validar_y_guardar(
        usuario["google_id"], body.imagen, body.consentimiento_analisis_ia,
    )


def consultar_licencia_conducir(
    usuario: dict = Depends(obtener_usuario_actual)
) -> dict | None:
    """Consulta los datos vigentes de la licencia autenticada."""
    return gestor_licencia.consultar(usuario["google_id"])


def _exigir_rol_conductor(usuario_id: str) -> None:
    """Impide asociar o reactivar vehículos si Conductor no está habilitado."""
    if "conductor" not in obtener_roles(usuario_id):
        raise ErrorIdentidad(
            403,
            "Para asociar o reactivar un vehículo, primero habilitá el rol Conductor "
            "desde Perfil > Roles y permisos. Necesitás una licencia vigente y validada.",
        )


def obtener_mi_perfil_conductor(
    usuario: dict = Depends(obtener_usuario_actual)
) -> dict | None:
    """Devuelve el vehículo asociado al conductor autenticado."""
    vehiculos = gestor_vehiculos.listar(usuario["google_id"])
    principal = next(
        (item for item in vehiculos if item.get("estado") == "activo" and item.get("es_principal")),
        None,
    )
    if principal:
        return principal
    activo = next((item for item in vehiculos if item.get("estado") == "activo"), None)
    return activo


def guardar_mi_perfil_conductor(
    body: PerfilConductorBody, usuario: dict = Depends(obtener_usuario_actual)
) -> dict:
    """Mantiene el endpoint legado como alta/edición del vehículo principal."""
    _exigir_rol_conductor(usuario["google_id"])
    return gestor_vehiculos.guardar_principal(
        usuario["google_id"], body.model_dump(exclude_unset=True),
    )



def listar_mis_vehiculos(usuario: dict = Depends(obtener_usuario_actual)) -> dict:
    """Lista únicamente los vehículos asociados a la cuenta autenticada."""
    return {"vehiculos": gestor_vehiculos.listar(usuario["google_id"])}


def listar_conductores_piloto() -> dict:
    """Expone perfiles sintéticos sin identificar cuentas ni revelar datos sensibles."""
    if not modo_piloto_activo():
        return {"conductores": []}
    return {"conductores": repositorio_vehiculos.listar_conductores_piloto()}


def asociar_vehiculo(
    body: VehiculoConductorBody, usuario: dict = Depends(obtener_usuario_actual),
) -> dict:
    """Asocia un vehículo adicional sin reemplazar los anteriores."""
    _exigir_rol_conductor(usuario["google_id"])
    return gestor_vehiculos.crear(usuario["google_id"], body.model_dump())


def editar_vehiculo(
    vehiculo_id: str, body: ActualizarVehiculoConductorBody,
    usuario: dict = Depends(obtener_usuario_actual),
) -> dict:
    """Actualiza un vehículo propio mediante control de revisión."""
    datos = body.model_dump(exclude={"revision"}, exclude_unset=True)
    return gestor_vehiculos.actualizar(
        usuario["google_id"], vehiculo_id, datos, body.revision,
    )


def dar_de_baja_vehiculo(
    vehiculo_id: str, usuario: dict = Depends(obtener_usuario_actual),
) -> dict:
    """Da de baja lógica un vehículo y conserva su historial."""
    return gestor_vehiculos.dar_de_baja(usuario["google_id"], vehiculo_id)


def elegir_vehiculo_principal(
    vehiculo_id: str, usuario: dict = Depends(obtener_usuario_actual),
) -> dict:
    """Marca un vehículo activo como preferido para nuevas publicaciones."""
    return gestor_vehiculos.establecer_principal(usuario["google_id"], vehiculo_id)



def reactivar_vehiculo(
    vehiculo_id: str, usuario: dict = Depends(obtener_usuario_actual),
) -> dict:
    """Restaura un vehículo dado de baja."""
    _exigir_rol_conductor(usuario["google_id"])
    return gestor_vehiculos.reactivar(usuario["google_id"], vehiculo_id)
