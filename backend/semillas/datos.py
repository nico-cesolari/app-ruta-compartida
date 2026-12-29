# Archivo: backend/semillas/datos.py
"""Datos inmutables del escenario de demostración de Ruta Compartida."""
from __future__ import annotations

from dataclasses import dataclass

# Fecha ficticia usada solo por las cuentas de demostración.
FECHA_NACIMIENTO_DEMO = "1995-01-01"

@dataclass(frozen=True)
class DatosDemo:
    conductor: dict[str, str]
    conductora: dict[str, str]
    pasajero: dict[str, str]
    pasajero_dos: dict[str, str]
    coords: dict[str, tuple[float, float]]
    evento_penas: str
    evento_trigo: str
    evento_futbol: str
    viaje_ida: str
    viaje_evento_ida: str
    viaje_evento_vuelta: str
    viaje_bell_ville: str

def crear_datos_demo() -> DatosDemo:
    conductor = {
        "google_id": "local-demo-conductor",
        "email": "conductor@rutacompartida.demo",
        "nombre": "Mateo Ríos",
        "ciudad": "Villa María",
        "fecha_nacimiento": FECHA_NACIMIENTO_DEMO,
        "foto": "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=320&h=320&fit=crop&crop=faces&auto=format&q=85",
    }
    conductora = {
        "google_id": "local-demo-conductora",
        "email": "conductora@rutacompartida.demo",
        "nombre": "Lucía Fernández",
        "ciudad": "Villa María",
        "fecha_nacimiento": FECHA_NACIMIENTO_DEMO,
        "foto": "https://images.unsplash.com/photo-1526080652727-5b77f74eacd2?w=320&h=320&fit=crop&crop=faces&auto=format&q=85",
    }
    pasajero = {
        "google_id": "local-demo-pasajero",
        "email": "pasajero@rutacompartida.demo",
        "nombre": "Nicolás Cesolari",
        "fecha_nacimiento": FECHA_NACIMIENTO_DEMO,
        "foto": "https://images.unsplash.com/photo-1527980965255-d3b416303d12?w=320&h=320&fit=crop&crop=faces&auto=format&q=85",
    }
    pasajero_dos = {
        "google_id": "local-demo-pasajero2",
        "email": "pasajero2@rutacompartida.demo",
        "nombre": "Sofía Gómez",
        "fecha_nacimiento": FECHA_NACIMIENTO_DEMO,
        "foto": "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=320&h=320&fit=crop&crop=faces&auto=format&q=85",
    }

    coords = {
        "villa_maria": (-32.4075, -63.2402),
        "cordoba": (-31.4201, -64.1888),
        "leones": (-32.6617, -62.2968),
        "bell_ville": (-32.6267, -62.6883),
        "anfiteatro_vm": (-32.4112, -63.2443),
        "rosario": (-32.9442, -60.6505),
    }

    evento_peñas = "demo-evento-penas"
    evento_trigo = "demo-evento-trigo"
    evento_futbol = "demo-evento-futbol"
    viaje_ida = "demo-viaje-vm-cordoba"
    viaje_evento_ida = "demo-viaje-trigo-ida"
    viaje_evento_vuelta = "demo-viaje-trigo-vuelta"
    viaje_bell_ville = "demo-viaje-vm-bell-ville"
    return DatosDemo(
        conductor=conductor,
        conductora=conductora,
        pasajero=pasajero,
        pasajero_dos=pasajero_dos,
        coords=coords,
        evento_penas=evento_peñas,
        evento_trigo=evento_trigo,
        evento_futbol=evento_futbol,
        viaje_ida=viaje_ida,
        viaje_evento_ida=viaje_evento_ida,
        viaje_evento_vuelta=viaje_evento_vuelta,
        viaje_bell_ville=viaje_bell_ville,
    )
