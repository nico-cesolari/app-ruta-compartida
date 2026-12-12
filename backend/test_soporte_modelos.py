# Archivo: backend/test_soporte_modelos.py
"""Pruebas unitarias de los contratos de entrada de soporte."""
import pytest
from pydantic import ValidationError

from modulos.soporte.modelos import (
    AdminLoginBody,
    ReporteActualizacion,
    TicketActualizacion,
    TicketNuevo,
)


def test_ticket_normaliza_texto_y_correo():
    ticket = TicketNuevo(
        nombre="  Ana Pérez  ",
        email="  ANA@EXAMPLE.COM ",
        tipo="reclamo",
        asunto="  No puedo reservar  ",
        descripcion="  La aplicación no me permite confirmar la reserva.  ",
    )

    assert ticket.nombre == "Ana Pérez"
    assert ticket.email == "ana@example.com"
    assert ticket.asunto == "No puedo reservar"
    assert ticket.descripcion == "La aplicación no me permite confirmar la reserva."
    assert ticket.origen == "mobile"


@pytest.mark.parametrize("email", ["", "sin-arroba", "ana@", "@example.com", "ana@example"])
def test_ticket_rechaza_correos_invalidos(email):
    with pytest.raises(ValidationError):
        TicketNuevo(
            nombre="Ana Pérez",
            email=email,
            tipo="reclamo",
            asunto="Problema al reservar",
            descripcion="No puedo confirmar la reserva.",
        )


def test_ticket_rechaza_tipo_fuera_del_catalogo():
    with pytest.raises(ValidationError):
        TicketNuevo(
            nombre="Ana Pérez",
            email="ana@example.com",
            tipo="fraude",
            asunto="Problema al reservar",
            descripcion="No puedo confirmar la reserva.",
        )


def test_actualizacion_normaliza_notas_ausentes_y_con_espacios():
    assert TicketActualizacion().notas_internas is None
    assert TicketActualizacion(notas_internas="  revisar  ").notas_internas == "revisar"
    assert TicketActualizacion(notas_internas=None).notas_internas == ""


def test_reporte_recorta_nota_interna():
    reporte = ReporteActualizacion(estado="revisado", nota_interna="  controlado  ")
    assert reporte.nota_interna == "controlado"


def test_login_rechaza_credenciales_vacias():
    with pytest.raises(ValidationError):
        AdminLoginBody(usuario="", contrasena="")
