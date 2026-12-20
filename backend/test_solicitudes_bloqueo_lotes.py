# Archivo: backend/test_solicitudes_bloqueo_lotes.py
"""Pruebas de bloqueo por lote para decisiones masivas de reservas."""
from __future__ import annotations

import sqlite3

from modulos.viajes.casos_uso.solicitudes import _bloquear_viajes_de_solicitudes
from modulos.viajes.persistencia import solicitudes as repositorio


class ConexionContada:
    def __init__(self, conexion):
        self._conexion = conexion
        self.consultas = 0

    def execute(self, consulta, parametros=()):
        self.consultas += 1
        return self._conexion.execute(consulta, parametros)


def test_bloquea_viajes_distintos_con_una_sola_consulta():
    sqlite = sqlite3.connect(":memory:")
    sqlite.row_factory = sqlite3.Row
    sqlite.execute(
        "CREATE TABLE solicitudes_reserva (id TEXT PRIMARY KEY, viaje_id TEXT NOT NULL)"
    )
    sqlite.executemany(
        "INSERT INTO solicitudes_reserva (id, viaje_id) VALUES (?, ?)",
        [("r1", "v2"), ("r2", "v1"), ("r3", "v2")],
    )
    con = ConexionContada(sqlite)
    bloqueos = []

    _bloquear_viajes_de_solicitudes(
        con,
        ["r1", "r2", "r3", "inexistente"],
        repositorio,
        lambda conexion, recurso: bloqueos.append(recurso),
    )

    assert con.consultas == 1
    assert bloqueos == ["viaje:v1", "viaje:v2"]
    sqlite.close()


def test_listado_de_viajes_devuelve_lista_vacia_para_lote_vacio():
    sqlite = sqlite3.connect(":memory:")
    sqlite.row_factory = sqlite3.Row
    sqlite.execute(
        "CREATE TABLE solicitudes_reserva (id TEXT PRIMARY KEY, viaje_id TEXT NOT NULL)"
    )

    assert repositorio.listar_viajes_por_solicitudes(sqlite, []) == []

    sqlite.close()


def test_decisiones_bloquean_cuentas_antes_de_viajes_y_solicitudes():
    from contextlib import contextmanager

    from modulos.viajes.casos_uso.solicitudes import GestorDecisionSolicitudes
    from modulos.viajes.modelos import DecisionMasivaBody

    filas = {
        "r1": {
            "id": "r1", "viaje_id": "v2", "pasajero_id": "pasajero-b",
            "conductor_id": "conductor",
        },
        "r2": {
            "id": "r2", "viaje_id": "v1", "pasajero_id": "pasajero-a",
            "conductor_id": "conductor",
        },
    }

    class RepositorioFalso:
        def buscar_para_decision(self, _con, solicitud_id):
            return filas.get(solicitud_id)

        def listar_viajes_por_solicitudes(self, _con, solicitud_ids):
            return [
                {"viaje_id": filas[sid]["viaje_id"]}
                for sid in solicitud_ids if sid in filas
            ]

    @contextmanager
    def abrir_conexion():
        yield object()

    bloqueos = []
    gestor = GestorDecisionSolicitudes(
        abrir_conexion=abrir_conexion,
        bloquear=lambda _con, recurso: bloqueos.append(recurso),
        autorizar_rol=lambda *_: None,
        repositorio_solicitudes=RepositorioFalso(),
        decidir_una=lambda _con, sid, _accion, _usuario: {"id": sid},
    )

    resultado = gestor.ejecutar(
        DecisionMasivaBody(solicitud_ids=["r2", "r1"], accion="aceptar"),
        {"google_id": "conductor"},
    )

    assert resultado == {"resultados": [{"id": "r2"}, {"id": "r1"}]}
    assert bloqueos == [
        "cuenta:conductor",
        "cuenta:pasajero-a",
        "cuenta:pasajero-b",
        "viaje:v1",
        "viaje:v2",
        "solicitud:r1",
        "solicitud:r2",
    ]


def test_cancelacion_bloquea_cuentas_participantes_antes_de_viaje_y_solicitud(monkeypatch):
    from contextlib import contextmanager

    from modulos.viajes.casos_uso import solicitudes

    fila = {
        "id": "r1",
        "viaje_id": "v1",
        "pasajero_id": "pasajero-1",
        "conductor_id": "conductor-1",
        "estado": "pendiente",
        "cantidad_asientos": 1,
    }

    class RepositorioFalso:
        def obtener_para_cancelacion(self, _con, _solicitud_id):
            return fila

        def marcar_cancelada(self, _con, _solicitud_id, _actualizado):
            return True

        def liberar_asientos_activos(self, _con, _solicitud_id):
            return 1

    @contextmanager
    def abrir_conexion():
        yield object()

    monkeypatch.setattr(
        solicitudes, "sincronizar_disponibilidad_viaje",
        lambda *_: None,
    )
    bloqueos = []
    gestor = solicitudes.GestorCancelacionSolicitud(
        abrir_conexion=abrir_conexion,
        bloquear=lambda _con, recurso: bloqueos.append(recurso),
        repositorio_solicitudes=RepositorioFalso(),
        notificar_usuario=lambda *_args, **_kwargs: None,
        registrar=lambda *_args, **_kwargs: None,
        reloj=lambda: "2026-12-03T00:00:00Z",
    )

    assert gestor.ejecutar("r1", {"google_id": "pasajero-1"}) == {
        "ok": True, "estado": "cancelada",
    }
    assert bloqueos == [
        "cuenta:conductor-1",
        "cuenta:pasajero-1",
        "viaje:v1",
        "solicitud:r1",
    ]


