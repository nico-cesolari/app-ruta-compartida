# Archivo: backend/test_estado_viaje_modular.py
"""Pruebas de persistencia y contratos del cierre de viajes."""
from __future__ import annotations

import pytest
import sqlite3
from contextlib import nullcontext

from modulos.viajes import repositorio_estado_viaje as compatibilidad_repositorio
from modulos.viajes import repositorio_solicitudes as compatibilidad_solicitudes
from modulos.viajes.persistencia import estado_viaje as repositorio
from modulos.viajes.router_estado_viaje import crear_router

ESQUEMA = """
CREATE TABLE viajes (id TEXT, conductor_id TEXT, estado TEXT, origen TEXT, destino TEXT);
CREATE TABLE seguimiento_viajes (viaje_id TEXT, finalizado TEXT);
CREATE TABLE solicitudes_reserva (
    id TEXT, viaje_id TEXT, pasajero_id TEXT, estado TEXT, actualizado TEXT
);
CREATE TABLE solicitudes_asientos_activos (
    viaje_id TEXT NOT NULL, solicitud_id TEXT NOT NULL, asiento_id TEXT NOT NULL,
    PRIMARY KEY (viaje_id, asiento_id), UNIQUE (solicitud_id, asiento_id)
);
CREATE TABLE solicitudes_identidades_activas (
    solicitud_id TEXT NOT NULL, identidad_hash TEXT NOT NULL,
    PRIMARY KEY (solicitud_id, identidad_hash)
);
CREATE TABLE paquetes (
    id TEXT, viaje_id TEXT, usuario_id TEXT, estado TEXT,
    estado_pago_sena TEXT DEFAULT 'pendiente',
    pago_sena_id TEXT, sena_seguridad_centavos INTEGER DEFAULT 100000,
    sena_seguridad REAL DEFAULT 1000,
    moneda_sena_codigo TEXT DEFAULT 'ARS'
);
CREATE TABLE pagos_sena_confirmados (
    id TEXT PRIMARY KEY, pago_id TEXT UNIQUE, paquete_id TEXT UNIQUE,
    confirmado_en TEXT
);
CREATE TABLE pagos_sena_reintegros (
    id TEXT PRIMARY KEY, pago_id TEXT UNIQUE, paquete_id TEXT,
    importe_centavos INTEGER, moneda_codigo TEXT, motivo TEXT,
    estado TEXT, registrado_en TEXT, resuelto_en TEXT,
    referencia_reintegro TEXT
);
CREATE TABLE historial_reintegros_sena (
    id TEXT PRIMARY KEY, reintegro_id TEXT, actor_id TEXT, accion TEXT,
    estado_anterior TEXT, estado_nuevo TEXT, estado_proveedor TEXT,
    referencia_proveedor TEXT, detalle TEXT, creado TEXT
);
INSERT INTO viajes VALUES ('v1', 'conductor-1', 'publicado', 'Bell Ville', 'Villa María');
INSERT INTO seguimiento_viajes VALUES ('v1', NULL);
INSERT INTO solicitudes_reserva VALUES ('r1', 'v1', 'pasajero-1', 'aceptada', NULL);
INSERT INTO solicitudes_reserva VALUES ('r2', 'v1', 'pasajero-2', 'pendiente', NULL);
INSERT INTO solicitudes_asientos_activos VALUES ('v1', 'r1', 'seat-1');
INSERT INTO solicitudes_asientos_activos VALUES ('v1', 'r2', 'seat-2');
INSERT INTO solicitudes_identidades_activas VALUES ('r1', 'k1:identidad-aceptada');
INSERT INTO solicitudes_identidades_activas VALUES ('r2', 'k1:identidad-pendiente');
INSERT INTO paquetes VALUES ('p1', 'v1', 'usuario-1', 'pendiente_pago', 'pendiente');
INSERT INTO paquetes VALUES ('p2', 'v1', 'usuario-2', 'entregado', 'pagada');
INSERT INTO paquetes VALUES ('p3', 'v1', 'usuario-3', 'aceptado', 'pagada');
"""


def _conexion() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(ESQUEMA)
    return con


