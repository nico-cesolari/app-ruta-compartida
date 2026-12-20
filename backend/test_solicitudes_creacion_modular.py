# Archivo: backend/test_solicitudes_creacion_modular.py
"""Pruebas de persistencia, orquestación y contrato de solicitudes."""
from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from contextlib import contextmanager

from modulos.viajes import servicio_solicitudes_creacion as servicio
from modulos.viajes.casos_uso import solicitudes as servicio_edicion
from modulos.viajes import repositorio_solicitudes_creacion as compatibilidad_repositorio
from modulos.viajes.persistencia import solicitudes_creacion as repositorio
from modulos.viajes import repositorio_solicitudes as compatibilidad_decisiones
from modulos.viajes.persistencia import solicitudes as repositorio_decisiones
from modulos.viajes.modelos import PasajeroBody, SolicitudBody
from modulos.viajes.router_solicitudes_creacion import crear_router

ESQUEMA = """
CREATE TABLE viajes (
    id TEXT, conductor_id TEXT, estado TEXT, fecha_salida TEXT,
    acepta_mascotas INTEGER, acepta_bebes INTEGER, metodos_pago TEXT,
    layout_asientos TEXT, origen TEXT, destino TEXT,
    origen_latitud REAL, origen_longitud REAL, destino_latitud REAL,
    destino_longitud REAL, asientos_disponibles INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE solicitudes_reserva (
    id TEXT, viaje_id TEXT, pasajero_id TEXT, cantidad_asientos INTEGER,
    motivo_viaje TEXT NOT NULL DEFAULT 'otro', detalle_motivo_viaje TEXT NOT NULL DEFAULT '',
    asientos_ids TEXT, propuesta_cantidad_asientos INTEGER,
    propuesta_asientos_ids TEXT, propuesta_vencimiento TEXT,
    metodo_pago TEXT, pasajeros_json TEXT,
    viaja_con_mascota INTEGER, cantidad_mascotas INTEGER, detalle_mascotas TEXT,
    viaja_con_bebe INTEGER, cantidad_bebes INTEGER, detalle_bebes TEXT,
    confirmo_condiciones_bebe INTEGER, estado TEXT, creado TEXT, actualizado TEXT
);
CREATE TABLE conversaciones (id TEXT, viaje_id TEXT, pasajero_id TEXT, conductor_id TEXT, creada TEXT);
CREATE TABLE solicitudes_asientos_activos (
    viaje_id TEXT NOT NULL, solicitud_id TEXT NOT NULL, asiento_id TEXT NOT NULL,
    PRIMARY KEY (viaje_id, asiento_id), UNIQUE (solicitud_id, asiento_id)
);
CREATE TABLE solicitudes_identidades_activas (
    solicitud_id TEXT NOT NULL, identidad_hash TEXT NOT NULL,
    PRIMARY KEY (solicitud_id, identidad_hash)
);
CREATE INDEX idx_solicitudes_identidad_hash
    ON solicitudes_identidades_activas (identidad_hash, solicitud_id);
CREATE TABLE usuarios (google_id TEXT, nombre TEXT);
CREATE TABLE usuarios_bloqueados (
    bloqueador_id TEXT NOT NULL,
    bloqueado_id TEXT NOT NULL,
    PRIMARY KEY (bloqueador_id, bloqueado_id)
);
INSERT INTO viajes VALUES (
    'viaje-1', 'conductor-1', 'publicado', '2099-01-01T10:00:00+00:00',
    0, 0, '["efectivo"]', '[]', 'Bell Ville', 'Villa María',
    NULL, NULL, NULL, NULL, 1
);
INSERT INTO usuarios VALUES ('pasajero-1', 'Ana Pérez');
"""


def _conexion() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(ESQUEMA)
    return con


def _datos_solicitud() -> dict:
    return {
        "id": "solicitud-1", "viaje_id": "viaje-1", "pasajero_id": "pasajero-1",
        "cantidad_asientos": 1, "motivo_viaje": "trabajo", "detalle_motivo_viaje": "", "asientos_ids": '["seat-1"]',
        "metodo_pago": "efectivo", "pasajeros_json": '[{"nombre_completo":"Ana Pérez"}]',
        "viaja_con_mascota": 0, "cantidad_mascotas": 0, "detalle_mascotas": "",
        "viaja_con_bebe": 0, "cantidad_bebes": 0, "detalle_bebes": "",
        "confirmo_condiciones_bebe": 0, "creado": "2026-11-07", "actualizado": "2026-11-07",
    }


def test_repositorio_inserta_y_detecta_solicitudes_activas() -> None:
    con = _conexion()
    repositorio.insertar_solicitud(con, _datos_solicitud())
    fila = repositorio.obtener_solicitud(con, "solicitud-1")
    activas = repositorio.tiene_solicitud_activa(con, "viaje-1", "pasajero-1")
    reservas = repositorio.listar_reservas_activas_para_solapamiento(con)
    assert fila["estado"] == "pendiente" and activas
    assert reservas[0]["viaje_id"] == "viaje-1"
    assert repositorio.obtener_nombre_pasajero(con, "pasajero-1") == "Ana Pérez"
    con.close()