def test_bloquear_contexto_incluye_actor_y_participantes_en_orden_estable():
    from modulos.viajes.casos_uso.solicitudes import _bloquear_contexto_solicitud

    bloqueos = []
    fila = {
        "viaje_id": "viaje-9",
        "pasajero_id": "pasajero-b",
        "conductor_id": "conductor-a",
    }

    _bloquear_contexto_solicitud(
        object(),
        "solicitud-9",
        fila,
        "pasajero-a",
        lambda _con, recurso: bloqueos.append(recurso),
    )

    assert bloqueos == [
        "cuenta:conductor-a",
        "cuenta:pasajero-a",
        "cuenta:pasajero-b",
        "viaje:viaje-9",
        "solicitud:solicitud-9",
    ]


def test_edicion_bloquea_cuentas_antes_de_viaje_y_solicitud():
    from contextlib import contextmanager

    from modulos.viajes.casos_uso import solicitudes
    from modulos.viajes.modelos import SolicitudBody

    fila = {
        "id": "r-editar",
        "viaje_id": "v-editar",
        "pasajero_id": "pasajero-1",
        "conductor_id": "conductor-1",
        "estado": "pendiente",
        "estado_viaje": "publicado",
        "fecha_salida": "2099-01-01T10:00:00+00:00",
    }

    class RepositorioFalso:
        def obtener_para_edicion(self, _con, _solicitud_id):
            return fila

    @contextmanager
    def abrir_conexion():
        yield object()

    bloqueos = []
    gestor = solicitudes.GestorModificacionSolicitud(
        abrir_conexion=abrir_conexion,
        bloquear=lambda _con, recurso: bloqueos.append(recurso),
        repositorio_solicitudes=RepositorioFalso(),
    )
    gestor._guardar_edicion = lambda *_args: {"ok": True}

    resultado = gestor.ejecutar(
        "r-editar",
        SolicitudBody(cantidad_asientos=1),
        {"google_id": "pasajero-1"},
    )

    assert resultado == {"ok": True}
    assert bloqueos == [
        "cuenta:conductor-1",
        "cuenta:pasajero-1",
        "viaje:v-editar",
        "solicitud:r-editar",
    ]


def test_punto_encuentro_bloquea_cuentas_antes_de_viaje_y_solicitud():
    from contextlib import contextmanager

    from modulos.viajes.casos_uso import solicitudes
    from modulos.viajes.modelos import PuntoEncuentroBody

    fila = {
        "id": "r-punto",
        "viaje_id": "v-punto",
        "pasajero_id": "pasajero-1",
        "conductor_id": "conductor-1",
        "estado": "aceptada",
        "punto_encuentro": "Terminal",
    }

    class RepositorioFalso:
        def obtener_para_punto_encuentro(self, _con, _solicitud_id):
            return fila

        def guardar_punto_encuentro(self, _con, _solicitud_id, _punto, _actualizado,_latitud=None,_longitud=None,):
            return True

    @contextmanager
    def abrir_conexion():
        yield object()

    bloqueos = []
    gestor = solicitudes.GestorPuntoEncuentro(
        abrir_conexion=abrir_conexion,
        bloquear=lambda _con, recurso: bloqueos.append(recurso),
        repositorio_solicitudes=RepositorioFalso(),
        notificar_usuario=lambda *_args, **_kwargs: None,
        reloj=lambda: "2026-12-03T00:00:00Z",
    )

    resultado = gestor.ejecutar(
        "r-punto",
        PuntoEncuentroBody(punto_encuentro="Terminal"),
        {"google_id": "conductor-1", "nombre": "Conductor"},
    )

    assert resultado == {
        "ok": True,
        "punto_encuentro": "Terminal",
        "punto_encuentro_actualizado": "2026-12-03T00:00:00Z",
        "punto_encuentro_latitud": None,
        "punto_encuentro_longitud": None,
        "aviso_cercania_disponible": False,
    }

    assert bloqueos == [
        "cuenta:conductor-1",
        "cuenta:pasajero-1",
        "viaje:v-punto",
        "solicitud:r-punto",
    ]