def test_consultar_propiedad_y_finalizar_seguimiento() -> None:
    con = _conexion()
    propio = repositorio.obtener_viaje_propio(con, "v1", "conductor-1")
    ajeno = repositorio.obtener_viaje_propio(con, "v1", "otro-conductor")
    repositorio.actualizar_estado(con, "v1", "finalizado")
    repositorio.finalizar_seguimiento(con, "v1", "2026-11-07T12:00:00+00:00")
    fila = con.execute("SELECT estado FROM viajes WHERE id = 'v1'").fetchone()
    seguimiento = con.execute(
        "SELECT finalizado FROM seguimiento_viajes WHERE viaje_id = 'v1'"
    ).fetchone()
    assert propio["id"] == "v1" and ajeno is None
    assert fila["estado"] == "finalizado"
    assert seguimiento["finalizado"] == "2026-11-07T12:00:00+00:00"
    con.close()


def test_cancelacion_cambia_reservas_y_cierra_paquetes_no_terminales() -> None:
    con = _conexion()
    reservas = repositorio.listar_reservas_activas(con, "v1")
    paquetes = repositorio.listar_paquetes_pendientes(con, "v1")
    repositorio.cancelar_reservas_activas(con, "v1", "2026-11-07")
    repositorio.cancelar_paquetes_pendientes(con, "v1")
    estados_reservas = con.execute(
        "SELECT estado FROM solicitudes_reserva ORDER BY id"
    ).fetchall()
    estados_paquetes = con.execute(
        "SELECT estado FROM paquetes ORDER BY id"
    ).fetchall()
    assert [fila["id"] for fila in reservas] == ["r1", "r2"]
    assert [fila["id"] for fila in paquetes] == ["p1"]
    assert [fila["estado"] for fila in estados_reservas] == ["cancelada", "cancelada"]
    assert [fila["estado"] for fila in estados_paquetes] == ["cancelado", "entregado", "cancelado"]
    con.close()


def test_cancelar_viaje_libera_asignaciones_de_asientos(monkeypatch) -> None:
    from modulos.viajes.casos_uso import estado_viaje as casos_uso

    con = _conexion()
    con.execute(
        "INSERT INTO viajes VALUES ('v2', 'conductor-2', 'publicado', 'Origen 2', 'Destino 2')"
    )
    con.execute(
        """INSERT INTO solicitudes_reserva
           (id, viaje_id, pasajero_id, estado, actualizado)
           VALUES ('r3', 'v2', 'pasajero-3', 'aceptada', NULL)"""
    )
    con.execute(
        """INSERT INTO solicitudes_asientos_activos
           (viaje_id, solicitud_id, asiento_id)
           VALUES ('v2', 'r3', 'seat-3')"""
    )
    con.execute(
        """INSERT INTO solicitudes_identidades_activas
           (solicitud_id, identidad_hash)
           VALUES ('r3', 'k1:identidad-de-otro-viaje')"""
    )
    monkeypatch.setattr(casos_uso, "registrar_actividad", lambda *args, **kwargs: None)
    monkeypatch.setattr(casos_uso, "notificar", lambda *args, **kwargs: None)
    monkeypatch.setattr(casos_uso, "_cancelar_paquetes", lambda *args, **kwargs: None)

    casos_uso._guardar_cancelacion(
        con,
        {"id": "v1", "origen": "Bell Ville", "destino": "Villa María"},
        "conductor-1",
        "cancelado",
        "2026-11-23T12:00:00+00:00",
    )

    assert con.execute(
        "SELECT COUNT(*) FROM solicitudes_reserva WHERE estado IN ('pendiente', 'aceptada')"
    ).fetchone()[0] == 0
    assert con.execute(
        "SELECT COUNT(*) FROM solicitudes_asientos_activos WHERE viaje_id = 'v1'"
    ).fetchone()[0] == 0
    assert con.execute(
        "SELECT COUNT(*) FROM solicitudes_identidades_activas WHERE solicitud_id IN (SELECT id FROM solicitudes_reserva WHERE viaje_id = 'v1')"
    ).fetchone()[0] == 0
    assert con.execute(
        "SELECT solicitud_id FROM solicitudes_identidades_activas"
    ).fetchall()[0]["solicitud_id"] == "r3"
    assert con.execute(
        "SELECT asiento_id FROM solicitudes_asientos_activos WHERE viaje_id = 'v2'"
    ).fetchall()[0]["asiento_id"] == "seat-3"
    con.close()


