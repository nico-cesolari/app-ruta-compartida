# Archivo: backend/test_seguimiento_modular.py
"""Pruebas de permisos, persistencia, ETA y transportes del seguimiento GPS."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone

import pytest

from modulos.viajes import repositorio_seguimiento as repositorio
from modulos.viajes import servicio_seguimiento as servicio
from modulos.viajes.modelos import PosicionGPSBody
from modulos.viajes.proveedor_rutas import calcular_distancia_m, calcular_ruta_restante
from modulos.viajes.router_seguimiento import crear_router

ESQUEMA = """
CREATE TABLE viajes (
    id TEXT PRIMARY KEY, conductor_id TEXT, estado TEXT, origen TEXT, destino TEXT,
    destino_latitud REAL, destino_longitud REAL
);
CREATE TABLE solicitudes_reserva (
    id TEXT, viaje_id TEXT, pasajero_id TEXT, estado TEXT,
    punto_encuentro TEXT, punto_encuentro_latitud REAL, punto_encuentro_longitud REAL,
    conductor_cerca_notificada_en TEXT, conductor_afuera_notificada_en TEXT
);
CREATE TABLE seguimiento_viajes (
    viaje_id TEXT PRIMARY KEY, iniciado TEXT, finalizado TEXT,
    latitud REAL, longitud REAL, rumbo REAL, velocidad REAL, precision_m REAL,
    actualizado TEXT, eta_segundos INTEGER, distancia_restante_m REAL,
    polyline TEXT, ruta_actualizada TEXT
);
CREATE TABLE usuarios (google_id TEXT, nombre TEXT);
INSERT INTO viajes VALUES (
    'viaje-1', 'conductor-1', 'publicado', 'Bell Ville', 'Villa María',
    -32.41, -63.26
);
INSERT INTO solicitudes_reserva VALUES ('r1', 'viaje-1', 'pasajero-1', 'aceptada');
INSERT INTO solicitudes_reserva VALUES ('r2', 'viaje-1', 'pasajero-2', 'pendiente');
"""


def _conexion() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(ESQUEMA)
    return con


def _parchear_conexion(monkeypatch, servicio_objetivo, con) -> None:
    @contextmanager
    def abrir():
        yield con
    monkeypatch.setattr(servicio_objetivo.db, "conexion", abrir)


def _parchear_rol(monkeypatch) -> None:
    monkeypatch.setattr(servicio, "exigir_rol", lambda *args: None)


def test_repositorio_guarda_inicio_posicion_y_pasajeros_aceptados() -> None:
    con = _conexion()
    repositorio.iniciar_seguimiento(con, "viaje-1", "2026-11-07T10:00:00+00:00")
    repositorio.guardar_posicion(con, "viaje-1", {
        "latitud": -32.4, "longitud": -63.2, "rumbo": 90,
        "velocidad": 12, "precision_m": 5, "actualizado": "2026-11-07T10:01:00+00:00",
        "eta_segundos": 300, "distancia_restante_m": 4000,
        "polyline": "encoded", "recalcular": 1,
    })
    fila = repositorio.obtener_estado(con, "viaje-1")
    pasajeros = repositorio.listar_pasajeros_aceptados(con, "viaje-1")
    assert fila["latitud"] == -32.4 and fila["polyline"] == "encoded"
    assert [item["pasajero_id"] for item in pasajeros] == ["pasajero-1"]
    con.close()


def _confirmacion_prevencion():
    return {
        "cinturones": True,
        "documentacion": True,
        "luces": True,
        "alcohol": True,
        "menores": True,
        "capacidad": True,
        "velocidad": True,
        "atencion": True,
        "vehiculo": True,
    }


def test_iniciar_seguimiento_notifica_solo_a_pasajeros_aceptados(monkeypatch) -> None:
    con, notificaciones = _conexion(), []
    bloqueos = []
    monkeypatch.setattr(servicio.db, "bloquear_recurso", lambda _con, recurso: bloqueos.append(recurso))
    _parchear_conexion(monkeypatch, servicio, con)
    _parchear_rol(monkeypatch)
    actividades = []
    monkeypatch.setattr(
        servicio, "notificar",
        lambda _con, uid, *_args: notificaciones.append(uid),
    )
    monkeypatch.setattr(
        servicio, "registrar_actividad",
        lambda _con, uid, tipo, titulo, detalle, referencia:
            actividades.append((uid, tipo, titulo, referencia)),
    )

    respuesta = servicio.iniciar_seguimiento(
        "viaje-1", {"google_id": "conductor-1"}, _confirmacion_prevencion()
    )

    assert respuesta["activo"] is True
    assert bloqueos == ["viaje:viaje-1"]
    assert notificaciones == ["pasajero-1"]
    assert actividades == [(
        "pasajero-1", "viaje_en_curso", "Tu viaje comenzó", "viaje-1",
    )]
    assert repositorio.obtener_estado(con, "viaje-1")["finalizado"] is None
    con.close()


def _preparar_actualizacion(con) -> None:
    repositorio.iniciar_seguimiento(con, "viaje-1", "2026-11-07T10:00:00+00:00")


def _parchear_proveedor_rutas(monkeypatch) -> None:
    monkeypatch.setattr(
        servicio.proveedor_rutas, "calcular_ruta_restante",
        lambda *_args: {
            "eta_segundos": 600, "distancia_restante_m": 8000,
            "polyline": "ruta", "fuente_eta": "google_directions",
        },
    )


def _verificar_posicion_actualizada(con, respuesta) -> None:
    fila = repositorio.obtener_estado(con, "viaje-1")
    assert respuesta["fuente_eta"] == "google_directions"
    assert respuesta["eta_segundos"] == 600
    assert fila["latitud"] == -32.4 and fila["velocidad"] == 15
    assert fila["ruta_actualizada"] == respuesta["actualizado"]


def test_actualizar_ubicacion_aplica_cache_y_persiste_eta(monkeypatch) -> None:
    con = _conexion()
    bloqueos = []
    monkeypatch.setattr(servicio.db, "bloquear_recurso", lambda _con, recurso: bloqueos.append(recurso))
    _preparar_actualizacion(con)
    _parchear_conexion(monkeypatch, servicio, con)
    _parchear_rol(monkeypatch)
    _parchear_proveedor_rutas(monkeypatch)
    body = PosicionGPSBody(
        latitud=-32.4, longitud=-63.2, rumbo=180, velocidad=15, precision_m=4
    )
    respuesta = servicio.actualizar_ubicacion_viaje(
        "viaje-1", body, {"google_id": "conductor-1"}
    )
    _verificar_posicion_actualizada(con, respuesta)
    assert bloqueos == ["viaje:viaje-1"]
    con.close()


def test_lectura_permite_conductor_y_reserva_aceptada(monkeypatch) -> None:
    con = _conexion()
    repositorio.iniciar_seguimiento(con, "viaje-1", "2026-11-07T10:00:00+00:00")
    _parchear_conexion(monkeypatch, servicio, con)

    estado = servicio.obtener_seguimiento(
        "viaje-1", {"google_id": "pasajero-1"}
    )
    assert estado["activo"] is True
    assert estado["estado_viaje"] == "publicado"
    with pytest.raises(servicio.ErrorSeguimiento) as error:
        servicio.obtener_seguimiento("viaje-1", {"google_id": "pasajero-2"})
    assert error.value.codigo == 403
    con.close()


def test_calculo_de_distancia_y_respaldo_sin_destino() -> None:
    distancia = calcular_distancia_m(-32.4, -63.2, -32.4, -63.2)
    assert distancia == 0
    ruta = calcular_ruta_restante(-32.4, -63.2, {
        "destino_latitud": None, "destino_longitud": None,
    }, None)
    assert ruta["eta_segundos"] is None
    assert ruta["fuente_eta"] == "sin_destino_gps"


def test_cache_eta_recalcula_a_los_cuarenta_y_cinco_segundos() -> None:
    reciente = datetime.now(timezone.utc).isoformat()
    antiguo = (datetime.now(timezone.utc) - timedelta(seconds=46)).isoformat()
    assert servicio._debe_recalcular_ruta(reciente) is False
    assert servicio._debe_recalcular_ruta(antiguo) is True
    assert servicio._debe_recalcular_ruta("fecha inválida") is True


def test_cache_eta_usa_reloj_inyectado_y_normaliza_fechas_sin_zona() -> None:
    ahora = "2026-11-23T12:00:45+00:00"
    assert servicio._debe_recalcular_ruta(
        "2026-11-23T12:00:00", ahora,
    ) is True
    assert servicio._debe_recalcular_ruta(
        "2026-11-23T12:00:01+00:00", ahora,
    ) is False
    assert servicio._debe_recalcular_ruta(
        "2026-11-23T12:01:00+00:00", ahora,
    ) is False


def test_composicion_conserva_paths_rest_y_websocket() -> None:
    router = crear_router(lambda: {"google_id": "conductor-1"})
    rutas_http = {
        (ruta.path, metodo, ruta.name)
        for ruta in router.routes
        for metodo in getattr(ruta, "methods", set())
    }
    assert ("/viajes/{viaje_id}/seguimiento/iniciar", "POST", "iniciar_seguimiento") in rutas_http
    assert ("/viajes/{viaje_id}/ubicacion", "POST", "actualizar_ubicacion_viaje") in rutas_http
    assert ("/viajes/{viaje_id}/ubicacion", "GET", "obtener_seguimiento") in rutas_http
    assert ("/viajes/{viaje_id}/seguimiento", "GET", "obtener_seguimiento") in rutas_http
    assert "/ws/viajes/{viaje_id}/ubicacion" in {ruta.path for ruta in router.routes}

def test_actualizar_ubicacion_rechaza_viaje_cerrado_aunque_el_tracking_siga_abierto(monkeypatch):
    con = _conexion()
    _preparar_actualizacion(con)
    con.execute("UPDATE viajes SET estado = 'cancelado' WHERE id = 'viaje-1'")
    _parchear_conexion(monkeypatch, servicio, con)
    _parchear_rol(monkeypatch)

    with pytest.raises(servicio.ErrorSeguimiento, match="viaje ya fue cerrado"):
        servicio.actualizar_ubicacion_viaje(
            "viaje-1",
            PosicionGPSBody(latitud=-32.4, longitud=-63.2),
            {"google_id": "conductor-1"},
        )
    con.close()

def test_iniciar_seguimiento_activo_es_idempotente_y_no_duplica_notificaciones(monkeypatch):
    con = _conexion()
    inicio_original = "2026-11-07T10:00:00+00:00"
    repositorio.iniciar_seguimiento(con, "viaje-1", inicio_original)
    _parchear_conexion(monkeypatch, servicio, con)
    _parchear_rol(monkeypatch)
    notificaciones, actividades = [], []
    monkeypatch.setattr(
        servicio, "notificar",
        lambda _con, uid, *_args: notificaciones.append(uid),
    )
    monkeypatch.setattr(
        servicio, "registrar_actividad",
        lambda _con, uid, *args: actividades.append(uid),
    )

    respuesta = servicio.iniciar_seguimiento(
        "viaje-1", {"google_id": "conductor-1"}, _confirmacion_prevencion()
    )

    assert respuesta["iniciado"] == inicio_original
    assert respuesta["activo"] is True
    assert notificaciones == []
    assert actividades == []
    assert repositorio.obtener_estado(con, "viaje-1")["iniciado"] == inicio_original
    con.close()



@pytest.mark.parametrize("respuesta", [
    None,
    {},
    {"status": "ZERO_RESULTS", "routes": []},
    {"status": "OK", "routes": [{}]},
    {"status": "OK", "routes": [{"legs": [{}]}]},
    {"status": "OK", "routes": [{"legs": [{
        "duration": {"value": "invalido"}, "distance": {"value": 100},
    }]}]},
    {"status": "OK", "routes": [{"legs": [{
        "duration": {"value": -1}, "distance": {"value": 100},
    }]}]},
    {"status": "OK", "routes": [{"legs": [{
        "duration": {"value": 10}, "distance": {"value": float("nan")},
    }]}]},
])
def test_respuesta_directions_incompleta_o_invalida_se_descarta(respuesta) -> None:
    from modulos.viajes.proveedor_rutas import _presentar_direcciones

    assert _presentar_direcciones(respuesta) is None


def test_respuesta_directions_valida_normaliza_metricas_y_polyline() -> None:
    from modulos.viajes.proveedor_rutas import _presentar_direcciones

    resultado = _presentar_direcciones({
        "status": "OK",
        "routes": [{
            "legs": [{
                "duration": {"value": "125"},
                "distance": {"value": "3400.5"},
            }],
            "overview_polyline": {"points": "encoded-route"},
        }],
    })

    assert resultado == {
        "eta_segundos": 125,
        "distancia_restante_m": 3400.5,
        "polyline": "encoded-route",
        "fuente_eta": "google_directions",
    }


def test_respuesta_directions_acepta_ruta_sin_geometria() -> None:
    from modulos.viajes.proveedor_rutas import _presentar_direcciones

    resultado = _presentar_direcciones({
        "status": "OK",
        "routes": [{
            "legs": [{
                "duration": {"value": 0},
                "distance": {"value": 0},
            }],
        }],
    })

    assert resultado["eta_segundos"] == 0
    assert resultado["distancia_restante_m"] == 0
    assert resultado["polyline"] is None



@pytest.mark.parametrize("latitud,longitud", [
    (float("nan"), -63.2),
    (-32.4, float("inf")),
    (91, -63.2),
    (-32.4, 181),
    ("coordenada", -63.2),
])
def test_destino_gps_corrupto_se_descarta(latitud, longitud) -> None:
    from modulos.viajes.proveedor_rutas import _coordenadas_destino

    assert _coordenadas_destino({
        "destino_latitud": latitud,
        "destino_longitud": longitud,
    }) is None


def test_destino_gps_valido_se_normaliza_a_float() -> None:
    from modulos.viajes.proveedor_rutas import _coordenadas_destino

    assert _coordenadas_destino({
        "destino_latitud": "-32.4",
        "destino_longitud": "-63.2",
    }) == (-32.4, -63.2)


def test_distancia_haversine_es_finita_en_puntos_antipodales() -> None:
    distancia = calcular_distancia_m(0, 0, 0, 180)

    assert distancia > 20_000_000
    assert distancia < 20_100_000



def test_iniciar_seguimiento_rechaza_un_checklist_incompleto():
    gestor = servicio.GestorSeguimientoViaje()

    incompleta = _confirmacion_prevencion()
    incompleta["alcohol"] = False

    with pytest.raises(servicio.ErrorSeguimiento) as error:
        gestor.iniciar(
            "viaje-1",
            {"google_id": "conductor-1"},
            incompleta,
        )

    assert error.value.codigo == 400



def test_proximidad_envia_dos_avisos_idempotentes_por_reserva(monkeypatch):
    con = _conexion()
    _preparar_actualizacion(con)
    con.execute(
        """UPDATE solicitudes_reserva
           SET punto_encuentro = 'Terminal', punto_encuentro_latitud = -32.4,
               punto_encuentro_longitud = -63.2
           WHERE id = 'r1'"""
    )
    _parchear_conexion(monkeypatch, servicio, con)
    _parchear_rol(monkeypatch)
    _parchear_proveedor_rutas(monkeypatch)
    reloj = ["2026-11-07T10:00:00+00:00"]
    monkeypatch.setattr(servicio, "ahora_iso", lambda: reloj[0])
    distancias = iter([450.0, 300.0, 45.0, 40.0, 30.0])
    monkeypatch.setattr(
        servicio.proveedor_rutas, "calcular_distancia_m",
        lambda *_args: next(distancias),
    )
    notificaciones = []
    monkeypatch.setattr(
        servicio, "notificar",
        lambda _con, uid, tipo, titulo, detalle, referencia_tipo, referencia_id:
            notificaciones.append((uid, tipo, titulo, referencia_tipo, referencia_id)),
    )

    def enviar_posicion(momento, velocidad=10.0):
        reloj[0] = momento
        return servicio.actualizar_ubicacion_viaje(
            "viaje-1",
            PosicionGPSBody(
                latitud=-32.4, longitud=-63.2, velocidad=velocidad, precision_m=5,
            ),
            {"google_id": "conductor-1"},
        )

    enviar_posicion("2026-11-07T10:00:00+00:00")
    enviar_posicion("2026-11-07T10:00:05+00:00")
    enviar_posicion("2026-11-07T10:00:07+00:00")
    enviar_posicion("2026-11-07T10:00:09+00:00")
    enviar_posicion("2026-11-07T10:00:15+00:00", velocidad=0.0)

    assert notificaciones == [
        ("pasajero-1", "conductor_cerca", "El conductor está cerca", "viaje_seguimiento", "viaje-1"),
        ("pasajero-1", "conductor_afuera", "El conductor está afuera", "viaje_seguimiento", "viaje-1"),
    ]
    reserva = con.execute(
        """SELECT conductor_cerca_notificada_en, conductor_afuera_notificada_en
           FROM solicitudes_reserva WHERE id = 'r1'"""
    ).fetchone()
    assert reserva["conductor_cerca_notificada_en"] == "2026-11-07T10:00:00+00:00"
    assert reserva["conductor_afuera_notificada_en"] == "2026-11-07T10:00:15+00:00"
    con.close()


def test_proximidad_no_notifica_sin_precision_gps_valida(monkeypatch):
    con = _conexion()
    _preparar_actualizacion(con)
    con.execute(
        """UPDATE solicitudes_reserva
           SET punto_encuentro = 'Terminal', punto_encuentro_latitud = -32.4,
               punto_encuentro_longitud = -63.2
           WHERE id = 'r1'"""
    )
    _parchear_conexion(monkeypatch, servicio, con)
    _parchear_rol(monkeypatch)
    _parchear_proveedor_rutas(monkeypatch)
    notificaciones = []
    monkeypatch.setattr(
        servicio, "notificar",
        lambda _con, *_args: notificaciones.append(_args),
    )

    servicio.actualizar_ubicacion_viaje(
        "viaje-1",
        PosicionGPSBody(latitud=-32.4, longitud=-63.2, precision_m=None),
        {"google_id": "conductor-1"},
    )

    assert notificaciones == []
    assert repositorio.listar_puntos_encuentro_aceptados(con, "viaje-1")[0][
        "conductor_cerca_notificada_en"
    ] is None
    con.close()
