# Archivo: backend/modulos/viajes/asientos.py
"""Diseño y normalización del plano de asientos del vehículo."""
from __future__ import annotations

import json
import math
import re
import unicodedata

LAYOUT_ASIENTOS_POR_DEFECTO = [
    {"id": "driver", "etiqueta": "Conductor", "rol": "conductor", "x": 13.75, "y": 44.5, "width": 25.5, "height": 16.065},
    {"id": "front_right", "etiqueta": "Acompañante", "rol": "pasajero", "x": 59.75, "y": 44.5, "width": 25.5, "height": 16.065},
    {"id": "rear_left", "etiqueta": "Trasero izquierdo", "rol": "pasajero", "x": 11.25, "y": 73.9675, "width": 25.5, "height": 16.065},
    {"id": "rear_middle", "etiqueta": "Trasero central", "rol": "pasajero", "x": 37.25, "y": 73.9675, "width": 25.5, "height": 16.065},
    {"id": "rear_right", "etiqueta": "Trasero derecho", "rol": "pasajero", "x": 63.25, "y": 73.9675, "width": 25.5, "height": 16.065},
]


def modelo_para_layout(tipo_vehiculo: object, modelo: object = None) -> object:
    """Aplica la misma precedencia de publicación: tipo explícito antes que marca/modelo."""
    if tipo_vehiculo in {"colectivo", "trafic", "camion"}:
        return tipo_vehiculo
    return modelo


def _contiene_termino(texto: str, termino: str) -> bool:
    """Evita clasificar modelos por fragmentos accidentales dentro de otras palabras."""
    return re.search(
        rf"(?<![a-z0-9]){re.escape(termino)}(?![a-z0-9])",
        texto,
    ) is not None


def clasificar_tipo_vehiculo(modelo: object = None) -> str:
    """Clasifica el modelo informado por el conductor con coincidencias de palabra completa."""
    texto = unicodedata.normalize("NFD", str(modelo or "").casefold())
    texto = "".join(caracter for caracter in texto if unicodedata.category(caracter) != "Mn")

    if any(_contiene_termino(texto, token) for token in (
        "colectivo", "microbus", "minibus", "omnibus", "autobus", "bus",
        "transporte", "escolar",
    )):
        return "transporte"

    if any(_contiene_termino(texto, token) for token in ("camion", "truck", "lorry", "tractocamion")):
        return "camion"
    if any(_contiene_termino(texto, token) for token in (
        "trafic", "traffic", "sprinter", "master", "ducato", "combi", "furgon",
        "utilitario", "van", "transit", "transporter", "jumper", "boxer", "kangoo",
        "partner", "berlingo", "fiorino", "doblo", "daily", "jumpy", "expert", "scudo",
        "camioneta", "pickup", "pick-up", "pick up", "suv", "hilux", "ranger", "amarok",
        "frontier", "s10", "oroch", "ecosport", "duster", "spin", "zafira",
        "suran", "monovolumen", "minivan", "mpv",
    )):
        return "utilitario"
    return "auto"


def calcular_aspecto_vehiculo(tipo: str, filas_traseras: int) -> float:
    """Mantiene consistentes el tamaño de la carrocería y las proporciones de las plazas."""
    filas = max(0, int(filas_traseras))
    if tipo == "auto":
        return max(0.46, 0.70 - max(0, filas - 2) * 0.035)
    if tipo == "utilitario":
        return max(0.40, 0.68 - max(0, filas - 2) * 0.025)
    if tipo == "camion":
        return 0.82
    return max(0.18, 0.68 - max(0, filas - 2) * 0.035)


def _ajustar_layout_a_plano_dinamico(layout: list[dict]) -> list[dict]:
    """Escala solo las coordenadas verticales para conservar tamaño y distancia entre plazas."""
    if not layout:
        return layout

    unidades_por_porcentaje = 406.0 / 100.0
    base_cabina_inferior = 352.0
    margen_interior = 8.0
    espacio_maletero = 54.0
    extension_visual_asiento = 1.175

    limite_inferior_asientos = max(
        float(asiento["y"]) * unidades_por_porcentaje
        + float(asiento["height"]) * unidades_por_porcentaje * extension_visual_asiento
        for asiento in layout
    )
    cabina_inferior = max(
        base_cabina_inferior,
        limite_inferior_asientos + margen_interior,
    )
    alto_plano = max(406.0, cabina_inferior + espacio_maletero)
    factor_vertical = 406.0 / alto_plano

    return [
        {
            **asiento,
            "y": float(asiento["y"]) * factor_vertical,
            "height": float(asiento["height"]) * factor_vertical,
        }
        for asiento in layout
    ]