def test_notificacion_de_paquete_cancelado_distingue_sena_pagada(monkeypatch) -> None:
    from modulos.viajes.casos_uso import estado_viaje as casos_uso

    notificaciones = []
    monkeypatch.setattr(
        casos_uso,
        "notificar",
        lambda con, usuario, tipo, titulo, mensaje, entidad, entidad_id, **kwargs:
            notificaciones.append((usuario, tipo, titulo, mensaje, entidad, entidad_id)),
    )

    casos_uso._notificar_paquete_cancelado(
        None,
        {"id": "paquete-pagado", "usuario_id": "pasajero-1", "estado_pago_sena": "pagada"},
        "v1",
    )
    casos_uso._notificar_paquete_cancelado(
        None,
        {"id": "paquete-pendiente", "usuario_id": "pasajero-2", "estado_pago_sena": "pendiente"},
        "v1",
    )

    assert "se conserva registrada para conciliación" in notificaciones[0][3]
    assert "gestionar el reintegro" in notificaciones[0][3]
    assert "No realices el pago de la seña" in notificaciones[1][3]
    assert [notificacion[0] for notificacion in notificaciones] == ["pasajero-1", "pasajero-2"]


def test_router_conserva_paths_metodos_y_nombres_de_operacion() -> None:
    router = crear_router(lambda: {"google_id": "conductor-1"})
    contratos = {
        (ruta.path, metodo, ruta.name)
        for ruta in router.routes
        for metodo in getattr(ruta, "methods", set())
    }
    assert ("/viajes/{viaje_id}/finalizar", "POST", "finalizar_viaje") in contratos
    assert ("/viajes/{viaje_id}/cancelar", "POST", "cancelar_viaje") in contratos



def test_fachada_historica_reexporta_persistencia_de_estado_viaje() -> None:
    assert compatibilidad_repositorio.actualizar_estado is repositorio.actualizar_estado
    assert compatibilidad_repositorio.cancelar_reservas_activas is repositorio.cancelar_reservas_activas
    assert compatibilidad_repositorio.cancelar_paquetes_pendientes is repositorio.cancelar_paquetes_pendientes
    from modulos.viajes.persistencia import solicitudes as persistencia_solicitudes
    assert compatibilidad_solicitudes.limpiar_identidades_activas_viaje is persistencia_solicitudes.limpiar_identidades_activas_viaje

def test_finalizacion_cierra_solicitudes_pendientes_y_libera_reservas_temporales(monkeypatch) -> None:
    from modulos.viajes.casos_uso import estado_viaje as casos_uso

    con = _conexion()
    actividades = []
    notificaciones = []
    monkeypatch.setattr(
        casos_uso, "registrar_actividad",
        lambda _con, usuario, tipo, titulo, detalle, referencia:
            actividades.append((usuario, tipo, titulo, detalle, referencia)),
    )
    monkeypatch.setattr(
        casos_uso, "notificar",
        lambda _con, usuario, tipo, titulo, detalle, entidad, entidad_id:
            notificaciones.append((usuario, tipo, titulo, detalle, entidad, entidad_id)),
    )
    viaje = {
        "id": "v1", "conductor_id": "conductor-1",
        "origen": "Bell Ville", "destino": "Villa María",
    }

    casos_uso._guardar_finalizacion(
        con, viaje, "finalizado", "2026-11-23T12:00:00+00:00",
    )

    estados = {
        fila["id"]: fila["estado"]
        for fila in con.execute(
            "SELECT id, estado FROM solicitudes_reserva WHERE viaje_id = 'v1'"
        ).fetchall()
    }
    assert estados == {"r1": "aceptada", "r2": "cancelada"}
    # La asignación histórica del asiento aceptado se conserva, pero el pasajero
    # ya no debe quedar bloqueado para solapamientos después del cierre del viaje.
    assert [
        tuple(fila) for fila in con.execute(
            "SELECT solicitud_id, asiento_id FROM solicitudes_asientos_activos ORDER BY solicitud_id"
        ).fetchall()
    ] == [("r1", "seat-1")]
    assert con.execute(
        "SELECT COUNT(*) FROM solicitudes_identidades_activas WHERE solicitud_id IN (SELECT id FROM solicitudes_reserva WHERE viaje_id = 'v1')"
    ).fetchone()[0] == 0
    assert ("conductor-1", "Finalizaste un viaje") in [
        (item[0], item[2]) for item in actividades
    ]
    assert ("pasajero-1", "Tu viaje fue finalizado") in [
        (item[0], item[2]) for item in actividades
    ]
    assert ("pasajero-2", "Tu solicitud se cerró") in [
        (item[0], item[2]) for item in actividades
    ]
    assert any(
        n[0] == "pasajero-1" and n[1] == "viaje_finalizado"
        for n in notificaciones
    )
    assert any(
        n[0] == "pasajero-2" and n[1] == "reserva_cancelada"
        and "ya fue finalizado" in n[3]
        for n in notificaciones
    )
    assert con.execute(
        "SELECT estado FROM viajes WHERE id = 'v1'"
    ).fetchone()[0] == "finalizado"
    con.close()


