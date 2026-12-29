# Archivo: backend/test_alertas_viaje_por_localidad.py
from __future__ import annotations

import sqlite3

import pytest
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone


import modulos.viajes.casos_uso.solicitudes_viaje as casos_solicitudes
from modulos.viajes.casos_uso.solicitudes_viaje import GestorSolicitudesViaje
from modulos.viajes.modelos import SolicitudViajeBody


def _crear_almacen():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE usuarios (
            google_id TEXT PRIMARY KEY,
            nombre TEXT,
            ciudad TEXT,
            eliminada_en TEXT
        );
        CREATE TABLE roles_usuario (
            usuario_id TEXT NOT NULL,
            rol TEXT NOT NULL
        );
        CREATE TABLE eventos (
            id TEXT PRIMARY KEY,
            nombre TEXT NOT NULL,
            ubicacion TEXT NOT NULL,
            estado_moderacion TEXT NOT NULL DEFAULT 'aprobado'
        );
        CREATE TABLE solicitudes_viaje (
            id TEXT PRIMARY KEY,
            pasajero_id TEXT NOT NULL,
            origen TEXT NOT NULL,
            destino TEXT NOT NULL,
            fecha_salida TEXT NOT NULL,
            estado TEXT NOT NULL DEFAULT 'activa',
            creado TEXT NOT NULL,
            origen_latitud REAL,
            origen_longitud REAL,
            destino_latitud REAL,
            destino_longitud REAL,
            evento_id TEXT,
            evento_nombre TEXT,
            evento_ubicacion TEXT
            hora_salida TEXT,
            cantidad_pasajeros INTEGER NOT NULL DEFAULT 1,
            codigo_compartir TEXT
        );
        """
    )

    # Mantiene el esquema del fixture alineado con las columnas actuales.
    columnas = {
        fila["name"]
        for fila in con.execute("PRAGMA table_info(solicitudes_viaje)").fetchall()
    }

    for columna, tipo in (
        ("hora_salida", "TEXT"),
        ("cantidad_pasajeros", "INTEGER NOT NULL DEFAULT 1"),
        ("codigo_compartir", "TEXT"),
    ):
        if columna not in columnas:
            con.execute(
                f"ALTER TABLE solicitudes_viaje ADD COLUMN {columna} {tipo}"
            )

    @contextmanager
    def abrir_conexion():
        try:
            yield con
            con.commit()
        except BaseException:
            con.rollback()
            raise

    return con, abrir_conexion


def _agregar_usuario(con, usuario_id: str, ciudad: str | None, rol: str) -> None:
    con.execute(
        "INSERT INTO usuarios (google_id, nombre, ciudad) VALUES (?, ?, ?)",
        (usuario_id, usuario_id.title(), ciudad),
    )
    con.execute(
        "INSERT INTO roles_usuario (usuario_id, rol) VALUES (?, ?)",
        (usuario_id, rol),
    )


def _crear_gestor(abrir_conexion):
    return GestorSolicitudesViaje(abrir_conexion=abrir_conexion)


def _body(
    origen: str,
    destino: str,
    *,
    evento_id: str | None = None,
) -> SolicitudViajeBody:
    salida = (datetime.now(timezone.utc) + timedelta(days=2)).replace(microsecond=0)
    return SolicitudViajeBody(
        origen=origen,
        destino=destino,
        fecha_salida=salida.isoformat(),
        evento_id=evento_id,
    )


def test_alerta_notifica_solo_a_conductores_de_las_localidades_del_recorrido(monkeypatch):
    con, abrir = _crear_almacen()
    monkeypatch.setattr(casos_solicitudes, "bloquear_recurso", lambda *_args: None)
    _agregar_usuario(con, "pasajero", "Villa María", "pasajero")
    _agregar_usuario(con, "conductor-vm", "Villa María", "conductor")
    _agregar_usuario(con, "conductor-rio-cuarto", "Río Cuarto", "conductor")
    _agregar_usuario(con, "conductor-cordoba", "Córdoba", "conductor")
    _agregar_usuario(con, "conductor-rosario", "Rosario", "conductor")
    con.commit()

    destinatarios: list[str] = []
    monkeypatch.setattr(
        casos_solicitudes,
        "notificar",
        lambda _con, usuario_id, *_args, **_kwargs: destinatarios.append(usuario_id),
    )

    resultado = _crear_gestor(abrir).crear(
        _body("Villa María, Córdoba", "Río Cuarto, Córdoba"),
        {"google_id": "pasajero"},
    )

    assert set(destinatarios) == {"conductor-vm", "conductor-rio-cuarto"}
    assert resultado["conductores_notificados"] == 2
    assert resultado["estado"] == "activa"

    alertas_vm = _crear_gestor(abrir).listar({"google_id": "conductor-vm"})["solicitudes"]
    alertas_rosario = _crear_gestor(abrir).listar({"google_id": "conductor-rosario"})["solicitudes"]
    assert [alerta["id"] for alerta in alertas_vm] == [resultado["id"]]
    assert alertas_rosario == []
    con.close()


def test_evento_notifica_a_conductor_de_la_sede_aunque_el_recorrido_sea_otro(monkeypatch):
    con, abrir = _crear_almacen()
    monkeypatch.setattr(casos_solicitudes, "bloquear_recurso", lambda *_args: None)
    _agregar_usuario(con, "pasajero", "Mendoza", "pasajero")
    _agregar_usuario(con, "conductor-evento", "Villa María", "conductor")
    _agregar_usuario(con, "conductor-ajeno", "Rosario", "conductor")
    con.execute(
        """INSERT INTO eventos (id, nombre, ubicacion, estado_moderacion)
           VALUES (?, ?, ?, 'aprobado')""",
        ("evento-1", "Festival", "Predio de eventos, Villa María"),
    )
    con.commit()

    destinatarios: list[str] = []
    monkeypatch.setattr(
        casos_solicitudes,
        "notificar",
        lambda _con, usuario_id, *_args, **_kwargs: destinatarios.append(usuario_id),
    )

    resultado = _crear_gestor(abrir).crear(
        _body("Mendoza, Mendoza", "San Juan, San Juan", evento_id="evento-1"),
        {"google_id": "pasajero"},
    )

    assert destinatarios == ["conductor-evento"]
    assert resultado["evento_id"] == "evento-1"
    assert resultado["evento_nombre"] == "Festival"
    alertas = _crear_gestor(abrir).listar({"google_id": "conductor-evento"})["solicitudes"]
    assert len(alertas) == 1
    assert alertas[0]["evento_ubicacion"] == "Predio de eventos, Villa María"
    con.close()


def test_conductor_sin_localidad_no_recibe_alertas_genericas(monkeypatch):
    con, abrir = _crear_almacen()
    monkeypatch.setattr(casos_solicitudes, "bloquear_recurso", lambda *_args: None)
    _agregar_usuario(con, "pasajero", "Villa María", "pasajero")
    _agregar_usuario(con, "conductor-sin-ciudad", None, "conductor")
    con.commit()

    destinatarios: list[str] = []
    monkeypatch.setattr(
        casos_solicitudes,
        "notificar",
        lambda _con, usuario_id, *_args, **_kwargs: destinatarios.append(usuario_id),
    )

    _crear_gestor(abrir).crear(
        _body("Villa María, Córdoba", "Río Cuarto, Córdoba"),
        {"google_id": "pasajero"},
    )

    assert destinatarios == []
    assert _crear_gestor(abrir).listar({"google_id": "conductor-sin-ciudad"})["solicitudes"] == []
    con.close()


def test_cuenta_con_dos_roles_consulta_alertas_segun_el_modo_activo():
    con, abrir = _crear_almacen()
    _agregar_usuario(con, "usuario-mixto", "Villa María", "pasajero")
    con.execute(
        "INSERT INTO roles_usuario (usuario_id, rol) VALUES (?, ?)",
        ("usuario-mixto", "conductor"),
    )
    _agregar_usuario(con, "otro-pasajero", "Córdoba", "pasajero")

    ahora = datetime.now(timezone.utc).replace(microsecond=0)
    salida = (ahora + timedelta(days=2)).isoformat()
    creado = ahora.isoformat()
    con.executemany(
        """INSERT INTO solicitudes_viaje
           (id, pasajero_id, origen, destino, fecha_salida, estado, creado)
           VALUES (?, ?, ?, ?, ?, 'activa', ?)""",
        [
            ("alerta-propia", "usuario-mixto", "Córdoba, Córdoba", "Rosario, Santa Fe", salida, creado),
            ("alerta-ajena", "otro-pasajero", "Villa María, Córdoba", "Río Cuarto, Córdoba", salida, creado),
        ],
    )
    con.commit()

    gestor = _crear_gestor(abrir)
    alertas_pasajero = gestor.listar({"google_id": "usuario-mixto"}, modo="pasajero")["solicitudes"]
    alertas_conductor = gestor.listar({"google_id": "usuario-mixto"}, modo="conductor")["solicitudes"]

    assert [alerta["id"] for alerta in alertas_pasajero] == ["alerta-propia"]
    assert [alerta["id"] for alerta in alertas_conductor] == ["alerta-ajena"]

    with pytest.raises(casos_solicitudes.ErrorSolicitudViaje) as error:
        gestor.listar({"google_id": "otro-pasajero"}, modo="conductor")
    assert error.value.codigo == 403
    con.close()


def test_coincidencia_localidad_ignora_acentos_y_mayusculas():
    assert casos_solicitudes._coincide_localidad(
        "VILLA MARIA", "Villa María, Córdoba", "Rosario, Santa Fe"
    )
    assert not casos_solicitudes._coincide_localidad(
        "Córdoba", "Villa María, Córdoba", "Río Cuarto, Córdoba"
    )


def test_coincide_con_evento_cuando_la_sede_no_tiene_separadores():
    assert casos_solicitudes._coincide_localidad(
        "Villa María, Córdoba",
        "Mendoza, Mendoza",
        "San Juan, San Juan",
        "Anfiteatro Municipal Villa María",
    )
    assert casos_solicitudes._coincide_localidad(
        "Villa María, Córdoba",
        "Mendoza, Mendoza",
        "San Juan, San Juan",
        "Villa María - Predio Municipal",
    )



def test_pasajero_puede_limpiar_sus_alertas_sin_afectar_otros_usuarios(monkeypatch):
    con, abrir = _crear_almacen()
    monkeypatch.setattr(casos_solicitudes, "bloquear_recurso", lambda *_args: None)
    _agregar_usuario(con, "pasajero", "Villa María", "pasajero")
    _agregar_usuario(con, "otro-pasajero", "Villa María", "pasajero")
    _agregar_usuario(con, "conductor", "Villa María", "conductor")
    ahora = datetime.now(timezone.utc).replace(microsecond=0)
    salida = (ahora + timedelta(days=2)).isoformat()
    creado = ahora.isoformat()
    con.executemany(
        """INSERT INTO solicitudes_viaje
           (id, pasajero_id, origen, destino, fecha_salida, estado, creado)
           VALUES (?, ?, ?, ?, ?, 'activa', ?)""",
        [
            ("propia-1", "pasajero", "Villa María, Córdoba", "Río Cuarto, Córdoba", salida, creado),
            ("propia-2", "pasajero", "Villa María, Córdoba", "Córdoba, Córdoba", salida, creado),
            ("ajena-1", "otro-pasajero", "Villa María, Córdoba", "Rosario, Santa Fe", salida, creado),
        ],
    )
    con.commit()

    gestor = _crear_gestor(abrir)
    resultado = gestor.retirar_todas({"google_id": "pasajero"})

    assert resultado == {"ok": True, "retiradas": 2}
    alertas_propias = gestor.listar(
        {"google_id": "pasajero"},
        modo="pasajero",
    )["solicitudes"]

    assert {
        alerta["id"]: alerta["estado"]
        for alerta in alertas_propias
    } == {
        "propia-1": "cancelada",
        "propia-2": "cancelada",
    }

    alertas_ajenas = gestor.listar(
        {"google_id": "otro-pasajero"},
        modo="pasajero",
    )["solicitudes"]

    assert [alerta["id"] for alerta in alertas_ajenas] == ["ajena-1"]
    assert alertas_ajenas[0]["estado"] == "activa"
    alertas_conductor = gestor.listar({"google_id": "conductor"}, modo="conductor")["solicitudes"]
    assert [alerta["id"] for alerta in alertas_conductor] == ["ajena-1"]
    estados = {
        fila["id"]: fila["estado"]
        for fila in con.execute("SELECT id, estado FROM solicitudes_viaje").fetchall()
    }
    assert estados == {
        "propia-1": "cancelada",
        "propia-2": "cancelada",
        "ajena-1": "activa",
    }
    con.close()


def test_listado_pasajero_conserva_alertas_canceladas_sin_limite_diario(monkeypatch):
    con, abrir = _crear_almacen()
    monkeypatch.setattr(casos_solicitudes, "bloquear_recurso", lambda *_args: None)
    _agregar_usuario(con, "pasajero", "Villa María", "pasajero")

    ahora = datetime.now(timezone.utc).replace(microsecond=0)
    salida = (ahora + timedelta(days=2)).isoformat()
    creado = ahora.isoformat()

    con.executemany(
        """INSERT INTO solicitudes_viaje
           (id, pasajero_id, origen, destino, fecha_salida, estado, creado)
           VALUES (?, ?, ?, ?, ?, ?, ?)""",
        [
            ("activa", "pasajero", "Villa María, Córdoba", "Río Cuarto, Córdoba", salida, "activa", creado),
            ("cancelada-1", "pasajero", "Villa María, Córdoba", "Córdoba, Córdoba", salida, "cancelada", creado),
            ("cancelada-2", "pasajero", "Villa María, Córdoba", "Rosario, Santa Fe", salida, "cancelada", creado),
        ],
    )
    con.commit()

    respuesta = _crear_gestor(abrir).listar(
        {"google_id": "pasajero"},
        modo="pasajero",
    )

    alertas_por_id = {
        alerta["id"]: alerta
        for alerta in respuesta["solicitudes"]
    }

    assert set(alertas_por_id) == {"activa", "cancelada-1", "cancelada-2"}
    assert alertas_por_id["activa"]["estado"] == "activa"
    assert alertas_por_id["cancelada-1"]["estado"] == "cancelada"
    assert alertas_por_id["cancelada-2"]["estado"] == "cancelada"
    assert "alertas_publicadas_hoy" not in respuesta

    con.close()

def test_limpiar_alertas_repetidamente_es_seguro(monkeypatch):
    con, abrir = _crear_almacen()
    monkeypatch.setattr(casos_solicitudes, "bloquear_recurso", lambda *_args: None)
    _agregar_usuario(con, "pasajero", "Villa María", "pasajero")
    con.commit()

    gestor = _crear_gestor(abrir)
    assert gestor.retirar_todas({"google_id": "pasajero"}) == {"ok": True, "retiradas": 0}
    assert gestor.retirar_todas({"google_id": "pasajero"}) == {"ok": True, "retiradas": 0}
    con.close()



def test_conductor_sin_rol_pasajero_no_puede_limpiar_alertas(monkeypatch):
    con, abrir = _crear_almacen()
    monkeypatch.setattr(casos_solicitudes, "bloquear_recurso", lambda *_args: None)
    _agregar_usuario(con, "conductor", "Villa María", "conductor")
    con.commit()

    gestor = _crear_gestor(abrir)
    with pytest.raises(casos_solicitudes.ErrorSolicitudViaje) as error:
        gestor.retirar_todas({"google_id": "conductor"})

    assert error.value.codigo == 403
    con.close()
