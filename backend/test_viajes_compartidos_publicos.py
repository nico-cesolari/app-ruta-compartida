# Archivo: backend/test_viajes_compartidos_publicos.py
"""Pruebas de la ficha pública utilizada por los enlaces de viajes compartidos."""

from modulos.viajes.rutas.detalle import presentar_viaje_compartido


def test_ficha_compartida_expone_solo_datos_comerciales() -> None:
    viaje = {
        "id": "viaje-1",
        "estado": "publicado",
        "origen": "Villa María",
        "destino": "Córdoba",
        "fecha_salida": "2026-12-20T10:00:00-03:00",
        "asientos_disponibles": 3,
        "precio_por_asiento": 12500,
        "moneda_codigo": "ARS",
        "conductor_nombre": "Ana",
        "conductor_foto": "https://cdn.example/foto.jpg",
        "vehiculo_marca_modelo": "Toyota Corolla",
        "vehiculo_patente": "AA123BB",
        "conductor_id": "identificador-privado",
        "email": "privado@example.com",
        "telefono": "3510000000",
        "asientos_reservados": ["A1"],
    }

    resultado = presentar_viaje_compartido(viaje)

    assert resultado is not None
    assert resultado["id"] == "viaje-1"
    assert resultado["origen"] == "Villa María"
    assert resultado["conductor_nombre"] == "Ana"
    assert "vehiculo_patente" not in resultado
    assert "conductor_id" not in resultado
    assert "email" not in resultado
    assert "telefono" not in resultado
    assert "asientos_reservados" not in resultado


def test_ficha_compartida_no_expone_viajes_cerrados() -> None:
    assert presentar_viaje_compartido({"id": "cerrado", "estado": "cancelado"}) is None
    assert presentar_viaje_compartido({"id": "terminado", "estado": "finalizado"}) is None


def test_ficha_compartida_admite_un_viaje_completo_sin_patente() -> None:
    resultado = presentar_viaje_compartido({
        "id": "completo",
        "estado": "completo",
        "vehiculo_patente": "AA123BB",
        "asientos_disponibles": 0,
    })

    assert resultado == {
        "id": "completo",
        "estado": "completo",
        "asientos_disponibles": 0,
    }