def test_finalizacion_repetida_repara_solicitudes_heredadas_y_cierra_sesiones(monkeypatch) -> None:
    from modulos.viajes.casos_uso import estado_viaje as casos_uso

    con = _conexion()
    con.execute("UPDATE viajes SET estado = 'finalizado' WHERE id = 'v1'")
    cierres = []
    monkeypatch.setattr(casos_uso, "bloquear_recurso", lambda *args: None)
    monkeypatch.setattr(casos_uso, "registrar_actividad", lambda *args, **kwargs: None)
    monkeypatch.setattr(casos_uso, "notificar", lambda *args, **kwargs: None)
    gestor = casos_uso.GestorFinalizacionViaje(
        abrir_conexion=lambda: nullcontext(con),
        autorizar_rol=lambda *_args: None,
        cerrar_sesiones=lambda viaje_id: cierres.append(viaje_id),
    )

    resultado = gestor.ejecutar("v1", {"google_id": "conductor-1"})

    assert resultado == {"ok": True, "estado": "finalizado"}
    assert con.execute(
        "SELECT estado FROM solicitudes_reserva WHERE id = 'r2'"
    ).fetchone()[0] == "cancelada"
    assert con.execute(
        "SELECT COUNT(*) FROM solicitudes_asientos_activos WHERE solicitud_id = 'r2'"
    ).fetchone()[0] == 0
    assert con.execute(
        "SELECT COUNT(*) FROM solicitudes_identidades_activas WHERE solicitud_id IN (SELECT id FROM solicitudes_reserva WHERE viaje_id = 'v1')"
    ).fetchone()[0] == 0
    assert con.execute(
        "SELECT estado FROM solicitudes_reserva WHERE id = 'r1'"
    ).fetchone()[0] == "aceptada"
    assert cierres == ["v1"]
    con.close()


def test_cancelacion_repetida_es_idempotente_y_repara_indices_residuales(monkeypatch) -> None:
    from modulos.viajes.casos_uso import estado_viaje as casos_uso

    con = _conexion()
    con.execute("UPDATE viajes SET estado = 'cancelado' WHERE id = 'v1'")
    cierres = []
    monkeypatch.setattr(casos_uso, "bloquear_recurso", lambda *args: None)
    gestor = casos_uso.GestorCancelacionViaje(
        abrir_conexion=lambda: nullcontext(con),
        autorizar_rol=lambda *_args: None,
        cerrar_sesiones=lambda viaje_id: cierres.append(viaje_id),
    )

    resultado = gestor.ejecutar("v1", {"google_id": "conductor-1"})

    assert resultado == {"ok": True, "estado": "cancelado"}
    assert cierres == ["v1"]
    assert con.execute(
        "SELECT COUNT(*) FROM solicitudes_reserva WHERE estado IN ('pendiente', 'aceptada')"
    ).fetchone()[0] == 0
    assert con.execute(
        "SELECT COUNT(*) FROM solicitudes_asientos_activos WHERE viaje_id = 'v1'"
    ).fetchone()[0] == 0
    assert con.execute(
        "SELECT COUNT(*) FROM solicitudes_identidades_activas"
    ).fetchone()[0] == 0

    # Una repetición adicional mantiene el resultado y no genera residuos.
    assert gestor.ejecutar("v1", {"google_id": "conductor-1"}) == resultado
    assert cierres == ["v1", "v1"]
    assert con.execute(
        "SELECT COUNT(*) FROM solicitudes_identidades_activas"
    ).fetchone()[0] == 0
    con.close()



def test_cancelacion_de_viaje_con_pasajero_aceptado_es_rechazada(monkeypatch) -> None:
    from modulos.viajes.casos_uso import estado_viaje as casos_uso
    from modulos.viajes.casos_uso.estado_viaje import ErrorEstadoViaje

    con = _conexion()
    cierres = []
    monkeypatch.setattr(casos_uso, "bloquear_recurso", lambda *args: None)
    gestor = casos_uso.GestorCancelacionViaje(
        abrir_conexion=lambda: nullcontext(con),
        autorizar_rol=lambda *_args: None,
        cerrar_sesiones=lambda viaje_id: cierres.append(viaje_id),
    )

    with pytest.raises(ErrorEstadoViaje) as error:
        gestor.ejecutar("v1", {"google_id": "conductor-1"})

    assert error.value.codigo == 409
    assert "pasajeros confirmados" in error.value.mensaje
    assert con.execute("SELECT estado FROM viajes WHERE id = 'v1'").fetchone()[0] == "publicado"
    assert con.execute("SELECT estado FROM solicitudes_reserva WHERE id = 'r1'").fetchone()[0] == "aceptada"
    assert cierres == []
    con.close()


