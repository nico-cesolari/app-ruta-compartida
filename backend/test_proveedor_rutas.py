# Archivo: backend/test_proveedor_rutas.py
"""Pruebas del adaptador de rutas viales utilizado por el seguimiento GPS."""
from __future__ import annotations

import json
import urllib.error

import pytest

from modulos.viajes import proveedor_rutas


RESPUESTA_RUTAS_VALIDA = {
    "routes": [{
        "duration": "321.5s",
        "distanceMeters": 12345,
        "polyline": {"encodedPolyline": "ruta_codificada"},
    }],
}


def test_presentar_rutas_adapta_duracion_distancia_y_polyline() -> None:
    resultado = proveedor_rutas._presentar_rutas(RESPUESTA_RUTAS_VALIDA)

    assert resultado == {
        "eta_segundos": 321,
        "distancia_restante_m": 12345.0,
        "polyline": "ruta_codificada",
        "fuente_eta": "google_directions",
    }


def test_presentar_rutas_rechaza_respuestas_sin_geometria_vial() -> None:
    sin_polyline = {
        "routes": [{
            "duration": "300s",
            "distanceMeters": 1000,
            "polyline": {},
        }],
    }
    assert proveedor_rutas._presentar_rutas(sin_polyline) is None
    assert proveedor_rutas._presentar_rutas({"routes": []}) is None
    assert proveedor_rutas._presentar_rutas(None) is None


def test_presentar_rutas_rechaza_metricas_invalidas() -> None:
    respuesta = {
        "routes": [{
            "duration": "NaNs",
            "distanceMeters": 1000,
            "polyline": {"encodedPolyline": "ruta"},
        }],
    }
    assert proveedor_rutas._presentar_rutas(respuesta) is None


def test_solicitar_rutas_usa_compute_routes_y_mascara_de_campos(monkeypatch) -> None:
    llamadas = []

    class RespuestaSimulada:
        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def read(self):
            return json.dumps(RESPUESTA_RUTAS_VALIDA).encode("utf-8")

    def urlopen(solicitud, timeout):
        llamadas.append((solicitud, timeout))
        return RespuestaSimulada()

    monkeypatch.setattr(proveedor_rutas.urllib.request, "urlopen", urlopen)

    resultado = proveedor_rutas._solicitar_rutas(
        -32.4, -63.2, (-31.6, -62.8), "clave-routes",
    )

    solicitud, timeout = llamadas[0]
    cuerpo = json.loads(solicitud.data.decode("utf-8"))
    assert solicitud.full_url == proveedor_rutas.URL_COMPUTE_ROUTES
    assert solicitud.get_method() == "POST"
    assert solicitud.get_header("X-goog-api-key") == "clave-routes"
    assert solicitud.get_header("X-goog-fieldmask") == proveedor_rutas.MASCARA_CAMPOS_RUTA
    assert cuerpo["origin"]["location"]["latLng"] == {
        "latitude": -32.4, "longitude": -63.2,
    }
    assert cuerpo["destination"]["location"]["latLng"] == {
        "latitude": -31.6, "longitude": -62.8,
    }
    assert cuerpo["travelMode"] == "DRIVE"
    assert cuerpo["polylineEncoding"] == "ENCODED_POLYLINE"
    assert timeout == proveedor_rutas.TIEMPO_ESPERA_RUTAS_SEGUNDOS
    assert resultado == RESPUESTA_RUTAS_VALIDA


def test_rutas_prioriza_la_nueva_clave_y_acepta_alias_heredado(monkeypatch) -> None:
    claves_recibidas = []

    def solicitar(_latitud, _longitud, _destino, api_key):
        claves_recibidas.append(api_key)
        return RESPUESTA_RUTAS_VALIDA

    monkeypatch.setattr(proveedor_rutas, "_solicitar_rutas", solicitar)
    monkeypatch.setattr(
        proveedor_rutas,
        "_presentar_rutas",
        lambda datos: {"polyline": datos["routes"][0]["polyline"]["encodedPolyline"]},
    )
    monkeypatch.setenv("GOOGLE_ROUTES_API_KEY", "clave-nueva")
    monkeypatch.setenv("GOOGLE_DIRECTIONS_API_KEY", "clave-heredada")

    resultado = proveedor_rutas._consultar_rutas(-32.4, -63.2, (-31.6, -62.8))

    assert resultado == {"polyline": "ruta_codificada"}
    assert claves_recibidas == ["clave-nueva"]