def generar_layout_asientos(cantidad_pasajeros: int, modelo_vehiculo: object = None) -> list[dict]:
    """Genera plazas conservando la separación y extendiendo el plano según la cantidad de filas."""
    cantidad = max(1, min(60, int(cantidad_pasajeros)))
    tipo = clasificar_tipo_vehiculo(modelo_vehiculo)
    if tipo == "camion":
        cantidad = min(cantidad, 2)
        ancho = 18.0
        alto = ancho * 0.9 * 0.76
        y = 43.25
        layout = [
            {
                "id": "driver", "etiqueta": "Conductor", "rol": "conductor",
                "x": 23.5 - ancho / 2, "y": y, "width": ancho, "height": alto,
            },
        ]
        if cantidad >= 2:
            layout.append({
                "id": "front_middle", "etiqueta": "Acompañante central", "rol": "pasajero",
                "x": 51 - ancho / 2, "y": y, "width": ancho, "height": alto,
            })
        layout.append({
            "id": "front_right", "etiqueta": "Acompañante derecho", "rol": "pasajero",
            "x": 79 - ancho / 2, "y": y, "width": ancho, "height": alto,
        })
        return _ajustar_layout_a_plano_dinamico(layout)

    columnas = 4 if tipo == "transporte" else 3
    filas = math.ceil(max(0, cantidad - 1) / columnas)

    # La geometría de la plaza se fija al modelo de referencia de cinco plazas.
    # No reducimos ancho/alto por tener una plaza menos; solo redistribuimos las filas.
    aspecto_asiento = 0.70 if tipo == "auto" else 0.68
    ancho_base = 17.5 if tipo == "transporte" else 25.5
    ancho_delantero = 21.5 if tipo == "transporte" else 25.5
    alto_delantero = ancho_delantero * 0.9 * aspecto_asiento
    alto_asiento = ancho_base * 0.9 * aspecto_asiento
    y_delantero_base = 44.5 if tipo == "auto" else 43.25
    # La ubicación de la fila delantera es estable para todas las capacidades.
    # Las filas extra se añaden hacia atrás y la carrocería crece para contenerlas.
    y_delantero = y_delantero_base
    layout = [
        {
            "id": "driver", "etiqueta": "Conductor", "rol": "conductor",
            "x": 26.5 - ancho_delantero / 2, "y": y_delantero,
            "width": ancho_delantero, "height": alto_delantero,
        },
        {
            "id": "front_right", "etiqueta": "Acompañante", "rol": "pasajero",
            "x": 72.5 - ancho_delantero / 2, "y": y_delantero,
            "width": ancho_delantero, "height": alto_delantero,
        },
    ]

    restantes = cantidad - 1
    if restantes <= 0:
        return _ajustar_layout_a_plano_dinamico(layout)

    # La primera fila trasera conserva la separación actual; todas las filas
    # posteriores mantienen el mismo paso entre butacas, sin comprimirlas.
    inicio_trasero = 72.0 + (20.0 - alto_asiento) / 2
    separacion_filas = alto_asiento + (10.0 if tipo == "transporte" else 9.0)

    for fila in range(filas):
        cantidad_en_fila = min(columnas, restantes - fila * columnas)
        if columnas == 4:
            if cantidad_en_fila == 1:
                posiciones = [("middle", "central", 50)]
            elif cantidad_en_fila == 2:
                posiciones = [
                    ("middle_left", "central izquierdo", 39),
                    ("middle_right", "central derecho", 61),
                ]
            elif cantidad_en_fila == 3:
                posiciones = [
                    ("left", "izquierdo", 18), ("middle_left", "central", 50),
                    ("right", "derecho", 82),
                ]
            else:
                posiciones = [
                    ("left", "izquierdo", 18), ("middle_left", "central izquierdo", 38),
                    ("middle_right", "central derecho", 62), ("right", "derecho", 82),
                ]
        else:
            if cantidad_en_fila == 1:
                posiciones = [("middle", "central", 50)]
            elif cantidad_en_fila == 2:
                posiciones = [("left", "izquierdo", 26), ("right", "derecho", 74)]
            else:
                posiciones = [
                    ("left", "izquierdo", 24), ("middle", "central", 50),
                    ("right", "derecho", 76),
                ]

        y = inicio_trasero + fila * separacion_filas
        prefijo = "rear" if fila == 0 else f"rear_{fila + 1}"
        etiqueta_fila = "Trasero" if fila == 0 else f"Fila {fila + 2}"
        for sufijo, etiqueta, centro in posiciones:
            layout.append({
                "id": f"{prefijo}_{sufijo}",
                "etiqueta": f"{etiqueta_fila} {etiqueta}",
                "rol": "pasajero",
                "x": centro - ancho_base / 2,
                "y": y,
                "width": ancho_base,
                "height": alto_asiento,
            })
    return _ajustar_layout_a_plano_dinamico(layout)


def normalizar_layout_asientos(valor: object) -> list[dict]:
    """Normaliza la distribución del vehículo; viajes viejos usan cuatro plazas de pasajero."""
    candidato = valor
    if isinstance(valor, str):
        try:
            candidato = json.loads(valor)
        except (TypeError, ValueError):
            candidato = None
    if not isinstance(candidato, list):
        return [dict(asiento) for asiento in LAYOUT_ASIENTOS_POR_DEFECTO]

    resultado: list[dict] = []
    identificadores: set[str] = set()
    for item in candidato:
        if not isinstance(item, dict):
            continue
        identificador = item.get("id")
        rol = item.get("rol")
        etiqueta = item.get("etiqueta") or item.get("label") or identificador
        if not isinstance(identificador, str) or not identificador.strip() or identificador in identificadores:
            continue
        if rol not in ("conductor", "pasajero"):
            continue
        try:
            x, y = float(item["x"]), float(item["y"])
            ancho, alto = float(item["width"]), float(item["height"])
        except (KeyError, TypeError, ValueError):
            continue
        if not all(math.isfinite(n) for n in (x, y, ancho, alto)):
            continue
        if x < 0 or y < 0 or ancho <= 0 or alto <= 0 or x + ancho > 100 or y + alto > 100:
            continue
        resultado.append({
            "id": identificador.strip(),
            "etiqueta": str(etiqueta),
            "rol": rol,
            "x": x, "y": y, "width": ancho, "height": alto,
        })
        identificadores.add(identificador)
    if not resultado or not any(asiento["rol"] == "pasajero" for asiento in resultado):
        return [dict(asiento) for asiento in LAYOUT_ASIENTOS_POR_DEFECTO]
    if not any(asiento["rol"] == "conductor" for asiento in resultado):
        resultado.insert(0, dict(LAYOUT_ASIENTOS_POR_DEFECTO[0]))
    return resultado