def test_reservas_de_viajes_cancelados_o_finalizados_no_bloquean_solapamientos() -> None:
    con = _conexion()
    repositorio.insertar_solicitud(con, _datos_solicitud())

    assert len(repositorio.listar_reservas_activas_para_solapamiento(con)) == 1

    for estado in ("finalizado", "cancelado"):
        con.execute(
            "UPDATE viajes SET estado = ? WHERE id = 'viaje-1'",
            (estado,),
        )
        assert repositorio.listar_reservas_activas_para_solapamiento(con) == []
    con.close()


def test_indice_solapamiento_ignora_viajes_no_activos_con_huellas_heredadas() -> None:
    con = _conexion()
    con.execute(
        "UPDATE viajes SET fecha_salida = '2099-01-01T10:00:00.000000Z' WHERE id = 'viaje-1'"
    )
    repositorio.insertar_solicitud(con, _datos_solicitud())
    repositorio_decisiones.registrar_identidades_activas(
        con, "solicitud-1", ["k1:identidad-heredada"],
    )
    desde = datetime(2099, 1, 1, tzinfo=timezone.utc)
    hasta = datetime(2099, 1, 2, tzinfo=timezone.utc)

    assert len(repositorio.listar_reservas_activas_por_identidades(
        con, ["k1:identidad-heredada"], desde, hasta,
    )) == 1

    for estado in ("finalizado", "cancelado"):
        con.execute(
            "UPDATE viajes SET estado = ? WHERE id = 'viaje-1'",
            (estado,),
        )
        assert repositorio.listar_reservas_activas_por_identidades(
            con, ["k1:identidad-heredada"], desde, hasta,
        ) == []
    con.close()


def _parchear_conexion(monkeypatch, con) -> None:
    @contextmanager
    def abrir_conexion():
        yield con
    monkeypatch.setattr(servicio, "conexion", abrir_conexion)


def _parchear_reglas(monkeypatch) -> None:
    monkeypatch.setattr(servicio, "exigir_rol", lambda *args: None)
    monkeypatch.setattr(servicio, "estado_asientos", lambda *args: {
        "layout_asientos": [{"id": "seat-1", "rol": "pasajero"}],
        "asientos_bloqueados": [], "asientos_disponibles": 1,
    })
    monkeypatch.setattr(
        servicio, "normalizar_pasajeros",
        lambda *args: [{
            "usuario_id": "pasajero-1", "nombre_completo": "Ana Pérez",
        }],
    )


def _parchear_persistencia(monkeypatch, viaje, almacen, eventos) -> None:
    monkeypatch.setattr(
        servicio.repositorio_reservas, "registrar_asientos_activos",
        lambda *args: None,
    )
    monkeypatch.setattr(repositorio, "obtener_viaje", lambda *args: viaje)
    monkeypatch.setattr(repositorio, "tiene_solicitud_activa", lambda *args: False)
    monkeypatch.setattr(repositorio, "listar_reservas_activas_por_identidades", lambda *args: [])
    monkeypatch.setattr(repositorio, "insertar_solicitud", lambda _con, datos: almacen.update(datos))
    monkeypatch.setattr(
        servicio, "sincronizar_disponibilidad_viaje",
        lambda _con, viaje_id: eventos.append(("disponibilidad", viaje_id)),
    )
    monkeypatch.setattr(
        servicio, "asegurar_conversacion_viaje",
        lambda _con, viaje, uid, creado: eventos.append(
            ("conversacion", "chat-test", uid, creado)
        ),
    )
    monkeypatch.setattr(
        repositorio, "obtener_solicitud",
        lambda *_: {**almacen, "estado": "pendiente"},
    )


def _parchear_notificaciones(monkeypatch, eventos) -> None:
    monkeypatch.setattr(
        servicio, "notificar",
        lambda _con, destino, *_args, **_kwargs: eventos.append(("notificacion", destino)),
    )
    monkeypatch.setattr(
        servicio, "registrar_actividad",
        lambda _con, uid, *_args: eventos.append(("actividad", uid)),
    )


def test_solicitud_crea_conversacion_notifica_y_registra_actividad(monkeypatch) -> None:
    con, eventos, almacen = _conexion(), [], {}
    viaje = dict(con.execute("SELECT * FROM viajes WHERE id = 'viaje-1'").fetchone())
    _parchear_conexion(monkeypatch, con)
    _parchear_reglas(monkeypatch)
    _parchear_persistencia(monkeypatch, viaje, almacen, eventos)
    _parchear_notificaciones(monkeypatch, eventos)
    body = SolicitudBody(
        cantidad_asientos=1, motivo_viaje="otro",
        detalle_motivo_viaje="Trámite personal",
        asientos_ids=["seat-1"],
        pasajeros=[PasajeroBody(usuario_id="pasajero-1", nombre="Ana", metodo_pago="efectivo")],
    )
    resultado = servicio.solicitar_reserva(
        "viaje-1", body, {"google_id": "pasajero-1", "nombre": "Ana Pérez"}
    )
    _verificar_solicitud_creada(resultado, eventos, con)
    assert almacen["detalle_motivo_viaje"] == "Trámite personal"
    con.close()



