# Archivo: backend/modulos/identidad/modelos.py
"""Modelos de entrada de autenticación, perfil y datos del conductor."""
from __future__ import annotations

import base64
import json
import os
import re
import unicodedata
from datetime import date, datetime
from typing import Literal
from pydantic import BaseModel, Field, field_validator, model_validator

from modulos.identidad.politicas_vehiculos import normalizar_patente

MAX_FOTO_BYTES = 1_500_000
MAX_FOTO_VEHICULO_BYTES = 1_500_000
MAX_LICENCIA_BYTES = 3_000_000


def validar_fecha_nacimiento_adulto(valor: str) -> str:
    """Acepta una fecha real de nacimiento de una persona de al menos 13 años."""
    if not isinstance(valor, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", valor):
        raise ValueError("La fecha de nacimiento debe tener el formato AAAA-MM-DD.")
    try:
        nacimiento = date.fromisoformat(valor)
    except ValueError as error:
        raise ValueError("La fecha de nacimiento no es válida.") from error
    hoy = date.today()
    if nacimiento.year < 1900 or nacimiento > hoy:
        raise ValueError("La fecha de nacimiento no es válida.")
    edad = hoy.year - nacimiento.year - (
        (hoy.month, hoy.day) < (nacimiento.month, nacimiento.day)
    )
    if edad < 13:
        raise ValueError("No se almacenan datos personales de menores de 13 años sin consentimiento parental verificado.")
    return nacimiento.isoformat()


class LoginGoogleBody(BaseModel):
    id_token: str = Field(min_length=50, max_length=8192)
    fecha_nacimiento: str | None = Field(default=None, min_length=10, max_length=10)

    @field_validator("fecha_nacimiento")
    @classmethod
    def validar_edad_google(cls, valor: str | None) -> str | None:
        return validar_fecha_nacimiento_adulto(valor) if valor is not None else None


class LoginAppleBody(BaseModel):
    identity_token: str = Field(min_length=50, max_length=8192)
    fecha_nacimiento: str | None = Field(default=None, min_length=10, max_length=10)

    @field_validator("fecha_nacimiento")
    @classmethod
    def validar_edad_apple(cls, valor: str | None) -> str | None:
        return validar_fecha_nacimiento_adulto(valor) if valor is not None else None
    

class LoginCorreoBody(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=128)
    fecha_nacimiento: str | None = Field(default=None, min_length=10, max_length=10)

    @field_validator("fecha_nacimiento")
    @classmethod
    def validar_edad_login_correo(cls, valor: str | None) -> str | None:
        return validar_fecha_nacimiento_adulto(valor) if valor is not None else None

    # El inicio de sesión acepta claves heredadas que podían contener espacios.
    # Las restricciones para nuevas claves se aplican en RegistroBody.


class RegistroBody(LoginCorreoBody):
    password: str = Field(min_length=15, max_length=128)
    fecha_nacimiento: str = Field(min_length=10, max_length=10)

    @field_validator("fecha_nacimiento")
    @classmethod
    def validar_edad_registro(cls, valor: str) -> str:
        return validar_fecha_nacimiento_adulto(valor)

    @field_validator("password")
    @classmethod
    def rechazar_espacios_en_password(cls, valor: str) -> str:
        if any(caracter.isspace() for caracter in valor):
            raise ValueError("La contraseña no puede contener espacios.")
        return valor



class ConfirmarRegistroBody(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    codigo: str = Field(pattern=r"^\d{6}$")



class ReenviarCodigoBody(BaseModel):
    email: str = Field(min_length=3, max_length=254)



class SolicitarRecuperacionBody(BaseModel):
    email: str = Field(min_length=3, max_length=254)



class RestablecerContrasenaBody(BaseModel):
    token: str = Field(min_length=20, max_length=200)
    password: str = Field(min_length=15, max_length=128)

    @field_validator("password")
    @classmethod
    def rechazar_espacios_en_password(cls, valor: str) -> str:
        if any(caracter.isspace() for caracter in valor):
            raise ValueError("La contraseña no puede contener espacios.")
        return valor


# ---------------------------------------------------------------------
# FUNCIONES AUXILIARES
# ---------------------------------------------------------------------

class PerfilBody(BaseModel):
    nombre: str | None = Field(default=None, min_length=1, max_length=80)
    telefono: str | None = Field(default=None, max_length=30)
    ciudad: str | None = Field(default=None, max_length=80)
    bio: str | None = Field(default=None, max_length=300)
    fecha_nacimiento: str | None = Field(default=None, min_length=10, max_length=10)
    # URL https o data URI "data:image/jpeg;base64,..."; "" quita la foto.
    foto: str | None = None

    @field_validator("fecha_nacimiento")
    @classmethod
    def validar_fecha_nacimiento(cls, valor):
        if valor is None or not valor.strip():
            return valor
        return validar_fecha_nacimiento_adulto(valor.strip())

    @field_validator("foto")
    @classmethod
    def validar_foto(cls, v):
        if v is None or v == "":
            return v
        if len(v) > MAX_FOTO_BYTES:
            raise ValueError("La foto es demasiado pesada.")
        if v.startswith("https://"):
            return v
        if re.match(r"^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$", v):
            try:
                base64.b64decode(v.split(",", 1)[1], validate=True)
            except Exception:
                raise ValueError("Foto inválida.")
            return v
        raise ValueError("Foto inválida.")



class LicenciaConducirBody(BaseModel):
    imagen: str = Field(min_length=100, max_length=MAX_LICENCIA_BYTES)
    consentimiento_analisis_ia: bool

    @field_validator("imagen")
    @classmethod
    def validar_imagen_licencia(cls, valor: str) -> str:
        patron = r"^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$"
        if not re.match(patron, valor):
            raise ValueError("Subí una imagen JPEG, PNG o WebP válida.")
        try:
            contenido = base64.b64decode(valor.split(",", 1)[1], validate=True)
        except Exception:
            raise ValueError("La imagen de la licencia no es válida.")
        if len(contenido) > MAX_LICENCIA_BYTES:
            raise ValueError("La imagen de la licencia es demasiado pesada.")
        return valor



class PerfilConductorBody(BaseModel):
    # marca_modelo queda por compatibilidad con clientes anteriores.
    marca_modelo: str | None = Field(default=None, min_length=2, max_length=100)
    marca: str | None = Field(default=None, min_length=2, max_length=60)
    modelo: str | None = Field(default=None, min_length=1, max_length=80)
    version: str | None = Field(default=None, max_length=80)
    tipo_vehiculo: Literal["auto", "colectivo", "trafic", "camion"] = "auto"
    asientos_pasajeros: int = Field(default=4, ge=1, le=60)
    anio: int = Field(ge=1970, le=date.today().year + 1)
    patente: str = Field(min_length=6, max_length=10)
    color: str = Field(default="", max_length=40)
    foto_vehiculo: str = Field(min_length=100, max_length=MAX_FOTO_VEHICULO_BYTES)

    @field_validator("marca_modelo", "marca", "modelo", "version")
    @classmethod
    def recortar_texto_vehiculo(cls, valor: str | None) -> str | None:
        return valor.strip() or None if valor is not None else None

    @field_validator("color")
    @classmethod
    def normalizar_color(cls, valor: str) -> str:
        return valor.strip()

    @model_validator(mode="after")
    def normalizar_identidad_vehiculo(self):
        if bool(self.marca) != bool(self.modelo):
            raise ValueError("Para identificar el vehículo indicá marca y modelo.")
        if self.marca and self.modelo:
            combinado = f"{self.marca} {self.modelo}"
            if len(combinado) > 100:
                raise ValueError("La combinación de marca y modelo es demasiado larga.")
            self.marca_modelo = combinado
        elif not self.marca_modelo:
            raise ValueError("Seleccioná la marca y el modelo del vehículo.")
        return self

    @field_validator("patente")
    @classmethod
    def normalizar_patente(cls, valor: str) -> str:
        return normalizar_patente(valor)

    @field_validator("foto_vehiculo")
    @classmethod
    def validar_foto_vehiculo(cls, valor: str | None) -> str | None:
        if valor is None:
            return None
        patron = r"^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$"
        if not re.match(patron, valor):
            raise ValueError("La foto del vehículo debe ser JPEG, PNG o WebP.")
        try:
            contenido = base64.b64decode(valor.split(",", 1)[1], validate=True)
        except Exception:
            raise ValueError("La foto del vehículo no es válida.")
        if len(contenido) > MAX_FOTO_VEHICULO_BYTES:
            raise ValueError("La foto del vehículo es demasiado pesada.")
        return valor



class VehiculoConductorBody(PerfilConductorBody):
    """Alta de un vehículo con los mismos controles de identidad y foto."""


class ActualizarVehiculoConductorBody(PerfilConductorBody):
    """Edición optimista: la revisión impide sobrescribir cambios de otra sesión."""
    revision: int = Field(ge=1)
    asientos_pasajeros: int | None = Field(default=None, ge=1, le=60)
    foto_vehiculo: str | None = Field(default=None, max_length=MAX_FOTO_VEHICULO_BYTES)




class RolesBody(BaseModel):
    """Roles que la cuenta desea mantener habilitados."""

    roles: list[Literal["conductor", "pasajero"]] = Field(min_length=0)



class RefreshSessionBody(BaseModel):
    """Refresh token opaco de un solo uso para renovar la sesión."""
    refresh_token: str = Field(min_length=40, max_length=200)


class RevocarRefreshBody(BaseModel):
    """Refresh token usado para cerrar una sesión cuando el access venció."""
    refresh_token: str = Field(min_length=40, max_length=200)
