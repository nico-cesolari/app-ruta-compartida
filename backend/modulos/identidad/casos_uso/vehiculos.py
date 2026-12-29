# Archivo: backend/modulos/identidad/casos_uso/vehiculos.py
"""Casos de uso para asociar y administrar varios vehículos por conductor."""
from __future__ import annotations

import logging
import unicodedata
from datetime import date

from compartido.persistencia import IntegrityError
from modulos.identidad.errores import ErrorIdentidad
from modulos.identidad.almacenamiento import (
    eliminar_imagen_identidad,
    guardar_imagen_identidad,
    presentar_imagen_identidad,
    presentar_imagenes_identidad,
)
from modulos.identidad.persistencia import vehiculos as repositorio
from modulos.identidad.politicas_vehiculos import (
    normalizar_marca, normalizar_modelo, normalizar_patente,
)


_LOG = logging.getLogger(__name__)


def _presentar(vehiculo: dict, presentar_imagen=presentar_imagen_identidad) -> dict:
    return {
        **{clave: valor for clave, valor in vehiculo.items() if clave != "usuario_id"},
        "foto_vehiculo": presentar_imagen(vehiculo.get("foto_vehiculo")),
        "es_principal": bool(vehiculo.get("es_principal")),
    }


def _texto_opcional(valor, campo: str, maximo: int) -> str:
    """Valida texto opcional para que datos internos inválidos no produzcan 500."""
    if valor is None:
        return ""
    if not isinstance(valor, str):
        raise ValueError(f"{campo.capitalize()} debe ser texto.")
    normalizado = " ".join(valor.split())
    if len(normalizado) > maximo:
        raise ValueError(f"{campo.capitalize()} supera el máximo de {maximo} caracteres.")
    if any(unicodedata.category(caracter).startswith("C") for caracter in normalizado):
        raise ValueError(f"{campo.capitalize()} contiene caracteres no permitidos.")
    return normalizado


def _normalizar(datos: dict) -> dict:
    try:
        marca_recibida = _texto_opcional(datos.get("marca"), "la marca del vehículo", 60)
        modelo_recibido = _texto_opcional(datos.get("modelo"), "el modelo del vehículo", 80)
    except ValueError as error:
        raise ErrorIdentidad(422, str(error)) from error
    marca = None
    modelo = None
    if bool(marca_recibida) != bool(modelo_recibido):
        raise ErrorIdentidad(
            422, "Completá tanto la marca como el modelo del vehículo.",
        )
    try:
        if marca_recibida and modelo_recibido:
            marca = normalizar_marca(marca_recibida)
            modelo = normalizar_modelo(modelo_recibido)
            marca_modelo = f"{marca} {modelo}"
        else:
            # Compatibilidad con fichas antiguas que solo tenían el campo libre.
            marca_modelo = _texto_opcional(
                datos.get("marca_modelo"), "la descripción del vehículo", 100,
            )
            if not marca_modelo:
                raise ValueError("Indicá la marca y el modelo del vehículo.")
        version = _texto_opcional(datos.get("version"), "la versión del vehículo", 80) or None
        color = _texto_opcional(datos.get("color"), "el color del vehículo", 40)
        patente = normalizar_patente(datos.get("patente"))
    except ValueError as error:
        raise ErrorIdentidad(422, str(error)) from error

    try:
        anio_recibido = datos["anio"]
        anio = int(anio_recibido)
    except (KeyError, TypeError, ValueError, OverflowError) as error:
        raise ErrorIdentidad(422, "Ingresá un año válido para el vehículo.") from error
    if (
        isinstance(anio_recibido, bool)
        or (isinstance(anio_recibido, float) and not anio_recibido.is_integer())
        or not 1970 <= anio <= date.today().year + 1
    ):
        raise ErrorIdentidad(422, "Ingresá un año válido para el vehículo.")

    tipo_vehiculo = datos.get("tipo_vehiculo")
    if tipo_vehiculo is None or tipo_vehiculo == "":
        tipo_vehiculo = "auto"
    if not isinstance(tipo_vehiculo, str) or tipo_vehiculo not in {
        "auto", "colectivo", "trafic", "camion",
    }:
        raise ErrorIdentidad(422, "Seleccioná un tipo de vehículo válido.")

    capacidad_recibida = datos.get("asientos_pasajeros", 4)
    try:
        asientos_pasajeros = int(capacidad_recibida)
    except (TypeError, ValueError, OverflowError) as error:
        raise ErrorIdentidad(422, "Seleccioná una cantidad válida de asientos.") from error

    if (
        isinstance(capacidad_recibida, bool)
        or (isinstance(capacidad_recibida, float) and not capacidad_recibida.is_integer())
        or not 1 <= asientos_pasajeros <= 60
    ):
        raise ErrorIdentidad(422, "La cantidad de asientos debe estar entre 1 y 60.")

    if tipo_vehiculo == "camion" and asientos_pasajeros > 2:
        raise ErrorIdentidad(422, "Un camión puede registrar hasta 2 asientos para pasajeros.")

    return {
        "marca_modelo": marca_modelo,
        "marca": marca,
        "modelo": modelo,
        "version": version,
        "tipo_vehiculo": tipo_vehiculo,
        "asientos_pasajeros": asientos_pasajeros,
        "anio": anio,
        "patente": patente,
        "color": color,
    }


