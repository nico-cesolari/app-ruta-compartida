# Archivo: backend/modulos/identidad/casos_uso/perfil.py
"""Casos de uso del perfil, la licencia y los datos del conductor."""
from __future__ import annotations

from datetime import datetime, timezone

from modulos.identidad.errores import ErrorIdentidad

from compartido.persistencia import IntegrityError
from modulos.identidad.normalizacion import clave_nombre_legal
from modulos.identidad.almacenamiento import (
    eliminar_imagen_identidad,
    guardar_imagen_identidad,
    presentar_imagen_identidad,
)
from modulos.identidad.persistencia.licencias import obtener_imagen_licencia
from modulos.identidad.persistencia.perfiles import obtener_usuario
from modulos.identidad.casos_uso.eliminacion_cuenta import eliminar_cuenta as eliminar_cuenta_repo
from modulos.identidad.persistencia.licencias import (
    conductor_habilitado,
    guardar_licencia_conducir as guardar_licencia_repo,
    obtener_licencia_conducir,
    obtener_roles,
)
from modulos.identidad.persistencia.objetos_privados import listar_objetos_de_cuenta
from modulos.identidad.persistencia.perfiles import (
    actualizar_perfil as actualizar_perfil_repo,
    guardar_perfil_conductor as guardar_perfil_repo,
    obtener_perfil_conductor,
    ConflictoPerfilConductor,
)
from modulos.identidad.politicas.licencias import evaluar_analisis_licencia
from modulos.identidad.integraciones.analisis_licencia import analizar_licencia_con_ia


def eliminar_cuenta_usuario(usuario_id: str, email: str | None) -> dict:
    """Fachada compatible del caso de uso de eliminación de cuenta."""
    return GestorPerfilCuenta().eliminar_cuenta(usuario_id, email)

def actualizar_perfil_usuario(usuario_id: str, cambios: dict) -> dict | None:
    """Fachada compatible de actualización del perfil personal."""
    return GestorPerfilCuenta().actualizar(usuario_id, cambios)

def _exigir_nombre_presente_si_se_envia(cambios: dict) -> None:
    if "nombre" in cambios and not cambios["nombre"]:
        raise ErrorIdentidad(400, "El nombre no puede estar vacío.")


def _normalizar_cambios(cambios: dict) -> dict:
    normalizados = dict(cambios)
    if normalizados.get("foto") == "":
        normalizados["foto"] = None
    for campo in ("nombre", "telefono", "ciudad", "bio", "fecha_nacimiento"):
        valor = normalizados.get(campo)
        if isinstance(valor, str):
            normalizados[campo] = valor.strip() or None
    return normalizados


def _mover_foto_a_storage(usuario_id: str, cambios: dict, guardar_imagen=None) -> None:
    """Sustituye Base64 por una clave privada antes de persistir el perfil."""
    foto = cambios.get("foto")
    if isinstance(foto, str) and foto.startswith("data:image/"):
        guardar = guardar_imagen_identidad if guardar_imagen is None else guardar_imagen
        cambios["foto"] = guardar(usuario_id, "perfil", foto)


def _presentar_foto_perfil(usuario: dict, presentar_imagen=None) -> dict:
    """Entrega una URL temporal sin exponer la clave interna de Storage."""
    presentar = presentar_imagen_identidad if presentar_imagen is None else presentar_imagen
    datos_publicos = {
        campo: valor for campo, valor in usuario.items()
        if campo != "token_version"
    }
    return {**datos_publicos, "foto": presentar(usuario.get("foto"))}


def _reemplazar_imagen_anterior(
    anterior: str | None, nueva: str | None, eliminar_imagen=None,
) -> None:
    """Elimina el objeto previo solamente después de guardar la nueva referencia."""
    eliminar = eliminar_imagen_identidad if eliminar_imagen is None else eliminar_imagen
    if anterior and anterior != nueva:
        eliminar(anterior)


def _validar_nombre(
    nombre: str | None, usuario_id: str, obtener_roles_usuario=None,
    obtener_licencia=None,
) -> None:
    if nombre is None:
        return
    if len(nombre) < 2 or not any(caracter.isalpha() for caracter in nombre):
        raise ErrorIdentidad(400, "Ingresá tu nombre real.")
    roles = obtener_roles if obtener_roles_usuario is None else obtener_roles_usuario
    if "conductor" in roles(usuario_id):
        _exigir_nombre_igual_a_licencia(nombre, usuario_id, obtener_licencia)


