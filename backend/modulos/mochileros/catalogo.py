# Archivo: backend/modulos/mochileros/catalogo.py
"""Catálogo inicial de destinos y medallas de Mochileros."""
from __future__ import annotations

from math import asin, cos, radians, sin, sqrt

# El radio representa la zona física del destino. La precisión del GPS se
# valida por separado y debe ser igual o menor a 20 metros.
DESTINOS: tuple[dict[str, object], ...] = (
    {"id": "obelisco", "nombre": "Obelisco", "localidad": "Buenos Aires", "provincia": "Buenos Aires", "latitud": -34.6037, "longitud": -58.3816, "radio_m": 130, "medalla": "corazon_buenos_aires", "nombre_medalla": "Corazón porteño"},
    {"id": "cataratas_iguazu", "nombre": "Cataratas del Iguazú", "localidad": "Puerto Iguazú", "provincia": "Misiones", "latitud": -25.6953, "longitud": -54.4367, "radio_m": 220, "medalla": "maravilla_natural", "nombre_medalla": "Maravilla natural"},
    {"id": "quebrada_humahuaca", "nombre": "Quebrada de Humahuaca", "localidad": "Purmamarca", "provincia": "Jujuy", "latitud": -23.7467, "longitud": -65.4995, "radio_m": 250, "medalla": "colores_del_norte", "nombre_medalla": "Colores del norte"},
    {"id": "salinas_grandes", "nombre": "Salinas Grandes", "localidad": "Salinas Grandes", "provincia": "Jujuy", "latitud": -23.6378, "longitud": -65.8686, "radio_m": 300, "medalla": "mar_de_sal", "nombre_medalla": "Mar de sal"},
    {"id": "cerro_siete_colores", "nombre": "Cerro de los Siete Colores", "localidad": "Purmamarca", "provincia": "Jujuy", "latitud": -23.7461, "longitud": -65.4990, "radio_m": 180, "medalla": "siete_colores", "nombre_medalla": "Siete colores"},
    {"id": "anfiteatro_talampaya", "nombre": "Parque Nacional Talampaya", "localidad": "Villa Unión", "provincia": "La Rioja", "latitud": -29.7998, "longitud": -67.8275, "radio_m": 350, "medalla": "tierra_roja", "nombre_medalla": "Tierra roja"},
    {"id": "puente_inca", "nombre": "Puente del Inca", "localidad": "Las Heras", "provincia": "Mendoza", "latitud": -32.8240, "longitud": -69.9060, "radio_m": 180, "medalla": "huella_andina", "nombre_medalla": "Huella andina"},
    {"id": "aconcagua", "nombre": "Parque Provincial Aconcagua", "localidad": "Las Heras", "provincia": "Mendoza", "latitud": -32.6532, "longitud": -70.0109, "radio_m": 350, "medalla": "cumbre_andina", "nombre_medalla": "Cumbre andina"},
    {"id": "lago_nahuel_huapi", "nombre": "Lago Nahuel Huapi", "localidad": "Bariloche", "provincia": "Río Negro", "latitud": -41.0960, "longitud": -71.3980, "radio_m": 260, "medalla": "patagonia_azul", "nombre_medalla": "Patagonia azul"},
    {"id": "glaciar_perito_moreno", "nombre": "Glaciar Perito Moreno", "localidad": "El Calafate", "provincia": "Santa Cruz", "latitud": -50.4960, "longitud": -73.1370, "radio_m": 400, "medalla": "gigante_de_hielo", "nombre_medalla": "Gigante de hielo"},
    {"id": "fin_del_mundo", "nombre": "Fin del Mundo", "localidad": "Ushuaia", "provincia": "Tierra del Fuego", "latitud": -54.8019, "longitud": -68.3030, "radio_m": 250, "medalla": "fin_del_mundo", "nombre_medalla": "Fin del mundo"},
    {"id": "peninsula_valdes", "nombre": "Península Valdés", "localidad": "Puerto Pirámides", "provincia": "Chubut", "latitud": -42.5700, "longitud": -64.2750, "radio_m": 400, "medalla": "vida_marina", "nombre_medalla": "Vida marina"},
    {"id": "cordoba_capital", "nombre": "Manzana Jesuítica", "localidad": "Córdoba", "provincia": "Córdoba", "latitud": -31.4167, "longitud": -64.1833, "radio_m": 180, "medalla": "rincon_cordobes", "nombre_medalla": "Rincón cordobés"},
)

DESTINOS_POR_ID = {str(destino["id"]): destino for destino in DESTINOS}


def distancia_metros(latitud_a: float, longitud_a: float, latitud_b: float, longitud_b: float) -> float:
    """Calcula la distancia geodésica aproximada entre dos coordenadas."""
    radio_tierra_m = 6_371_000
    diferencia_latitud = radians(latitud_b - latitud_a)
    diferencia_longitud = radians(longitud_b - longitud_a)
    a = (
        sin(diferencia_latitud / 2) ** 2
        + cos(radians(latitud_a))
        * cos(radians(latitud_b))
        * sin(diferencia_longitud / 2) ** 2
    )
    return radio_tierra_m * 2 * asin(sqrt(a))


def buscar_destino(destino_id: str) -> dict[str, object] | None:
    """Devuelve un destino del catálogo, sin aceptar coordenadas del cliente."""
    return DESTINOS_POR_ID.get(destino_id)
