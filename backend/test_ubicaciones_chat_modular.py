# Archivo: backend/test_ubicaciones_chat_modular.py
"""Pruebas de contratos HTTP y repositorio de ubicación compartida."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager

import pytest

from modulos.mensajeria.persistencia.ubicaciones import (
    inicializar, insertar_mensaje, insertar_sesion, buscar_sesion_activa,
    obtener_sesion, actualizar_coordenadas, listar_sesiones_usuario,
    listar_sesiones_vencidas, marcar_vencidas, listar_sesiones_a_purgar,
    purgar_coordenadas,
)
from modulos.mensajeria.router_ubicaciones import crear_router
from modulos.mensajeria.composicion import crear_router as crear_router_mensajeria
from modulos.mensajeria import servicio_ubicaciones as servicio
from datetime import datetime, timedelta, timezone

ESQUEMA_CHAT = """
CREATE TABLE conversaciones (id TEXT, viaje_id TEXT, pasajero_id TEXT, conductor_id TEXT);
CREATE TABLE conversaciones_amigos (id TEXT, usuario_1_id TEXT, usuario_2_id TEXT);
CREATE TABLE mensajes (id TEXT, conversacion_id TEXT, autor_id TEXT, contenido TEXT, creado TEXT, leido INTEGER);
CREATE TABLE mensajes_amigos (id TEXT, conversacion_id TEXT, autor_id TEXT, contenido TEXT, creado TEXT, leido INTEGER);
CREATE TABLE viajes (id TEXT, estado TEXT, fecha_salida TEXT);
CREATE TABLE solicitudes_reserva (viaje_id TEXT, pasajero_id TEXT, estado TEXT);
CREATE TABLE usuarios (google_id TEXT, nombre TEXT);
"""


def _conexion() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(ESQUEMA_CHAT)
    inicializar(con)
    return con


def _sesion(status: str = "active", expires: str = "2099-01-01") -> dict:
    return {
        "id": "sesion-1", "chat_tipo": "viaje", "conversacion_id": "chat-1",
        "sender_id": "pasajero", "destinatario_id": "conductor",
        "started_at": "2026-11-01T10:00:00+00:00",
        "expires_at": expires, "last_lat": -32.4, "last_lng": -62.1,
        "last_updated_at": "2026-11-01T10:00:00+00:00",
        "status": status, "created_at": "2026-11-01T10:00:00+00:00",
    }


def test_insertar_ubicacion_crea_registro_y_mensaje_del_chat() -> None:
    con = _conexion()
    insertar_mensaje(con, "m1", "viaje", "chat-1", "pasajero", "location", "payload", "2026-11-01")
    fila = con.execute("SELECT tipo, contenido FROM ubicaciones_chat_mensajes WHERE id = 'm1'").fetchone()
    mensaje = con.execute("SELECT contenido FROM mensajes WHERE id = 'm1'").fetchone()
    assert fila["tipo"] == "location" and fila["contenido"] == "payload"
    assert mensaje["contenido"] == "payload"
    con.close()


def test_sesion_activa_se_actualiza_y_se_lista_por_participante() -> None:
    con = _conexion()
    insertar_sesion(con, _sesion())
    activa = buscar_sesion_activa(con, "viaje", "chat-1", "pasajero", "2026-11-02")
    actualizar_coordenadas(con, "sesion-1", -33.0, -63.0, "2026-11-02")
    sesion = obtener_sesion(con, "viaje", "chat-1", "sesion-1")
    recibidas = listar_sesiones_usuario(con, "viaje", "chat-1", "conductor")
    assert activa["id"] == "sesion-1"
    assert sesion["last_lat"] == -33.0 and sesion["last_lng"] == -63.0
    assert [fila["id"] for fila in recibidas] == ["sesion-1"]
    con.close()


def test_expirar_y_purgar_coordenadas_sin_borrar_historial() -> None:
    con = _conexion()
    insertar_sesion(con, _sesion(expires="2026-11-01"))
    vencidas = listar_sesiones_vencidas(con, "2026-11-02")
    marcar_vencidas(con, "2026-11-02")
    purgables = listar_sesiones_a_purgar(con, "2026-11-03")
    purgar_coordenadas(con, "2026-11-03")
    fila = obtener_sesion(con, "viaje", "chat-1", "sesion-1")
    assert [item["id"] for item in vencidas] == ["sesion-1"]
    assert [item["id"] for item in purgables] == ["sesion-1"]
    assert fila["status"] == "expired"
    assert fila["last_lat"] is None and fila["last_lng"] is None
    con.close()


def test_router_conserva_paths_metodos_y_nombres_de_operacion() -> None:
    router = crear_router(lambda: {"google_id": "pasajero"})
    contratos = {
        (ruta.path, metodo, ruta.name)
        for ruta in router.routes
        for metodo in getattr(ruta, "methods", set())
    }
    assert ("/chat/{chat_tipo}/{conversacion_id}/ubicacion", "POST", "enviar_ubicacion_fija") in contratos
    assert ("/chat/{chat_tipo}/{conversacion_id}/ubicacion-tiempo-real", "POST", "iniciar_ubicacion_tiempo_real") in contratos
    assert ("/chat/{chat_tipo}/{conversacion_id}/ubicacion-tiempo-real/{sesion_id}", "PUT", "actualizar_ubicacion_tiempo_real") in contratos
    assert ("/chat/{chat_tipo}/{conversacion_id}/ubicacion-tiempo-real", "GET", "obtener_ubicaciones_tiempo_real") in contratos
    assert ("/chat/{chat_tipo}/{conversacion_id}/ubicacion-tiempo-real/{sesion_id}", "DELETE", "detener_ubicacion_tiempo_real") in contratos



def test_ventana_live_respeta_dos_horas_antes_y_ocho_despues() -> None:
    salida = datetime(2026, 11, 7, 15, tzinfo=timezone.utc)
    servicio._validar_ventana_salida(salida, salida - timedelta(hours=2))
    servicio._validar_ventana_salida(salida, salida + timedelta(hours=7))
    with pytest.raises(servicio.ErrorUbicacion):
        servicio._validar_ventana_salida(salida, salida - timedelta(hours=2, seconds=1))
    with pytest.raises(servicio.ErrorUbicacion):
        servicio._validar_ventana_salida(salida, salida + timedelta(hours=8))


def test_duracion_live_respeta_el_limite_del_viaje() -> None:
    actual = datetime(2026, 11, 7, 15, tzinfo=timezone.utc)
    salida = actual - timedelta(hours=1)
    assert servicio._calcular_expiracion("15m", actual, salida) == actual + timedelta(minutes=15)
    assert servicio._calcular_expiracion("1h", actual, salida) == actual + timedelta(hours=1)
    assert servicio._calcular_expiracion("viaje", actual, salida) == salida + timedelta(hours=8)


def test_payload_live_identifica_la_sesion_y_actualiza_su_ultimo_punto() -> None:
    payload = {
        "id": "sesion-1", "sessionId": "sesion-1", "lastLat": -32.4,
        "lastLng": -62.1, "status": "active",
    }
    contenido = servicio.MARCADOR_LIVE + servicio._json_compacto(payload)
    leido = servicio._leer_payload_live(contenido)
    assert leido == payload
    assert servicio._sesion_coincide(leido, "sesion-1")
    assert not servicio._sesion_coincide(leido, "otra-sesion")


def test_notificacion_de_fin_de_viaje_conserva_el_motivo() -> None:
    titulo, cuerpo = servicio._mensaje_notificacion(
        "Ana", "dejó de compartir", motivo_finalizacion=True
    )
    assert titulo == "Ubicación en tiempo real"
    assert cuerpo.endswith("porque finalizó el viaje.")



def test_composicion_mensajeria_monta_cada_endpoint_de_ubicacion_una_sola_vez() -> None:
    router = crear_router_mensajeria(lambda: {"google_id": "pasajero"})
    ubicaciones = [ruta for ruta in router.routes if ruta.path.startswith("/chat/")]
    assert len(ubicaciones) == 5
    assert len({ruta.path for ruta in ubicaciones}) == 3



@pytest.mark.parametrize("operacion", ["actualizar", "obtener"])
def test_requests_de_ubicacion_no_ejecutan_limpieza_global(operacion, monkeypatch) -> None:
    """La expiración masiva pertenece al worker, no al request de ubicación."""
    @contextmanager
    def abrir():
        yield object()

    class Repositorio:
        def listar_sesiones_usuario(self, *_args):
            return []

    gestor = servicio.GestorUbicacionesChat(
        abrir_conexion=abrir,
        repositorio_ubicaciones=Repositorio(),
    )
    gestor._participantes = lambda *_args: ({}, (), "otro")
    monkeypatch.setattr(
        gestor, "expirar_sesiones",
        lambda: pytest.fail("No se debe expirar el resto de sesiones desde un request."),
    )

    if operacion == "actualizar":
        monkeypatch.setattr(
            servicio, "_obtener_sesion_propia",
            lambda *_args: {"id": "sesion-1"},
        )
        monkeypatch.setattr(servicio, "_validar_estado_sesion", lambda *_args: None)
        monkeypatch.setattr(servicio, "_guardar_nueva_posicion", lambda *_args: None)
        gestor.actualizar(
            "viaje", "chat-1", "sesion-1",
            servicio.ActualizarLiveBody(lat=-32.4, lng=-62.1),
            {"google_id": "pasajero"},
        )
    else:
        resultado = gestor.obtener(
            "viaje", "chat-1", {"google_id": "pasajero"},
        )
        assert resultado == {"sesiones": []}


def test_guardar_coordenada_no_reescribe_el_mensaje_del_chat() -> None:
    llamadas = []

    class Repositorio:
        def actualizar_coordenadas(self, con, sesion_id, lat, lng, actualizado):
            llamadas.append((sesion_id, lat, lng, actualizado))

        def guardar_contenido_live(self, *_args):
            pytest.fail("El mensaje live solo se actualiza al iniciar o finalizar la sesión.")

    servicio._guardar_nueva_posicion(
        object(), "viaje", "chat-1", "sesion-1",
        servicio.ActualizarLiveBody(lat=-32.5, lng=-63.2),
        "2026-11-28T12:00:00+00:00",
        Repositorio(),
    )

    assert llamadas == [(
        "sesion-1", -32.5, -63.2, "2026-11-28T12:00:00+00:00",
    )]


def test_mensaje_live_se_indexa_por_sesion_y_se_puede_buscar_directamente() -> None:
    con = _conexion()
    contenido = servicio.MARCADOR_LIVE + servicio._json_compacto({
        "type": "live_location", "id": "sesion-1", "sessionId": "sesion-1",
        "lastLat": -32.4, "lastLng": -62.1, "status": "active",
    })

    insertar_mensaje(
        con, "mensaje-live-1", "viaje", "chat-1", "pasajero",
        "live_location", contenido, "2026-11-28T12:00:00+00:00",
        sesion_id="sesion-1",
    )

    fila = con.execute(
        "SELECT id, sesion_id FROM ubicaciones_chat_mensajes WHERE sesion_id = ?",
        ("sesion-1",),
    ).fetchone()
    indices = {
        fila["name"] for fila in con.execute(
            "PRAGMA index_list(ubicaciones_chat_mensajes)"
        ).fetchall()
    }
    assert fila["id"] == "mensaje-live-1"
    assert fila["sesion_id"] == "sesion-1"
    assert "idx_ubicaciones_chat_mensaje_sesion" in indices
    con.close()


def test_migracion_reconstruye_sesion_id_de_mensajes_live_historicos() -> None:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute(
        """CREATE TABLE ubicaciones_chat_mensajes (
            id TEXT PRIMARY KEY, chat_tipo TEXT NOT NULL,
            conversacion_id TEXT NOT NULL, autor_id TEXT NOT NULL,
            tipo TEXT NOT NULL, contenido TEXT NOT NULL, creado TEXT NOT NULL
        )"""
    )
    payload = servicio.MARCADOR_LIVE + servicio._json_compacto({
        "type": "live_location", "id": "sesion-historica",
        "sessionId": "sesion-historica", "status": "active",
    })
    con.execute(
        """INSERT INTO ubicaciones_chat_mensajes
           (id, chat_tipo, conversacion_id, autor_id, tipo, contenido, creado)
           VALUES ('mensaje-historico', 'viaje', 'chat-1', 'pasajero',
                   'live_location', ?, '2026-11-01')""",
        (payload,),
    )

    inicializar(con)

    fila = con.execute(
        "SELECT sesion_id FROM ubicaciones_chat_mensajes WHERE id = 'mensaje-historico'"
    ).fetchone()
    assert fila["sesion_id"] == "sesion-historica"
    con.close()