def _exigir_nombre_igual_a_licencia(nombre: str, usuario_id: str, obtener_licencia=None) -> None:
    consultar = obtener_licencia_conducir if obtener_licencia is None else obtener_licencia
    licencia = consultar(usuario_id)
    nombre_legal = licencia.get("nombre_completo") if licencia else None
    if not licencia or licencia.get("estado") != "validada" or not nombre_legal:
        _error_nombre_licencia()
    if clave_nombre_legal(nombre) != clave_nombre_legal(nombre_legal):
        _error_nombre_licencia()


def _error_nombre_licencia() -> None:
    raise ErrorIdentidad(409, "Si sos conductor, tu nombre debe coincidir con el nombre que figura en la licencia de conducir.")


def validar_y_guardar_licencia(
    usuario_id: str, imagen: str, consentimiento_analisis_ia: bool,
) -> dict:
    """Fachada compatible del caso de uso de licencia."""
    return GestorLicenciaConducir().validar_y_guardar(
        usuario_id, imagen, consentimiento_analisis_ia,
    )

def _crear_registro_licencia(usuario_id: str, imagen: str, evaluacion: dict, reloj=None) -> dict:
    ahora = (lambda: datetime.now(timezone.utc).isoformat()) if reloj is None else reloj
    return {
        "usuario_id": usuario_id,
        "imagen": imagen,
        **evaluacion,
        "motivo": evaluacion["motivo"][:500],
        "validada_en": ahora(),
        "consentimiento_analisis_ia": 1,
        "consentimiento_analisis_ia_en": ahora(),
        "consentimiento_analisis_ia_version": "licencia-openai-v1",
    }


def _respuesta_licencia(evaluacion: dict) -> dict:
    return {
        **evaluacion,
        "habilitado_conductor": evaluacion["estado"] == "validada",
        "requiere_renovacion": evaluacion["estado"] == "vencida",
        "requiere_revision_manual": evaluacion["estado"] == "pendiente",
    }


def consultar_licencia_usuario(usuario_id: str) -> dict | None:
    """Fachada compatible de consulta de licencia."""
    return GestorLicenciaConducir().consultar(usuario_id)

def consultar_perfil_conductor(usuario_id: str) -> dict | None:
    """Fachada compatible de consulta de perfil del conductor."""
    return GestorPerfilConductor().consultar(usuario_id)

def guardar_perfil_conductor(usuario_id: str, datos: dict) -> dict:
    """Fachada compatible de alta o actualización del perfil conductor."""
    return GestorPerfilConductor().guardar(usuario_id, datos)

def _crear_perfil_conductor(usuario_id: str, datos: dict, ahora: str) -> dict:
    marca = (datos.get("marca") or "").strip() or None
    modelo = (datos.get("modelo") or "").strip() or None
    marca_modelo = (datos.get("marca_modelo") or "").strip()
    if not marca_modelo and marca and modelo:
        marca_modelo = f"{marca} {modelo}"
    if not marca_modelo:
        raise ErrorIdentidad(422, "Indicá la marca y el modelo del vehículo.")
    return {
        "usuario_id": usuario_id,
        "marca_modelo": marca_modelo,
        "marca": marca,
        "modelo": modelo,
        "version": (datos.get("version") or "").strip() or None,
        "anio": datos["anio"],
        "patente": datos["patente"],
        "color": datos["color"].strip(),
        "foto_vehiculo": datos["foto_vehiculo"],
        "creado": ahora,
        "actualizado": ahora,
    }


def _sin_usuario_id(perfil: dict) -> dict:
    return {clave: valor for clave, valor in perfil.items() if clave != "usuario_id"}