def test_solicitud_bloquea_cuenta_antes_que_viaje(monkeypatch) -> None:
    """La baja de cuenta y la creación de reservas comparten el mismo lock raíz."""
    con, eventos, almacen = _conexion(), [], {}
    viaje = dict(con.execute("SELECT * FROM viajes WHERE id = 'viaje-1'").fetchone())
    _parchear_reglas(monkeypatch)
    _parchear_persistencia(monkeypatch, viaje, almacen, eventos)
    _parchear_notificaciones(monkeypatch, eventos)

    @contextmanager
    def abrir_conexion():
        yield con

    bloqueos = []

    def registrar_bloqueo(_conexion, recurso):
        bloqueos.append(recurso)

    body = SolicitudBody(
        cantidad_asientos=1,
        asientos_ids=["seat-1"],
        pasajeros=[
            PasajeroBody(
                usuario_id="pasajero-1",
                nombre="Ana",
                metodo_pago="efectivo",
            )
        ],
    )
    gestor = servicio.GestorCreacionSolicitud(
        abrir_conexion=abrir_conexion,
        bloquear=registrar_bloqueo,
    )

    resultado = gestor.ejecutar(
        "viaje-1",
        body,
        {"google_id": "pasajero-1", "nombre": "Ana Pérez"},
    )

    assert resultado["estado"] == "pendiente"
    assert bloqueos[:2] == ["cuenta:pasajero-1", "viaje:viaje-1"]
    assert any(recurso.startswith("identidad-reserva:") for recurso in bloqueos[2:])
    con.close()

def _verificar_solicitud_creada(resultado, eventos, con) -> None:
    assert resultado["estado"] == "pendiente"
    assert resultado["asientos_ids"] == ["seat-1"]
    assert con.in_transaction
    assert sum(item[0] == "conversacion" for item in eventos) == 1
    assert sum(item[0] == "notificacion" for item in eventos) == 1
    assert sum(item[0] == "actividad" for item in eventos) == 2
    assert eventos.count(("disponibilidad", "viaje-1")) == 1


def test_migracion_prioriza_reservas_aceptadas_y_es_idempotente() -> None:
    from compartido.migraciones import _migrar_asientos_reservas_activos

    con = _conexion()
    con.execute(
        """INSERT INTO solicitudes_reserva
           (id, viaje_id, pasajero_id, cantidad_asientos, asientos_ids,
            estado, creado, actualizado)
           VALUES
           ('solicitud-pendiente', 'viaje-1', 'pasajero-1', 1, '["seat-1"]',
            'pendiente', '2026-01-01', '2026-01-01'),
           ('solicitud-aceptada', 'viaje-1', 'pasajero-1', 1, '["seat-1"]',
            'aceptada', '2026-01-02', '2026-01-02')"""
    )

    _migrar_asientos_reservas_activos(con)
    _migrar_asientos_reservas_activos(con)

    filas = con.execute(
        "SELECT solicitud_id, asiento_id FROM solicitudes_asientos_activos"
    ).fetchall()
    assert [(fila["solicitud_id"], fila["asiento_id"]) for fila in filas] == [
        ("solicitud-aceptada", "seat-1")
    ]
    con.close()


def test_baja_cuenta_libera_solo_las_asignaciones_relacionadas() -> None:
    con = _conexion()
    con.execute(
        "UPDATE viajes SET conductor_id = 'cuenta-baja' WHERE id = 'viaje-1'"
    )
    con.execute(
        """INSERT INTO viajes (
            id, conductor_id, estado, fecha_salida, origen, destino,
            acepta_mascotas, acepta_bebes, metodos_pago, layout_asientos,
            origen_latitud, origen_longitud, destino_latitud, destino_longitud
        ) VALUES (
            'viaje-2', 'conductor-2', 'publicado', '2099-01-01T10:00:00+00:00',
            'Origen 2', 'Destino 2', 0, 0, '["efectivo"]', '[]',
            NULL, NULL, NULL, NULL
        )"""
    )
    for solicitud_id, viaje_id, pasajero_id, asiento_id in (
        ("sol-pasajero", "viaje-2", "cuenta-baja", "seat-1"),
        ("sol-conductor", "viaje-1", "otra-cuenta", "seat-2"),
        ("sol-ajena", "viaje-2", "otra-cuenta", "seat-3"),
    ):
        con.execute(
            """INSERT INTO solicitudes_reserva
               (id, viaje_id, pasajero_id, cantidad_asientos, asientos_ids,
                metodo_pago, pasajeros_json, viaja_con_mascota, cantidad_mascotas,
                detalle_mascotas, viaja_con_bebe, cantidad_bebes, detalle_bebes,
                confirmo_condiciones_bebe, estado, creado, actualizado)
               VALUES (?, ?, ?, 1, ?, 'efectivo', '[]', 0, 0, '', 0, 0, '', 0,
                       'aceptada', 'hoy', 'hoy')""",
            (solicitud_id, viaje_id, pasajero_id, f'["{asiento_id}"]'),
        )
        repositorio_decisiones.registrar_asientos_activos(
            con, viaje_id, solicitud_id, [asiento_id],
        )

    from modulos.viajes.politicas_solapamiento import hash_identidad_reserva

    for solicitud_id, pasajero_id in (
        ("sol-pasajero", "cuenta-baja"),
        ("sol-conductor", "otra-cuenta"),
        ("sol-ajena", "otra-cuenta"),
    ):
        repositorio_decisiones.registrar_identidades_activas(
            con, solicitud_id,
            [hash_identidad_reserva(("cuenta", pasajero_id))],
        )
    identidades_liberadas = repositorio_decisiones.limpiar_identidades_activas_de_cuenta(
        con, "cuenta-baja",
    )
    assert identidades_liberadas == 2

    liberados = repositorio_decisiones.limpiar_asientos_activos_de_cuenta(
        con, "cuenta-baja",
    )

    assert liberados == 2
    restantes_identidades = con.execute(
        "SELECT solicitud_id FROM solicitudes_identidades_activas"
    ).fetchall()
    assert [fila["solicitud_id"] for fila in restantes_identidades] == ["sol-ajena"]
    restantes = con.execute(
        """SELECT solicitud_id, asiento_id
           FROM solicitudes_asientos_activos ORDER BY solicitud_id"""
    ).fetchall()
    assert [(fila["solicitud_id"], fila["asiento_id"]) for fila in restantes] == [
        ("sol-ajena", "seat-3")
    ]
    con.close()