def test_rutas_acepta_alias_heredado_si_no_hay_clave_nueva(monkeypatch) -> None:
    claves_recibidas = []
    monkeypatch.delenv("GOOGLE_ROUTES_API_KEY", raising=False)
    monkeypatch.setenv("GOOGLE_DIRECTIONS_API_KEY", "clave-heredada")
    monkeypatch.setattr(
        proveedor_rutas,
        "_solicitar_rutas",
        lambda _latitud, _longitud, _destino, api_key:
            claves_recibidas.append(api_key) or RESPUESTA_RUTAS_VALIDA,
    )
    monkeypatch.setattr(
        proveedor_rutas,
        "_presentar_rutas",
        lambda _datos: {"polyline": "ruta-correcta"},
    )

    assert proveedor_rutas._consultar_rutas(-32.4, -63.2, (-31.6, -62.8)) == {
        "polyline": "ruta-correcta",
    }
    assert claves_recibidas == ["clave-heredada"]


def test_rutas_no_consulta_el_servicio_si_no_hay_clave(monkeypatch) -> None:
    monkeypatch.delenv("GOOGLE_ROUTES_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_DIRECTIONS_API_KEY", raising=False)
    monkeypatch.setattr(
        proveedor_rutas,
        "_solicitar_rutas",
        lambda *_args: (_ for _ in ()).throw(AssertionError("No debería consultar Google")),
    )

    assert proveedor_rutas._consultar_rutas(-32.4, -63.2, (-31.6, -62.8)) is None


def test_calcular_ruta_restante_conserva_respaldo_si_routes_falla(monkeypatch) -> None:
    monkeypatch.setattr(proveedor_rutas, "_consultar_rutas", lambda *_args: None)

    resultado = proveedor_rutas.calcular_ruta_restante(
        -32.4,
        -63.2,
        {"destino_latitud": -31.6, "destino_longitud": -62.8},
        12.0,
    )

    assert resultado["polyline"] is None
    assert resultado["fuente_eta"] == "estimacion_en_linea_recta"
    assert resultado["eta_segundos"] > 0
    assert resultado["distancia_restante_m"] > 0


def test_calcular_rutas_alternativas_devuelve_opciones_y_polylines(monkeypatch) -> None:
    monkeypatch.setenv("GOOGLE_ROUTES_API_KEY", "clave-routes")
    llamadas = []
    rutas = [
        {
            "duration": str(300 + indice * 60) + "s",
            "distanceMeters": 10000 + indice * 1000,
            "routeLabels": ["DEFAULT_ROUTE" if indice == 0 else "ALTERNATE_ROUTE"],
            "polyline": {"encodedPolyline": "ruta_" + str(indice)},
        }
        for indice in range(5)
    ]

    class RespuestaSimulada:
        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def read(self):
            return json.dumps({"routes": rutas}).encode("utf-8")

    def urlopen(solicitud, timeout):
        llamadas.append((solicitud, timeout))
        return RespuestaSimulada()

    monkeypatch.setattr(proveedor_rutas.urllib.request, "urlopen", urlopen)
    resultado = proveedor_rutas.calcular_rutas_alternativas(
        {"nombre": "Leones, Córdoba"},
        {"nombre": "Villa María, Córdoba", "latitud": -32.4075, "longitud": -63.2402},
    )

    solicitud, timeout = llamadas[0]
    cuerpo = json.loads(solicitud.data.decode("utf-8"))
    assert solicitud.full_url == proveedor_rutas.URL_COMPUTE_ROUTES
    assert solicitud.get_method() == "POST"
    assert solicitud.get_header("X-goog-api-key") == "clave-routes"
    assert cuerpo["computeAlternativeRoutes"] is True
    assert cuerpo["regionCode"] == "AR"
    assert cuerpo["origin"] == {"address": "Leones, Córdoba"}
    assert cuerpo["destination"]["location"]["latLng"] == {
        "latitude": -32.4075, "longitude": -63.2402,
    }
    assert solicitud.get_header("X-goog-fieldmask") == (
        "routes.duration,routes.distanceMeters,routes.routeLabels,routes.polyline.encodedPolyline"
    )
    assert timeout == proveedor_rutas.TIEMPO_ESPERA_RUTAS_SEGUNDOS
    assert len(resultado) == 4
    assert resultado[0] == {
        "id": "ruta-1", "etiqueta": "DEFAULT_ROUTE",
        "distancia_metros": 10000, "duracion_segundos": 300,
        "polyline": "ruta_0",
    }
    assert resultado[1]["polyline"] == "ruta_1"



