# Archivo: backend/test_reglas_pasajero.py
# ¿Para qué sirve? Comprueba las reglas del backend para los pasajeros sin cuenta en una reserva.
# ¿Qué hace? Verifica el rango de edad permitido y que una persona adulta válida sea normalizada.

from datetime import date

import pytest
from modulos.viajes.errores import ErrorReglaViaje
from modulos.viajes.modelos import PasajeroBody
from modulos.viajes.servicios import normalizar_pasajero


# Construye una fecha de nacimiento con una edad exacta para evitar tests dependientes del calendario.
def fecha_hace_anios(anios: int) -> str:
    hoy = date.today()
    try:
        return hoy.replace(year=hoy.year - anios).isoformat()
    except ValueError:
        return hoy.replace(year=hoy.year - anios, day=28).isoformat()


# Crea un pasajero externo con los campos requeridos por el contrato de la API.
def pasajero_con_fecha(fecha: str) -> PasajeroBody:
    return PasajeroBody(
        nombre="Persona",
        apellido="Invitada",
        fecha_nacimiento=fecha,
        nacionalidad="Argentina",
        genero="Prefiero no decir",
    )


def test_rechaza_pasajero_menor_de_18_anios():
    with pytest.raises(ErrorReglaViaje) as error:
        normalizar_pasajero(None, "usuario-propietario", pasajero_con_fecha(fecha_hace_anios(17)))

    assert error.value.codigo == "dato_invalido"
    assert "18 años" in error.value.mensaje


def test_rechaza_pasajero_de_100_anios_o_mas():
    with pytest.raises(ErrorReglaViaje) as error:
        normalizar_pasajero(None, "usuario-propietario", pasajero_con_fecha(fecha_hace_anios(100)))

    assert error.value.codigo == "dato_invalido"
    assert "99 años" in error.value.mensaje


def test_acepta_pasajero_entre_18_y_99_anios():
    resultado = normalizar_pasajero(
        None,
        "usuario-propietario",
        pasajero_con_fecha(fecha_hace_anios(18)),
    )

    assert resultado["tiene_cuenta"] is False
    assert resultado["fecha_nacimiento"] == fecha_hace_anios(18)