def test_cancelacion_de_viaje_sin_pasajeros_aceptados_sigue_permitida(monkeypatch) -> None:
    from modulos.viajes.casos_uso import estado_viaje as casos_uso

    con = _conexion()
    con.execute("UPDATE solicitudes_reserva SET estado = 'cancelada' WHERE id = 'r1'")
    cierres = []
    monkeypatch.setattr(casos_uso, "bloquear_recurso", lambda *args: None)
    monkeypatch.setattr(casos_uso, "registrar_actividad", lambda *args, **kwargs: None)
    monkeypatch.setattr(casos_uso, "notificar", lambda *args, **kwargs: None)
    monkeypatch.setattr(casos_uso, "_cancelar_paquetes", lambda *args, **kwargs: None)
    gestor = casos_uso.GestorCancelacionViaje(
        abrir_conexion=lambda: nullcontext(con),
        autorizar_rol=lambda *_args: None,
        cerrar_sesiones=lambda viaje_id: cierres.append(viaje_id),
    )

    resultado = gestor.ejecutar("v1", {"google_id": "conductor-1"})

    assert resultado == {"ok": True, "estado": "cancelado"}
    assert con.execute("SELECT estado FROM viajes WHERE id = 'v1'").fetchone()[0] == "cancelado"
    assert cierres == ["v1"]
    con.close()

def test_finalizacion_de_viaje_publicado_persiste_la_transicion_y_cierra_recursos(monkeypatch) -> None:
    from contextlib import nullcontext

    from modulos.viajes.casos_uso import estado_viaje as casos_uso

    con = _conexion()
    actividades = []
    notificaciones = []
    cierres = []
    instante = "2026-12-05T18:00:00+00:00"
    monkeypatch.setattr(casos_uso, "bloquear_recurso", lambda *args: None)
    monkeypatch.setattr(casos_uso, "ahora_iso", lambda: instante)
    monkeypatch.setattr(
        casos_uso,
        "registrar_actividad",
        lambda _con, usuario, tipo, titulo, detalle, referencia:
            actividades.append((usuario, tipo, titulo, detalle, referencia)),
    )
    monkeypatch.setattr(
        casos_uso,
        "notificar",
        lambda _con, usuario, tipo, titulo, detalle, entidad, entidad_id:
            notificaciones.append((usuario, tipo, titulo, detalle, entidad, entidad_id)),
    )
    gestor = casos_uso.GestorFinalizacionViaje(
        abrir_conexion=lambda: nullcontext(con),
        autorizar_rol=lambda *_args: None,
        cerrar_sesiones=lambda viaje_id: cierres.append(viaje_id),
    )

    resultado = gestor.ejecutar("v1", {"google_id": "conductor-1"})

    assert resultado == {"ok": True, "estado": "finalizado", "finalizado": instante}
    assert con.execute(
        "SELECT estado FROM viajes WHERE id = 'v1'"
    ).fetchone()[0] == "finalizado"
    assert con.execute(
        "SELECT finalizado FROM seguimiento_viajes WHERE viaje_id = 'v1'"
    ).fetchone()[0] == instante
    assert con.execute(
        "SELECT estado FROM solicitudes_reserva WHERE id = 'r1'"
    ).fetchone()[0] == "aceptada"
    assert con.execute(
        "SELECT estado FROM solicitudes_reserva WHERE id = 'r2'"
    ).fetchone()[0] == "cancelada"
    assert con.execute(
        "SELECT COUNT(*) FROM solicitudes_asientos_activos WHERE solicitud_id = 'r2'"
    ).fetchone()[0] == 0
    assert cierres == ["v1"]
    assert ("conductor-1", "viaje_finalizado", "Finalizaste un viaje") in [
        (actividad[0], actividad[1], actividad[2]) for actividad in actividades
    ]
    assert any(
        notificacion[0] == "pasajero-1" and notificacion[1] == "viaje_finalizado"
        for notificacion in notificaciones
    )
    con.close()