def test_calcular_rutas_alternativas_informa_clave_de_servidor_ausente(monkeypatch) -> None:
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.delenv("GOOGLE_ROUTES_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_DIRECTIONS_API_KEY", raising=False)

    with pytest.raises(RuntimeError, match="GOOGLE_ROUTES_API_KEY"):
        proveedor_rutas.calcular_rutas_alternativas(
            {"nombre": "Leones, Córdoba"},
            {"nombre": "Villa María, Córdoba"},
        )


def test_calcular_rutas_alternativas_distingue_clave_google_rechazada(monkeypatch) -> None:
    monkeypatch.setenv("GOOGLE_ROUTES_API_KEY", "clave-invalida")

    def rechazar_clave(_solicitud, timeout):
        raise urllib.error.HTTPError(
            proveedor_rutas.URL_COMPUTE_ROUTES,
            403,
            "Forbidden",
            hdrs=None,
            fp=None,
        )

    monkeypatch.setattr(proveedor_rutas.urllib.request, "urlopen", rechazar_clave)

    with pytest.raises(RuntimeError, match="Routes API esté habilitada"):
        proveedor_rutas.calcular_rutas_alternativas(
            {"nombre": "Leones, Córdoba"},
            {"nombre": "Villa María, Córdoba"},
        )



def test_sin_clave_en_desarrollo_devuelve_tres_recorridos_visuales(monkeypatch) -> None:
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.delenv("GOOGLE_ROUTES_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_DIRECTIONS_API_KEY", raising=False)

    resultado = proveedor_rutas.calcular_rutas_alternativas(
        {"nombre": "Leones, Córdoba", "latitud": -32.66174, "longitud": -62.29678},
        {"nombre": "Villa María, Córdoba", "latitud": -32.40751, "longitud": -63.24016},
    )

    assert len(resultado) == 3
    assert [ruta["id"] for ruta in resultado] == [
        "demo-ruta-1", "demo-ruta-2", "demo-ruta-3",
    ]
    assert all(ruta["es_demo"] is True for ruta in resultado)
    assert len({ruta["polyline"] for ruta in resultado}) == 3
    assert all(ruta["distancia_metros"] > 0 for ruta in resultado)
    assert all(ruta["duracion_segundos"] > 0 for ruta in resultado)


def test_recorridos_de_prueba_reconocen_localidad_despues_de_calle_y_altura() -> None:
    assert proveedor_rutas._obtener_coordenadas_demo({
        "nombre": "San Martín 123, Leones, Córdoba, Argentina",
    }) == (-32.66174, -62.29678)


def test_sin_clave_en_staging_tambien_permite_recorridos_de_prueba(monkeypatch) -> None:
    monkeypatch.setenv("APP_ENV", "staging")
    monkeypatch.delenv("GOOGLE_ROUTES_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_DIRECTIONS_API_KEY", raising=False)

    resultado = proveedor_rutas.calcular_rutas_alternativas(
        {"nombre": "Origen de ejemplo"},
        {"nombre": "Destino de ejemplo"},
    )

    assert len(resultado) == 3
    assert all(ruta["es_demo"] is True for ruta in resultado)


def test_con_clave_configurada_no_se_usan_recorridos_simulados(monkeypatch) -> None:
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("GOOGLE_ROUTES_API_KEY", "clave-routes")
    rutas = [
        {
            "duration": "3600s",
            "distanceMeters": 70000,
            "routeLabels": ["DEFAULT_ROUTE"],
            "polyline": {"encodedPolyline": "ruta_real"},
        },
    ]

    class RespuestaSimulada:
        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def read(self):
            return json.dumps({"routes": rutas}).encode("utf-8")

    monkeypatch.setattr(
        proveedor_rutas.urllib.request,
        "urlopen",
        lambda *_args, **_kwargs: RespuestaSimulada(),
    )

    resultado = proveedor_rutas.calcular_rutas_alternativas(
        {"nombre": "Leones, Córdoba"},
        {"nombre": "Villa María, Córdoba"},
    )

    assert len(resultado) == 1
    assert resultado[0]["polyline"] == "ruta_real"
    assert resultado[0].get("es_demo") is None
