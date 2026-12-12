# Archivo: backend/test_moderacion_soporte_modular.py
"""Pruebas del servicio, repositorio y contrato HTTP de moderación."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager

from modulos.soporte import router_moderacion, servicio_moderacion as servicio
from modulos.soporte.modelos import ReporteActualizacion
from modulos.soporte.persistencia.actividad import insertar_actividad


ESQUEMA_MODERACION = """
CREATE TABLE usuarios (google_id TEXT, nombre TEXT, email TEXT);
CREATE TABLE reportes_mensajes (
    id TEXT, reportador_id TEXT, chat_tipo TEXT, conversacion_id TEXT,
    mensaje_id TEXT, motivo TEXT, creado TEXT
);
CREATE TABLE mensajes (id TEXT, autor_id TEXT, contenido TEXT);
CREATE TABLE mensajes_amigos (id TEXT, autor_id TEXT, contenido TEXT);
CREATE TABLE roles_usuario (usuario_id TEXT, rol TEXT);
CREATE TABLE revisiones_reportes (
    reporte_id TEXT PRIMARY KEY, estado TEXT, nota_interna TEXT,
    revisado_por TEXT, actualizado TEXT
);
CREATE TABLE actividad_sistema (
    id TEXT PRIMARY KEY, usuario_id TEXT, metodo TEXT, ruta TEXT,
    accion TEXT, estado_http INTEGER, creado TEXT
);
INSERT INTO usuarios VALUES ('u1', 'Ana', 'ana@example.com');
INSERT INTO usuarios VALUES ('u2', 'Conductor', 'conductor@example.com');
INSERT INTO roles_usuario VALUES ('u2', 'conductor');
INSERT INTO reportes_mensajes VALUES (
    'r1', 'u1', 'viaje', 'chat-1', 'm1', 'mensaje ofensivo', '2026-11-01'
);
INSERT INTO mensajes VALUES (
    'm1', 'u2', '__RUTA_CHAT_LIVE_V1__:{"id":"sesion-1","lastLat":-32.4,"lastLng":-62.1}'
);
INSERT INTO reportes_mensajes VALUES (
    'r2', 'u1', 'amigo', 'chat-2', 'm2', 'spam', '2026-11-02'
);
INSERT INTO mensajes_amigos VALUES ('m2', 'u2', 'Texto de prueba');
"""


def _conexion(monkeypatch):
    con = sqlite3.connect(":memory:")
    _crear_esquema(con)
    _inyectar_servicio(monkeypatch, con)
    return con


def _crear_esquema(con: sqlite3.Connection) -> None:
    con.row_factory = sqlite3.Row
    con.executescript(ESQUEMA_MODERACION)


def _inyectar_servicio(monkeypatch, con: sqlite3.Connection) -> None:
    @contextmanager
    def abrir():
        try:
            yield con
            con.commit()
        except Exception:
            con.rollback()
            raise
    monkeypatch.setattr(servicio, "conexion", abrir)
    monkeypatch.setattr(servicio, "_autorizar_admin", lambda token: {"sub": "moderador"})


def test_listar_reportes_filtra_y_oculta_payloads_de_ubicacion(monkeypatch) -> None:
    con = _conexion(monkeypatch)

    resultado = servicio.listar_reportes("ofensivo", 50, 0, "token-admin")

    assert resultado["total"] == 1
    assert resultado["items"][0]["id"] == "r1"
    assert resultado["items"][0]["contenido_reportado"] == "[Contenido de ubicación oculto]"
    assert resultado["items"][0]["estado_revision"] == "pendiente"
    assert resultado["items"][0]["reportado_id"] == "u2"
    assert resultado["items"][0]["reportado"] == "Conductor"
    assert resultado["items"][0]["reportado_es_conductor"] == 1
    con.close()


def test_listar_reportes_presenta_texto_normal_con_limite_de_longitud(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    con.execute("UPDATE mensajes_amigos SET contenido = ? WHERE id = 'm2'", ("x" * 700,))

    resultado = servicio.listar_reportes("", 50, 0, "token-admin")

    item = next(fila for fila in resultado["items"] if fila["id"] == "r2")
    assert len(item["contenido_reportado"]) == 500
    assert item["contenido_reportado"] == "x" * 500
    con.close()


def test_historial_admin_incluye_mensajes_ocultos_y_redacta_coordenadas(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    con.execute("ALTER TABLE mensajes ADD COLUMN conversacion_id TEXT")
    con.execute("ALTER TABLE mensajes ADD COLUMN creado TEXT")
    con.execute("ALTER TABLE mensajes_amigos ADD COLUMN conversacion_id TEXT")
    con.execute("ALTER TABLE mensajes_amigos ADD COLUMN creado TEXT")
    con.executescript(
        """
        CREATE TABLE viajes (id TEXT PRIMARY KEY, origen TEXT, destino TEXT);
        CREATE TABLE conversaciones (
            id TEXT PRIMARY KEY, viaje_id TEXT, pasajero_id TEXT, conductor_id TEXT
        );
        CREATE TABLE conversaciones_amigos (
            id TEXT PRIMARY KEY, usuario_1_id TEXT, usuario_2_id TEXT
        );
        CREATE TABLE mensajes_ocultos (
            usuario_id TEXT, chat_tipo TEXT, conversacion_id TEXT,
            mensaje_id TEXT, oculto_en TEXT
        );
        INSERT INTO viajes VALUES ('v1', 'Leones', 'Villa María');
        INSERT INTO conversaciones VALUES ('chat-1', 'v1', 'u1', 'u2');
        INSERT INTO conversaciones_amigos VALUES ('chat-2', 'u1', 'u2');
        UPDATE mensajes
           SET conversacion_id = 'chat-1', creado = '2026-11-03T12:00:00+00:00'
         WHERE id = 'm1';
        UPDATE mensajes_amigos
           SET conversacion_id = 'chat-2', creado = '2026-11-04T12:00:00+00:00'
         WHERE id = 'm2';
        INSERT INTO mensajes_ocultos VALUES (
            'u1', 'viaje', 'chat-1', 'm1', '2026-11-03T12:01:00+00:00'
        );
        """
    )

    resultado = servicio.listar_mensajes_admin("", 50, 0, "token-admin")

    assert resultado["total"] == 2
    viaje = next(item for item in resultado["items"] if item["mensaje_id"] == "m1")
    amigo = next(item for item in resultado["items"] if item["mensaje_id"] == "m2")
    assert viaje["contenido"] == "Ubicación en tiempo real (coordenadas protegidas)"
    assert viaje["oculto_para"] == "Oculto para 1 participante"
    assert viaje["contexto"] == "Leones → Villa María"
    assert amigo["contenido"] == "Texto de prueba"
    assert amigo["oculto_para"] == "Visible para participantes"

    filtrado = servicio.listar_mensajes_admin("Texto de prueba", 50, 0, "token-admin")
    assert filtrado["total"] == 1
    assert filtrado["items"][0]["mensaje_id"] == "m2"
    con.close()


def test_actualizar_revision_persiste_y_audita_en_la_misma_conexion(monkeypatch) -> None:
    con = _conexion(monkeypatch)

    resultado = servicio.actualizar_revision(
        "r1",
        ReporteActualizacion(estado="accion_tomada", nota_interna="Mensaje retirado"),
        "token-admin",
    )

    revision = con.execute(
        "SELECT * FROM revisiones_reportes WHERE reporte_id = 'r1'"
    ).fetchone()
    actividad = con.execute(
        "SELECT * FROM actividad_sistema WHERE metodo = 'PATCH'"
    ).fetchone()
    assert resultado["estado_revision"] == "accion_tomada"
    assert revision["revisado_por"] == "moderador"
    assert revision["nota_interna"] == "Mensaje retirado"
    assert actividad["accion"].endswith("marcado como accion_tomada")
    con.close()


def test_actualizar_revision_rechaza_un_reporte_inexistente(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    try:
        servicio.actualizar_revision(
            "no-existe", ReporteActualizacion(estado="revisado"), "token-admin"
        )
        raise AssertionError("Debía rechazar el reporte inexistente.")
    except servicio.ErrorModeracion as error:
        assert error.codigo == 404
    assert con.execute("SELECT COUNT(*) FROM actividad_sistema").fetchone()[0] == 0
    con.close()


def test_router_conserva_paths_y_nombres_de_operacion() -> None:
    rutas = {
        (ruta.path, metodo, ruta.name)
        for ruta in router_moderacion.router.routes
        for metodo in getattr(ruta, "methods", set())
    }
    assert (
        "/mobile/soporte/admin/reportes", "GET", "admin_reportes"
    ) in rutas
    assert (
        "/mobile/soporte/admin/reportes/{reporte_id}",
        "PATCH", "actualizar_revision_reporte",
    ) in rutas
    assert (
        "/mobile/soporte/admin/mensajes", "GET", "admin_mensajes",
    ) in rutas