class GestorVehiculosConductor:
    """Coordina propiedad, concurrencia, fotos y ciclo de vida de los vehículos."""

    def __init__(
        self, listar=None, obtener=None, crear=None, actualizar=None,
        dar_baja=None, principal=None, guardar_imagen=None,
        eliminar_imagen=None, presentar_imagen=None, presentar_imagenes=None,
        reactivar=None, foto_referenciada=None,
    ):
        self._listar = listar or repositorio.listar_vehiculos
        self._obtener = obtener or repositorio.obtener_vehiculo
        self._crear = crear or repositorio.crear_vehiculo
        self._actualizar = actualizar or repositorio.actualizar_vehiculo
        self._dar_baja = dar_baja or repositorio.dar_de_baja_vehiculo
        self._principal = principal or repositorio.establecer_vehiculo_principal
        self._guardar_imagen = guardar_imagen or guardar_imagen_identidad
        self._eliminar_imagen = eliminar_imagen or eliminar_imagen_identidad
        self._presentar_imagen = presentar_imagen or presentar_imagen_identidad
        self._presentar_imagenes = presentar_imagenes or presentar_imagenes_identidad
        self._reactivar = reactivar or repositorio.reactivar_vehiculo
        self._foto_referenciada = foto_referenciada or repositorio.foto_referenciada_en_viajes

    def _compensar_imagen(self, ruta: str | None) -> None:
        """Limpia un archivo subido si falla la escritura sin ocultar el error original."""
        if not ruta:
            return
        try:
            self._eliminar_imagen(ruta)
        except Exception:
            # La escritura principal ya falló: una limpieza secundaria no debe
            # transformar un conflicto 409 o un fallo SQL en un error diferente.
            _LOG.exception(
                "No se pudo compensar la imagen de un vehículo tras fallar la escritura."
            )

    def listar(self, usuario_id: str) -> list[dict]:
        vehiculos = self._listar(usuario_id)
        fotos = self._presentar_imagenes([
            vehiculo.get("foto_vehiculo") for vehiculo in vehiculos
        ])

        def presentar_foto(ruta):
            if ruta in fotos:
                return fotos[ruta]
            return self._presentar_imagen(ruta)

        return [
            {
                **{clave: valor for clave, valor in vehiculo.items() if clave != "usuario_id"},
                "foto_vehiculo": presentar_foto(vehiculo.get("foto_vehiculo")),
                "es_principal": bool(vehiculo.get("es_principal")),
            }
            for vehiculo in vehiculos
        ]

    def crear(self, usuario_id: str, datos: dict) -> dict:
        normalizados = _normalizar(datos)
        imagen = datos.get("foto_vehiculo")
        if not isinstance(imagen, str) or not imagen.startswith("data:image/"):
            raise ErrorIdentidad(422, "Agregá una foto del vehículo en formato JPEG, PNG o WebP.")
        ruta = self._guardar_imagen(usuario_id, "vehiculo", imagen)
        try:
            guardado = self._crear(usuario_id, {**normalizados, "foto_vehiculo": ruta})
        except IntegrityError as error:
            self._compensar_imagen(ruta)
            raise ErrorIdentidad(409, "Ya existe un vehículo registrado con esa patente.") from error
        except Exception:
            self._compensar_imagen(ruta)
            raise
        return _presentar(guardado, self._presentar_imagen)

    def actualizar(
        self, usuario_id: str, vehiculo_id: str, datos: dict, revision: int,
    ) -> dict:
        anterior = self._obtener(usuario_id, vehiculo_id)
        if not anterior:
            raise ErrorIdentidad(404, "No encontramos ese vehículo en tu cuenta.")
        normalizados = _normalizar({
            **datos,
            "tipo_vehiculo": datos.get("tipo_vehiculo") or anterior.get("tipo_vehiculo", "auto"),
            "asientos_pasajeros": (
                datos.get("asientos_pasajeros")
                if datos.get("asientos_pasajeros") is not None
                else anterior.get("asientos_pasajeros", 4)
            ),
        })
        foto_enviada = datos.get("foto_vehiculo")
        nueva_ruta = None
        if isinstance(foto_enviada, str) and foto_enviada.startswith("data:image/"):
            nueva_ruta = self._guardar_imagen(usuario_id, "vehiculo", foto_enviada)
        try:
            guardado = self._actualizar(
                usuario_id, vehiculo_id,
                {**normalizados, "foto_vehiculo": nueva_ruta},
                revision,
            )
        except IntegrityError as error:
            self._compensar_imagen(nueva_ruta)
            raise ErrorIdentidad(409, "Esa patente ya está asociada a otro vehículo.") from error
        except Exception:
            self._compensar_imagen(nueva_ruta)
            raise
        foto_anterior = anterior.get("foto_vehiculo")
        if nueva_ruta and foto_anterior and foto_anterior != nueva_ruta:
            # La escritura ya fue confirmada. La limpieza de archivos es un
            # efecto secundario: un fallo no debe convertir el éxito en un 500
            # ni inducir al cliente a repetir una operación ya persistida.
            try:
                if not self._foto_referenciada(foto_anterior):
                    self._eliminar_imagen(foto_anterior)
            except Exception:
                _LOG.exception(
                    "No se pudo completar la limpieza de la foto anterior del vehículo %s",
                    vehiculo_id,
                )
        return _presentar(guardado, self._presentar_imagen)

    def guardar_principal(self, usuario_id: str, datos: dict) -> dict:
        """Mantiene el contrato antiguo del perfil y escribe sobre la flota nueva."""
        actuales = self._listar(usuario_id)
        habilitados = [
            item for item in actuales
            if item.get("estado") == "activo"
            and item.get("estado_patente", "verificada") == "verificada"
        ]
        principal = next(
            (item for item in habilitados if item.get("es_principal")),
            None,
        )
        if principal is None:
            principal = next(iter(habilitados), None)
        if principal is None:
            # Conserva la ficha pendiente para permitir corregir otros datos,
            # pero nunca cambia una disputa a verificada por un PUT legado.
            pendiente = next(
                (item for item in actuales
                 if item.get("estado") == "activo"
                 and item.get("estado_patente") == "pendiente_verificacion"),
                None,
            )
            if pendiente:
                return self.actualizar(
                    usuario_id, pendiente["id"], datos,
                    int(pendiente["revision"]),
                )
        if principal:
            return self.actualizar(
                usuario_id, principal["id"], datos, int(principal["revision"]),
            )
        return self.crear(usuario_id, datos)

    def dar_de_baja(self, usuario_id: str, vehiculo_id: str) -> dict:
        return self._dar_baja(usuario_id, vehiculo_id)

    def reactivar(self, usuario_id: str, vehiculo_id: str) -> dict:
        try:
            vehiculo = self._reactivar(usuario_id, vehiculo_id)
        except IntegrityError as error:
            raise ErrorIdentidad(
                409,
                "No se puede reactivar este vehículo porque otro vehículo activo ya utiliza esa patente. "
                "Editá la patente del otro vehículo o conservá el registro actual.",
            ) from error
        return _presentar(vehiculo, self._presentar_imagen)

    def establecer_principal(self, usuario_id: str, vehiculo_id: str) -> dict:
        return _presentar(self._principal(usuario_id, vehiculo_id), self._presentar_imagen)
