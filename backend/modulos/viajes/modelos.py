# Archivo: backend/modulos/viajes/modelos.py
"""Modelos de entrada y validación de los endpoints del backend."""
from __future__ import annotations

from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

from compartido.moneda import obtener_adaptador

class SolicitudViajeBody(BaseModel):
    origen: str = Field(min_length=2, max_length=240)
    destino: str = Field(min_length=2, max_length=240)
    # Acepta AAAA-MM-DD cuando no se especifica hora y el ISO datetime legado.
    fecha_salida: str = Field(min_length=10, max_length=40)
    hora_salida: str | None = Field(default=None, pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")
    cantidad_pasajeros: int = Field(default=1, ge=1, le=4)
    origen_latitud: float | None = Field(default=None, ge=-90, le=90)
    origen_longitud: float | None = Field(default=None, ge=-180, le=180)
    destino_latitud: float | None = Field(default=None, ge=-90, le=90)
    destino_longitud: float | None = Field(default=None, ge=-180, le=180)
    evento_id: str | None = Field(default=None, max_length=64)

    @field_validator("evento_id")
    @classmethod
    def normalizar_evento_id(cls, valor: str | None) -> str | None:
        if valor is None:
            return None
        normalizado = valor.strip()
        return normalizado or None

    @model_validator(mode="after")
    def validar_pares_de_coordenadas(self) -> "SolicitudViajeBody":
        for latitud, longitud, etiqueta in (
            (self.origen_latitud, self.origen_longitud, "origen"),
            (self.destino_latitud, self.destino_longitud, "destino"),
        ):
            if (latitud is None) != (longitud is None):
                raise ValueError(f"Las coordenadas de {etiqueta} deben enviarse juntas.")
        return self


class EventoBody(BaseModel):
    nombre: str = Field(min_length=2, max_length=160)
    ubicacion: str = Field(min_length=2, max_length=240)
    fecha_inicio: str | None = None
    descripcion: str = Field(default="", max_length=1000)
    imagen_url: str | None = Field(default=None, max_length=1000)
    icono: str | None = Field(default=None, max_length=40)


class ViajeBody(BaseModel):
    fecha_salida: str
    # Snapshot visto por el cliente. Opcional para compatibilidad con versiones anteriores.
    moneda_codigo: str | None = Field(default=None, min_length=3, max_length=3)
    origen_tipo: Literal["lugar", "evento"] = "lugar"
    origen: str | None = Field(default=None, max_length=240)
    origen_evento_id: str | None = None
    destino_tipo: Literal["lugar", "evento"] = "lugar"
    destino: str | None = Field(default=None, max_length=240)
    destino_evento_id: str | None = None
    asientos_totales: int = Field(ge=1, le=60)
    precio_por_asiento: Decimal = Field(
        default=Decimal("0.00"), ge=0, le=Decimal("10000000"),
        max_digits=12, decimal_places=4,
    )
    descripcion: str = Field(default="", max_length=2000)
    acepta_paquetes: bool = False
    acepta_equipaje: bool = False
    acepta_mascotas: bool = False
    condiciones_mascotas: str = Field(default="", max_length=500)
    acepta_bebes: bool = False
    condiciones_bebes: str = Field(default="", max_length=500)
    # ID del vehículo propio elegido; opcional para clientes anteriores.
    vehiculo_id: str | None = Field(default=None, min_length=1, max_length=64)
    tipo_vehiculo: Literal["auto", "colectivo", "trafic", "camion"] = "auto"
    metodos_pago: list[Literal["efectivo", "transferencia", "mercadopago"]] = Field(
        default_factory=lambda: ["efectivo"], min_length=1, max_length=3
    )
    layout_asientos: list[dict] | None = None
    asientos_no_disponibles: list[str] = Field(default_factory=list, max_length=60)
    asientos_ocupados_conductor: list[str] = Field(default_factory=list, max_length=60)
    origen_latitud: float | None = Field(default=None, ge=-90, le=90)
    origen_longitud: float | None = Field(default=None, ge=-180, le=180)
    destino_latitud: float | None = Field(default=None, ge=-90, le=90)
    destino_longitud: float | None = Field(default=None, ge=-180, le=180)
    paradas: list[str] = Field(default_factory=list, max_length=20)
    reserva_automatica: bool = False
    polyline_ruta: str | None = Field(default=None, max_length=250000)


    @model_validator(mode="after")
    def validar_pares_de_coordenadas(self):
        """Evita persistir ubicaciones parciales que luego no pueden dibujarse en el mapa."""
        pares = (
            (self.origen_latitud, self.origen_longitud, "origen"),
            (self.destino_latitud, self.destino_longitud, "destino"),
        )
        for latitud, longitud, nombre in pares:
            if (latitud is None) != (longitud is None):
                raise ValueError(
                    f"La latitud y longitud del {nombre} deben informarse juntas."
                )
        return self

    @field_validator("moneda_codigo", mode="before")
    @classmethod
    def normalizar_codigo_moneda(cls, valor: str | None) -> str | None:
        """Normaliza el snapshot ISO recibido sin aceptar códigos vacíos."""
        if valor is None:
            return None
        if not isinstance(valor, str):
            raise ValueError("El código de moneda debe ser texto.")
        codigo = valor.strip().upper()
        if not codigo:
            raise ValueError("El código de moneda no puede estar vacío.")
        return codigo

    @field_validator("precio_por_asiento")
    @classmethod
    def validar_precision_de_moneda(cls, valor: Decimal) -> Decimal:
        """Valida los decimales según el adapter activo para nuevas publicaciones."""
        precision = obtener_adaptador().decimales
        decimales_ingresados = max(0, -valor.as_tuple().exponent)
        if decimales_ingresados > precision:
            raise ValueError(
                f"La moneda activa admite hasta {precision} decimales por asiento."
            )
        return valor


class LoteViajesBody(BaseModel):
    """Publica una configuración para varios días con atomicidad."""
    viaje: ViajeBody
    fechas_salida: list[str] = Field(min_length=1, max_length=31)

    @field_validator("fechas_salida")
    @classmethod
    def validar_fechas_unicas(cls, fechas: list[str]) -> list[str]:
        normalizadas = [fecha.strip() for fecha in fechas]
        if any(not fecha for fecha in normalizadas):
            raise ValueError("Cada fecha debe estar completa.")
        if len(set(normalizadas)) != len(normalizadas):
            raise ValueError("No repitas una fecha de salida.")
        return normalizadas


class PuntoRutaAlternativasBody(BaseModel):
    nombre: str = Field(min_length=2, max_length=240)
    latitud: float | None = Field(default=None, ge=-90, le=90)
    longitud: float | None = Field(default=None, ge=-180, le=180)

    @model_validator(mode="after")
    def validar_coordenadas(self):
        if (self.latitud is None) != (self.longitud is None):
            raise ValueError("Las coordenadas deben enviarse juntas.")
        return self


class RutasAlternativasBody(BaseModel):
    origen: PuntoRutaAlternativasBody
    destino: PuntoRutaAlternativasBody


class GestionarAsientosBody(BaseModel):
    """Estado de los asientos que administra su conductor."""
    asientos_no_disponibles: list[str] = Field(default_factory=list, max_length=60)
    asientos_ocupados_conductor: list[str] = Field(default_factory=list, max_length=60)


class PasajeroBody(BaseModel):
    usuario_id: str | None = Field(default=None, max_length=180)
    nombre: str = Field(min_length=1, max_length=80)
    apellido: str = Field(default="", max_length=80)
    fecha_nacimiento: str | None = Field(default=None, max_length=10)
    nacionalidad: str | None = Field(default=None, max_length=80)
    genero: str | None = Field(default=None, max_length=40)
    metodo_pago: Literal["efectivo", "transferencia", "mercadopago"] | None = None


class ParadaBody(BaseModel):
    nombre: str = Field(min_length=2, max_length=160)
    latitud: float | None = Field(default=None, ge=-90, le=90)
    longitud: float | None = Field(default=None, ge=-180, le=180)


class EstadoParadaBody(BaseModel):
    estado: Literal["pendiente", "completada"]


class ConfirmacionPrevencionViajeBody(BaseModel):
    """Declaración explícita del conductor antes de iniciar el viaje."""
    cinturones: bool
    documentacion: bool
    luces: bool
    alcohol: bool
    menores: bool
    capacidad: bool
    velocidad: bool
    atencion: bool
    vehiculo: bool


class PosicionGPSBody(BaseModel):
    latitud: float = Field(ge=-90, le=90)
    longitud: float = Field(ge=-180, le=180)
    rumbo: float | None = Field(default=None, ge=0, le=360)
    velocidad: float | None = Field(default=None, ge=0, le=120)
    precision_m: float | None = Field(default=None, ge=0, le=10000)


class SolicitudBody(BaseModel):
    cantidad_asientos: int = Field(ge=1, le=60)
    motivo_viaje: Literal["trabajo", "deporte", "conciertos", "estudiantes", "visitas", "vacaciones", "medico", "otro"] = "otro"
    detalle_motivo_viaje: str = Field(default="", max_length=160)
    metodo_pago: Literal["efectivo", "transferencia", "mercadopago"] | None = None
    asientos_ids: list[str] | None = Field(default=None, max_length=60)
    pasajeros: list[PasajeroBody] = Field(default_factory=list, max_length=60)
    viaja_con_mascota: bool = False
    cantidad_mascotas: int = Field(default=0, ge=0, le=60)
    detalle_mascotas: str = Field(default="", max_length=400)
    viaja_con_bebe: bool = False
    cantidad_bebes: int = Field(default=0, ge=0, le=60)
    detalle_bebes: str = Field(default="", max_length=400)
    confirmo_condiciones_bebe: bool = False


class PuntoEncuentroBody(BaseModel):
    punto_encuentro: str = Field(min_length=2, max_length=240)
    latitud: float | None = Field(default=None, ge=-90, le=90)
    longitud: float | None = Field(default=None, ge=-180, le=180)

    @model_validator(mode="after")
    def validar_par_de_coordenadas(self) -> "PuntoEncuentroBody":
        if (self.latitud is None) != (self.longitud is None):
            raise ValueError("Las coordenadas del punto de encuentro deben enviarse juntas.")
        return self


class DecisionMasivaBody(BaseModel):
    solicitud_ids: list[str] = Field(min_length=1, max_length=100)
    accion: Literal["aceptar", "rechazar"]

# Archivo: backend/modulos/viajes/modelos.py

class EncuentroPasajeroBody(BaseModel):
    """Punto y horario de encuentro de un pasajero de una reserva."""

    pasajero_indice: int = Field(ge=0, lt=60)
    punto_encuentro: str = Field(min_length=2, max_length=240)
    hora_encuentro: str = Field(
        pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$"
    )
    latitud: float | None = Field(default=None, ge=-90, le=90)
    longitud: float | None = Field(default=None, ge=-180, le=180)

    @model_validator(mode="after")
    def validar_coordenadas(self) -> "EncuentroPasajeroBody":
        if (self.latitud is None) != (self.longitud is None):
            raise ValueError(
                "Las coordenadas del punto de encuentro deben enviarse juntas."
            )
        return self


class EncuentrosPasajerosBody(BaseModel):
    """Colección de encuentros individuales pertenecientes a una reserva."""

    encuentros: list[EncuentroPasajeroBody] = Field(
        default_factory=list,
        max_length=60,
    )

    @model_validator(mode="after")
    def validar_indices_unicos(self) -> "EncuentrosPasajerosBody":
        indices = [item.pasajero_indice for item in self.encuentros]
        if len(indices) != len(set(indices)):
            raise ValueError(
                "No puede haber más de un encuentro para el mismo pasajero."
            )
        return self


class DecisionSolicitudConductorBody(BaseModel):
    """Decisión individual del conductor sobre una solicitud recibida."""

    accion: Literal["aceptar", "rechazar"]
    motivo: str = Field(default="", max_length=240)
    encuentros: list[EncuentroPasajeroBody] = Field(
        default_factory=list,
        max_length=60,
    )

    @model_validator(mode="after")
    def validar_decision(self) -> "DecisionSolicitudConductorBody":
        indices = [item.pasajero_indice for item in self.encuentros]
        if len(indices) != len(set(indices)):
            raise ValueError(
                "No puede haber más de un encuentro para el mismo pasajero."
            )
        return self


class PropuestaParcialSolicitudBody(BaseModel):
    """Cantidad de asientos que el conductor está dispuesto a ofrecer."""

    cantidad_asientos: int = Field(ge=1, le=60)


class RespuestaPropuestaParcialBody(BaseModel):
    """Respuesta del organizador a una propuesta de reserva parcial."""

    accion: Literal["aceptar", "rechazar"]
    pasajeros_indices: list[int] = Field(default_factory=list, max_length=60)

    @model_validator(mode="after")
    def validar_respuesta(self) -> "RespuestaPropuestaParcialBody":
        if len(self.pasajeros_indices) != len(set(self.pasajeros_indices)):
            raise ValueError("No selecciones dos veces al mismo pasajero.")
        if any(indice < 0 for indice in self.pasajeros_indices):
            raise ValueError("Los índices de pasajeros no son válidos.")
        if self.accion == "aceptar" and not self.pasajeros_indices:
            raise ValueError("Seleccioná quiénes viajarán.")
        if self.accion == "rechazar" and self.pasajeros_indices:
            raise ValueError("No hace falta seleccionar pasajeros para rechazar.")
        return self


class CancelacionSolicitudConductorBody(BaseModel):
    """Motivo opcional de cancelación de una reserva por el conductor."""

    motivo: str = Field(default="", max_length=240)

class CalificacionBody(BaseModel):
    destinatario_id: str = Field(min_length=1, max_length=120)
    puntaje: int = Field(ge=1, le=5)
    comentario: str = Field(default="", max_length=500)