class GestorPerfilCuenta:
    """Controlador de actualización de datos personales y eliminación de cuenta."""

    def __init__(
        self, consultar_usuario=None, consultar_perfil=None, consultar_imagen_licencia=None,
        eliminar_cuenta=None, actualizar_perfil=None, guardar_imagen=None,
        eliminar_imagen=None, presentar_imagen=None, obtener_roles_usuario=None,
        obtener_licencia=None,
    ):
        self._consultar_usuario = consultar_usuario or obtener_usuario
        self._consultar_perfil = consultar_perfil or obtener_perfil_conductor
        self._consultar_licencia = consultar_imagen_licencia or obtener_imagen_licencia
        self._eliminar_cuenta = eliminar_cuenta or eliminar_cuenta_repo
        self._actualizar_perfil = actualizar_perfil or actualizar_perfil_repo
        self._guardar_imagen = guardar_imagen or guardar_imagen_identidad
        self._eliminar_imagen = eliminar_imagen or eliminar_imagen_identidad
        self._presentar_imagen = presentar_imagen or presentar_imagen_identidad
        self._obtener_roles = obtener_roles_usuario or obtener_roles
        self._obtener_licencia = obtener_licencia or obtener_licencia_conducir

    def consultar(self, usuario_id: str) -> dict | None:
        """Recupera el perfil completo y firma su foto solo cuando se solicita."""
        usuario = self._consultar_usuario(usuario_id)
        if usuario is None:
            return None
        publico = dict(usuario)
        publico.pop("token_version", None)
        return _presentar_foto_perfil(publico, self._presentar_imagen)

    def eliminar_cuenta(self, usuario_id: str, email: str | None) -> dict:
        # El callback se ejecuta tras adquirir cuenta:{usuario_id}; no se leen
        # referencias de Storage con una instantánea anterior a la transacción.
        usuario = self._consultar_usuario(usuario_id)
        correo_respaldo = email or (usuario.get("email") if usuario else None)
        if not self._eliminar_cuenta(
            usuario_id,
            correo_respaldo,
            objetos_adicionales=listar_objetos_de_cuenta,
        ):
            raise ErrorIdentidad(404, "La cuenta ya no existe.")
        return {"ok": True, "mensaje": "La cuenta y sus datos personales fueron eliminados."}

    # CU-016: Coordina la actualización y persistencia de los datos personales del usuario.
    def actualizar(self, usuario_id: str, cambios: dict) -> dict | None:
        normalizados = _normalizar_cambios(cambios)
        _exigir_nombre_presente_si_se_envia(normalizados)
        _validar_nombre(normalizados.get("nombre"), usuario_id, self._obtener_roles, self._obtener_licencia)
        return self._guardar_cambios(usuario_id, normalizados)

    def _guardar_cambios(self, usuario_id: str, cambios: dict):
        anterior = self._consultar_usuario(usuario_id)
        foto_anterior = anterior.get("foto") if anterior else None
        _mover_foto_a_storage(usuario_id, cambios, self._guardar_imagen)
        try:
            actualizado = self._actualizar_perfil(usuario_id, cambios)
        except Exception:
            self._eliminar_imagen(cambios.get("foto"))
            raise
        if actualizado is None:
            self._eliminar_imagen(cambios.get("foto"))
            return None
        _reemplazar_imagen_anterior(foto_anterior, cambios.get("foto"), self._eliminar_imagen)
        return _presentar_foto_perfil(actualizado, self._presentar_imagen)


class GestorLicenciaConducir:
    """Controlador de consentimiento, análisis, persistencia y consulta de licencias."""

    def __init__(
        self, obtener_imagen=None, guardar_imagen=None, eliminar_imagen=None,
        analizar=None, evaluar=None, guardar_licencia=None, habilitar_conductor=None,
        consultar_licencia=None, reloj=None,
    ):
        self._obtener_imagen = obtener_imagen or obtener_imagen_licencia
        self._guardar_imagen = guardar_imagen or guardar_imagen_identidad
        self._eliminar_imagen = eliminar_imagen or eliminar_imagen_identidad
        self._analizar = analizar or analizar_licencia_con_ia
        self._evaluar = evaluar or evaluar_analisis_licencia
        self._guardar_licencia = guardar_licencia or guardar_licencia_repo
        self._habilitar_conductor = habilitar_conductor or conductor_habilitado
        self._consultar_licencia = consultar_licencia or obtener_licencia_conducir
        self._reloj = reloj or (lambda: datetime.now(timezone.utc).isoformat())

    # CU-002: Coordina el consentimiento, análisis y registro de la licencia requerida para habilitar al conductor.
    def validar_y_guardar(self, usuario_id: str, imagen: str, consentimiento: bool) -> dict:
        _exigir_consentimiento(consentimiento)
        anterior = self._obtener_imagen(usuario_id)
        ruta = self._guardar_imagen(usuario_id, "licencia", imagen)
        return self._analizar_y_persistir(usuario_id, imagen, ruta, anterior)

    def _analizar_y_persistir(self, usuario_id, imagen, ruta, anterior):
        try:
            evaluacion = self._evaluar(self._analizar(imagen))
            registro = _crear_registro_licencia(usuario_id, ruta, evaluacion, self._reloj)
            self._guardar_licencia(registro)
        except Exception:
            if ruta != imagen:
                self._eliminar_imagen(ruta)
            raise
        _reemplazar_imagen_anterior(anterior, ruta, self._eliminar_imagen)
        return _respuesta_licencia(evaluacion)

    def consultar(self, usuario_id: str) -> dict | None:
        self._habilitar_conductor(usuario_id)
        return self._consultar_licencia(usuario_id)