def test_edicion_y_cierre_sincronizan_liberacion_de_plazas() -> None:
    con = _conexion()
    repositorio_decisiones.registrar_asientos_activos(
        con, "viaje-1", "solicitud-a", ["seat-1"],
    )

    repositorio_decisiones.reemplazar_asientos_activos(
        con, "viaje-1", "solicitud-a", ["seat-2"],
    )
    filas = con.execute(
        "SELECT asiento_id FROM solicitudes_asientos_activos WHERE solicitud_id = ?",
        ("solicitud-a",),
    ).fetchall()
    assert [fila["asiento_id"] for fila in filas] == ["seat-2"]

    liberados = repositorio_decisiones.liberar_asientos_activos(
        con, "solicitud-a",
    )
    assert liberados == 1
    assert con.execute(
        "SELECT count(*) FROM solicitudes_asientos_activos"
    ).fetchone()[0] == 0
    con.close()


def test_asiento_activo_no_puede_asignarse_a_dos_solicitudes() -> None:
    con = _conexion()
    repositorio_decisiones.registrar_asientos_activos(
        con, "viaje-1", "solicitud-a", ["seat-1"],
    )
    import pytest
    with pytest.raises(sqlite3.IntegrityError):
        repositorio_decisiones.registrar_asientos_activos(
            con, "viaje-1", "solicitud-b", ["seat-1"],
        )
    assert con.execute(
        "SELECT count(*) FROM solicitudes_asientos_activos"
    ).fetchone()[0] == 1
    con.close()


def test_identidad_guardada_admite_pasajero_antiguo_sin_lista_json() -> None:
    assert servicio._identidades_reserva_existente({
        "pasajero_id": "pasajero-antiguo", "pasajeros_json": None,
    }) == {("cuenta", "pasajero-antiguo")}


def test_router_conserva_post_y_nombre_de_operacion() -> None:
    router = crear_router(lambda: {"google_id": "pasajero-1"})
    contratos = {
        (ruta.path, metodo, ruta.name)
        for ruta in router.routes
        for metodo in getattr(ruta, "methods", set())
    }
    assert (
        "/viajes/{viaje_id}/solicitudes", "POST", "solicitar_reserva"
    ) in contratos

def test_bloquea_identidades_de_pasajeros_en_orden_estable_y_sin_exponer_datos(monkeypatch):
    bloqueos = []
    monkeypatch.setattr(servicio, "bloquear_recurso", lambda _con, clave: bloqueos.append(clave))
    pasajeros = [
        {"usuario_id": "cuenta-privada", "nombre_completo": "Nombre Privado"},
        {"nombre_completo": "Persona Externa", "fecha_nacimiento": "1990-01-01"},
    ]

    servicio._bloquear_identidades_pasajeros(None, pasajeros)
    primer_resultado = list(bloqueos)
    bloqueos.clear()
    servicio._bloquear_identidades_pasajeros(None, list(reversed(pasajeros)))

    assert primer_resultado == bloqueos
    assert len(bloqueos) == 2
    assert all(clave.startswith("identidad-reserva:") for clave in bloqueos)
    assert all("Nombre Privado" not in clave for clave in bloqueos)
    assert all("cuenta-privada" not in clave for clave in bloqueos)
    assert all("Persona Externa" not in clave for clave in bloqueos)

    inyectados = []
    servicio._bloquear_identidades_pasajeros(
        None, pasajeros,
        lambda _con, clave: inyectados.append(clave),
    )
    assert inyectados == primer_resultado