class GestorPerfilConductor:
    """Controlador de consulta y actualización de datos del vehículo."""

    def __init__(
        self, consultar_perfil=None, guardar_perfil=None, guardar_imagen=None,
        eliminar_imagen=None, presentar_imagen=None, reloj=None,
    ):
        self._consultar_perfil = consultar_perfil or obtener_perfil_conductor
        self._control_concurrente_perfil = guardar_perfil is None
        self._guardar_perfil = guardar_perfil or guardar_perfil_repo
        self._guardar_imagen = guardar_imagen or guardar_imagen_identidad
        self._eliminar_imagen = eliminar_imagen or eliminar_imagen_identidad
        self._presentar_imagen = presentar_imagen or presentar_imagen_identidad
        self._reloj = reloj or (lambda: datetime.now(timezone.utc).isoformat())

    def consultar(self, usuario_id: str) -> dict | None:
        perfil = self._consultar_perfil(usuario_id)
        if not perfil:
            return None
        presentado = {
            **perfil, "foto_vehiculo": self._presentar_imagen(perfil.get("foto_vehiculo")),
        }
        return _sin_usuario_id(presentado)

    def guardar(self, usuario_id: str, datos: dict) -> dict:
        ahora = self._reloj()
        anterior = self._consultar_perfil(usuario_id)
        perfil = _crear_perfil_conductor(usuario_id, datos, ahora)
        perfil["foto_vehiculo"] = self._guardar_imagen(
            usuario_id, "vehiculo", perfil["foto_vehiculo"],
        )
        return self._persistir_perfil(perfil, anterior)

    def _persistir_perfil(self, perfil, anterior):
        guardar = self._guardar_perfil
        if self._control_concurrente_perfil:
            revision_anterior = anterior.get("revision") if anterior else None

            def guardar(datos):
                return self._guardar_perfil(
                    datos, revision_anterior=revision_anterior,
                )
        guardado = _guardar_perfil_con_error(
            perfil, guardar, self._eliminar_imagen,
        )
        _reemplazar_imagen_anterior(
            anterior.get("foto_vehiculo") if anterior else None,
            perfil["foto_vehiculo"], self._eliminar_imagen,
        )
        guardado["foto_vehiculo"] = self._presentar_imagen(guardado.get("foto_vehiculo"))
        return _sin_usuario_id(guardado)


def _exigir_consentimiento(consentimiento: bool) -> None:
    if not consentimiento:
        raise ErrorIdentidad(422, "Necesitamos tu consentimiento para enviar la imagen a OpenAI y extraer los datos visibles de la licencia.")


def _guardar_perfil_con_error(perfil, guardar, eliminar):
    try:
        return guardar(perfil)
    except ConflictoPerfilConductor as error:
        eliminar(perfil["foto_vehiculo"])
        raise ErrorIdentidad(
            409,
            "El vehículo se modificó en otra operación. Actualizá los datos e intentá nuevamente.",
        ) from error
    except IntegrityError:
        eliminar(perfil["foto_vehiculo"])
        raise ErrorIdentidad(409, "Esa patente ya está asociada a otro perfil de conductor.")
    except Exception:
        eliminar(perfil["foto_vehiculo"])
        raise