def test_migracion_identidades_reserva_backfill_hmac_y_es_idempotente() -> None:
    from compartido.migraciones import _migrar_identidades_reservas_activas
    from modulos.viajes.politicas_solapamiento import hash_identidad_reserva

    con = _conexion()
    con.executemany(
        """INSERT INTO solicitudes_reserva
           (id, viaje_id, pasajero_id, cantidad_asientos, asientos_ids,
            estado, creado, actualizado, pasajeros_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        [
            (
                "reserva-activa", "viaje-1", "pasajero-1", 2, "[]",
                "pendiente", "hoy", "hoy",
                json.dumps(
                    [
                        {
                            "usuario_id": "amigo-1",
                            "nombre_completo": "Amigo Uno",
                        },
                        {
                            "nombre_completo": "María Pérez",
                            "fecha_nacimiento": "1990-01-01",
                        },
                    ],
                    ensure_ascii=False,
                ),
            ),
            (
                "reserva-cerrada", "viaje-1", "pasajero-1", 1, "[]",
                "cancelada", "ayer", "ayer",
                json.dumps([{"usuario_id": "amigo-2"}]),
            ),
        ],
    )

    _migrar_identidades_reservas_activas(con)
    _migrar_identidades_reservas_activas(con)

    filas = con.execute(
        """SELECT solicitud_id, identidad_hash
           FROM solicitudes_identidades_activas ORDER BY identidad_hash"""
    ).fetchall()
    esperados = sorted([
        hash_identidad_reserva(("cuenta", "amigo-1")),
        hash_identidad_reserva(("externo", "maria perez", "1990-01-01")),
    ])
    assert [(fila["solicitud_id"], fila["identidad_hash"]) for fila in filas] == [
        ("reserva-activa", valor) for valor in esperados
    ]
    assert all(len(fila["identidad_hash"]) == 67 for fila in filas)
    con.close()


def test_rechazo_y_cancelacion_liberan_el_indice_de_identidades() -> None:
    from modulos.viajes.politicas_solapamiento import hash_identidad_reserva

    con = _conexion()
    con.execute(
        """INSERT INTO solicitudes_reserva
           (id, viaje_id, pasajero_id, cantidad_asientos, estado, creado, actualizado)
           VALUES
           ('reserva-rechazada', 'viaje-1', 'pasajero-1', 1, 'pendiente', 'hoy', 'hoy'),
           ('reserva-cancelada', 'viaje-1', 'pasajero-1', 1, 'pendiente', 'hoy', 'hoy')"""
    )
    identidad_hash = hash_identidad_reserva(("cuenta", "pasajero-1"))
    repositorio_decisiones.registrar_identidades_activas(
        con, "reserva-rechazada", [identidad_hash],
    )
    repositorio_decisiones.registrar_identidades_activas(
        con, "reserva-cancelada", [identidad_hash],
    )

    assert repositorio_decisiones.actualizar_estado(
        con, "reserva-rechazada", "rechazada", "ahora",
    )
    assert con.execute(
        "SELECT COUNT(*) FROM solicitudes_identidades_activas WHERE solicitud_id = ?",
        ("reserva-rechazada",),
    ).fetchone()[0] == 0

    assert repositorio_decisiones.marcar_cancelada(
        con, "reserva-cancelada", "despues",
    )
    assert con.execute(
        "SELECT COUNT(*) FROM solicitudes_identidades_activas WHERE solicitud_id = ?",
        ("reserva-cancelada",),
    ).fetchone()[0] == 0
    con.close()


def test_transicion_de_solicitud_es_condicional_y_no_repite_cambios() -> None:
    con = _conexion()
    con.execute(
        """INSERT INTO solicitudes_reserva (
            id, viaje_id, pasajero_id, cantidad_asientos, estado, creado, actualizado
        ) VALUES ('solicitud-cas', 'viaje-1', 'pasajero-1', 1, 'pendiente', 'hoy', 'hoy')"""
    )

    assert repositorio_decisiones.actualizar_estado(
        con, "solicitud-cas", "aceptada", "ahora"
    ) is True
    assert repositorio_decisiones.actualizar_estado(
        con, "solicitud-cas", "rechazada", "despues"
    ) is False

    fila = con.execute(
        "SELECT estado, actualizado FROM solicitudes_reserva WHERE id = ?",
        ("solicitud-cas",),
    ).fetchone()
    assert fila["estado"] == "aceptada"
    assert fila["actualizado"] == "ahora"
    con.close()


def test_politicas_solapamiento_son_puras_y_compatibles_con_reservas_legacy() -> None:
    import inspect

    from modulos.viajes import politicas_solapamiento

    assert "compartido.persistencia" not in inspect.getsource(politicas_solapamiento)
    assert "fastapi" not in inspect.getsource(politicas_solapamiento)
    assert politicas_solapamiento.identidades_reserva_existente({
        "pasajero_id": "pasajero-antiguo", "pasajeros_json": None,
    }) == {("cuenta", "pasajero-antiguo")}
    assert politicas_solapamiento.intervalos_se_superponen(
        (servicio._instante_utc("2026-11-09T10:00:00Z"), servicio._instante_utc("2026-11-09T12:00:00Z")),
        (servicio._instante_utc("2026-11-09T11:00:00Z"), servicio._instante_utc("2026-11-09T13:00:00Z")),
    )


def test_fachada_historica_reexporta_la_persistencia_canonica() -> None:
    assert compatibilidad_repositorio.insertar_solicitud is repositorio.insertar_solicitud
    assert compatibilidad_repositorio.obtener_viaje is repositorio.obtener_viaje
    assert compatibilidad_repositorio.listar_reservas_activas_para_solapamiento is repositorio.listar_reservas_activas_para_solapamiento


def test_fachada_historica_de_decisiones_reexporta_la_persistencia_canonica() -> None:
    assert compatibilidad_decisiones.actualizar_estado is repositorio_decisiones.actualizar_estado
    assert compatibilidad_decisiones.buscar_para_decision is repositorio_decisiones.buscar_para_decision
    assert compatibilidad_decisiones.descontar_asientos is repositorio_decisiones.descontar_asientos
    assert compatibilidad_decisiones.registrar_asientos_activos is repositorio_decisiones.registrar_asientos_activos
    assert compatibilidad_decisiones.reemplazar_asientos_activos is repositorio_decisiones.reemplazar_asientos_activos
    assert compatibilidad_decisiones.liberar_asientos_activos is repositorio_decisiones.liberar_asientos_activos
    assert compatibilidad_decisiones.limpiar_asientos_activos_viaje is repositorio_decisiones.limpiar_asientos_activos_viaje
    assert compatibilidad_decisiones.limpiar_asientos_activos_de_cuenta is repositorio_decisiones.limpiar_asientos_activos_de_cuenta


def test_no_permite_reservar_el_propio_viaje(monkeypatch) -> None:
    import pytest

    viaje = {
        "id": "viaje-1",
        "conductor_id": "conductor-1",
        "estado": "publicado",
        "fecha_salida": "2099-01-01T10:00:00+00:00",
    }
    monkeypatch.setattr(
        servicio.repositorio,
        "obtener_viaje",
        lambda *_args: viaje,
    )

    with pytest.raises(
        servicio.ErrorSolicitudCreacion,
        match="No podés reservar tu propio viaje",
    ):
        servicio._validar_viaje(
            None,
            "viaje-1",
            "conductor-1",
            SolicitudBody(cantidad_asientos=1),
        )



def test_bloquea_identidades_en_un_lote_cuando_usa_el_adaptador_predeterminado(monkeypatch):
    lotes = []
    monkeypatch.setattr(
        servicio, "bloquear_recursos",
        lambda _con, recursos: lotes.append(list(recursos)),
    )
    pasajeros = [
        {"usuario_id": "cuenta-b", "nombre_completo": "Nombre B"},
        {"usuario_id": "cuenta-a", "nombre_completo": "Nombre A"},
    ]

    hashes = servicio._bloquear_identidades_pasajeros(None, pasajeros)

    assert len(lotes) == 1
    assert lotes[0] == sorted(lotes[0])
    assert len(lotes[0]) == 2
    assert all(clave.startswith("identidad-reserva:") for clave in lotes[0])
    assert all("cuenta-" not in clave and "Nombre" not in clave for clave in lotes[0])
    assert hashes == sorted(hashes)


def test_reserva_consulta_bloqueo_entre_pasajero_y_conductor(monkeypatch) -> None:
    con, eventos, almacen = _conexion(), [], {}
    viaje = dict(con.execute("SELECT * FROM viajes WHERE id = 'viaje-1'").fetchone())
    _parchear_conexion(monkeypatch, con)
    _parchear_reglas(monkeypatch)
    _parchear_persistencia(monkeypatch, viaje, almacen, eventos)
    _parchear_notificaciones(monkeypatch, eventos)
    consultas = []
    monkeypatch.setattr(
        servicio, "exigir_sin_bloqueo",
        lambda _con, pasajero, conductor: consultas.append((pasajero, conductor)),
        raising=False,
    )
    body = SolicitudBody(
        cantidad_asientos=1, asientos_ids=["seat-1"],
        pasajeros=[PasajeroBody(usuario_id="pasajero-1", nombre="Ana", metodo_pago="efectivo")],
    )

    servicio.solicitar_reserva(
        "viaje-1", body, {"google_id": "pasajero-1", "nombre": "Ana Pérez"}
    )

    assert consultas == [("pasajero-1", "conductor-1")]
    con.close()


def test_reserva_rechaza_bloqueo_mutuo_con_error_de_dominio(monkeypatch) -> None:
    from modulos.viajes.errores import ErrorReglaViaje

    con, eventos, almacen = _conexion(), [], {}
    viaje = dict(con.execute("SELECT * FROM viajes WHERE id = 'viaje-1'").fetchone())
    _parchear_conexion(monkeypatch, con)
    _parchear_reglas(monkeypatch)
    _parchear_persistencia(monkeypatch, viaje, almacen, eventos)
    _parchear_notificaciones(monkeypatch, eventos)

    def exigir(*_args):
        raise ErrorReglaViaje("sin_permiso", "Existe un bloqueo entre las cuentas.")

    monkeypatch.setattr(servicio, "exigir_sin_bloqueo", exigir, raising=False)
    body = SolicitudBody(
        cantidad_asientos=1, asientos_ids=["seat-1"],
        pasajeros=[PasajeroBody(usuario_id="pasajero-1", nombre="Ana", metodo_pago="efectivo")],
    )

    try:
        servicio.solicitar_reserva(
            "viaje-1", body, {"google_id": "pasajero-1", "nombre": "Ana Pérez"}
        )
        raise AssertionError("Una reserva con bloqueo mutuo debe rechazarse.")
    except servicio.ErrorSolicitudCreacion as error:
        assert error.codigo == 403
        assert "bloqueo" in error.mensaje.lower()
    assert almacen == {}
    con.close()


def _sembrar_reserva_para_edicion(con):
    datos = _datos_solicitud()
    datos["pasajeros_json"] = json.dumps([{
        "usuario_id": "pasajero-antiguo", "nombre_completo": "Pasajero Antiguo",
    }], ensure_ascii=False)
    repositorio.insertar_solicitud(con, datos)
    repositorio_decisiones.registrar_asientos_activos(
        con, "viaje-1", "solicitud-1", ["seat-1"],
    )
    hashes = servicio._hashes_identidades_pasajeros(
        json.loads(datos["pasajeros_json"]),
    )
    repositorio_decisiones.registrar_identidades_activas(
        con, "solicitud-1", hashes,
    )
    return hashes


def _gestor_modificacion(con, monkeypatch, eventos):
    @contextmanager
    def abrir_conexion():
        yield con

    estado = {
        "layout_asientos": [
            {"id": "seat-1", "rol": "pasajero"},
            {"id": "seat-2", "rol": "pasajero"},
        ],
        "asientos_bloqueados": ["seat-1"],
        "asientos_disponibles": 1,
    }
    monkeypatch.setattr(servicio_edicion, "estado_asientos", lambda *_args: estado)
    monkeypatch.setattr(
        servicio_edicion, "sincronizar_disponibilidad_viaje",
        lambda _con, viaje_id: eventos.append(("disponibilidad", viaje_id)),
    )
    monkeypatch.setattr(
        servicio, "normalizar_pasajeros",
        lambda _con, _uid, _entradas: [{
            "usuario_id": "pasajero-nuevo", "nombre_completo": "Pasajero Nuevo",
        }],
    )
    return servicio_edicion.GestorModificacionSolicitud(
        abrir_conexion=abrir_conexion,
        notificar_usuario=lambda *_args: eventos.append(("notificacion",)),
        reloj=lambda: "2098-11-29T12:00:00+00:00",
    )


def _body_edicion(**cambios):
    base = {
        "cantidad_asientos": 1,
        "asientos_ids": ["seat-2"],
        "metodo_pago": "efectivo",
        "pasajeros": [PasajeroBody(
            usuario_id="pasajero-nuevo", nombre="Pasajero",
            apellido="Nuevo", metodo_pago="efectivo",
        )],
        "viaja_con_mascota": True,
        "cantidad_mascotas": 1,
        "detalle_mascotas": "Perro pequeño",
        "viaja_con_bebe": True,
        "cantidad_bebes": 1,
        "detalle_bebes": "Sillita infantil",
        "confirmo_condiciones_bebe": True,
    }
    base.update(cambios)
    return SolicitudBody(**base)


def test_modificacion_actualiza_pasajeros_asientos_identidades_y_acompanantes(monkeypatch):
    con = _conexion()
    con.execute(
        "UPDATE viajes SET acepta_mascotas = 1, acepta_bebes = 1 WHERE id = 'viaje-1'"
    )
    hashes_anteriores = _sembrar_reserva_para_edicion(con)
    eventos = []
    gestor = _gestor_modificacion(con, monkeypatch, eventos)

    resultado = gestor.ejecutar(
        "solicitud-1", _body_edicion(),
        {"google_id": "pasajero-1", "nombre": "Ana Pérez"},
    )

    assert resultado["cantidad_asientos"] == 1
    assert resultado["asientos_ids"] == ["seat-2"]
    assert resultado["pasajeros"][0]["usuario_id"] == "pasajero-nuevo"
    assert resultado["viaja_con_mascota"] is True
    assert resultado["cantidad_mascotas"] == 1
    assert resultado["detalle_mascotas"] == "Perro pequeño"
    assert resultado["viaja_con_bebe"] is True
    assert resultado["cantidad_bebes"] == 1
    assert resultado["detalle_bebes"] == "Sillita infantil"
    assert resultado["confirmo_condiciones_bebe"] is True

    asientos = con.execute(
        "SELECT asiento_id FROM solicitudes_asientos_activos WHERE solicitud_id = 'solicitud-1'"
    ).fetchall()
    assert [fila["asiento_id"] for fila in asientos] == ["seat-2"]
    hashes_actuales = {
        fila["identidad_hash"] for fila in con.execute(
            "SELECT identidad_hash FROM solicitudes_identidades_activas WHERE solicitud_id = 'solicitud-1'"
        ).fetchall()
    }
    hashes_nuevos = set(servicio._hashes_identidades_pasajeros([{
        "usuario_id": "pasajero-nuevo", "nombre_completo": "Pasajero Nuevo",
    }]))
    assert hashes_actuales == hashes_nuevos
    assert hashes_actuales.isdisjoint(hashes_anteriores)
    assert ("disponibilidad", "viaje-1") in eventos
    assert ("notificacion",) in eventos
    con.close()


def test_modificacion_rechaza_acompanantes_por_encima_de_asientos_sin_mutar_reserva(monkeypatch):
    import pytest

    con = _conexion()
    con.execute(
        "UPDATE viajes SET acepta_mascotas = 1, acepta_bebes = 1 WHERE id = 'viaje-1'"
    )
    hashes_anteriores = _sembrar_reserva_para_edicion(con)
    eventos = []
    gestor = _gestor_modificacion(con, monkeypatch, eventos)
    original = dict(repositorio_decisiones.obtener_por_id(con, "solicitud-1"))
    body = _body_edicion(cantidad_mascotas=2, detalle_mascotas="Dos perros pequeños")

    with pytest.raises(servicio_edicion.ErrorSolicitud) as error:
        gestor.ejecutar(
            "solicitud-1", body,
            {"google_id": "pasajero-1", "nombre": "Ana Pérez"},
        )

    assert error.value.codigo == "dato_invalido"
    assert dict(repositorio_decisiones.obtener_por_id(con, "solicitud-1")) == original
    asientos = con.execute(
        "SELECT asiento_id FROM solicitudes_asientos_activos WHERE solicitud_id = 'solicitud-1'"
    ).fetchall()
    assert [fila["asiento_id"] for fila in asientos] == ["seat-1"]
    hashes_actuales = {
        fila["identidad_hash"] for fila in con.execute(
            "SELECT identidad_hash FROM solicitudes_identidades_activas WHERE solicitud_id = 'solicitud-1'"
        ).fetchall()
    }
    assert hashes_actuales == set(hashes_anteriores)
    assert eventos == []
    con.close()


def test_modificacion_rechaza_solapamiento_y_restablece_indices_anteriores(monkeypatch):
    import pytest

    con = _conexion()
    con.execute(
        "UPDATE viajes SET acepta_mascotas = 1, acepta_bebes = 1 WHERE id = 'viaje-1'"
    )
    hashes_anteriores = _sembrar_reserva_para_edicion(con)
    identidad_conflictiva = servicio._hashes_identidades_pasajeros([{
        "usuario_id": "pasajero-nuevo", "nombre_completo": "Pasajero Nuevo",
    }])[0]
    conflicto = _datos_solicitud()
    conflicto.update({
        "id": "solicitud-conflicto",
        "pasajero_id": "otro-pasajero",
        "pasajeros_json": json.dumps([{
            "usuario_id": "pasajero-nuevo", "nombre_completo": "Pasajero Nuevo",
        }]),
    })
    repositorio.insertar_solicitud(con, conflicto)
    repositorio_decisiones.registrar_identidades_activas(
        con, "solicitud-conflicto", [identidad_conflictiva],
    )
    eventos = []
    gestor = _gestor_modificacion(con, monkeypatch, eventos)
    original = dict(repositorio_decisiones.obtener_por_id(con, "solicitud-1"))

    with pytest.raises(servicio_edicion.ErrorSolicitud) as error:
        gestor.ejecutar(
            "solicitud-1", _body_edicion(),
            {"google_id": "pasajero-1", "nombre": "Ana Pérez"},
        )

    assert error.value.codigo == "conflicto"
    assert dict(repositorio_decisiones.obtener_por_id(con, "solicitud-1")) == original
    hashes_actuales = {
        fila["identidad_hash"] for fila in con.execute(
            "SELECT identidad_hash FROM solicitudes_identidades_activas WHERE solicitud_id = 'solicitud-1'"
        ).fetchall()
    }
    assert hashes_actuales == set(hashes_anteriores)
    assert eventos == []
    con.close()

def test_decision_conductor_no_puede_resolver_propuesta_parcial():
    fila = {
        "id": "solicitud-1",
        "conductor_id": "conductor-1",
        "estado": "pendiente",
        "propuesta_cantidad_asientos": 2,
    }

    resultado = servicio_edicion._validar_decision(
        fila, "solicitud-1", "aceptar", "conductor-1",
    )

    assert resultado is not None
    assert resultado["ok"] is False
    assert "propuesta parcial" in resultado["motivo"]


def test_edicion_pasajero_no_puede_modificar_con_propuesta_parcial():
    import pytest

    fila = {
        "id": "solicitud-1",
        "pasajero_id": "pasajero-1",
        "estado": "pendiente",
        "propuesta_cantidad_asientos": 1,
    }

    with pytest.raises(servicio_edicion.ErrorSolicitud) as error:
        servicio_edicion._validar_edicion(fila, "pasajero-1")

    assert "propuesta parcial pendiente" in error.value.mensaje
