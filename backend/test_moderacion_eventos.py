# Archivo: backend/test_moderacion_eventos.py
"""Regresiones del flujo de moderación y las imágenes externas de eventos."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from modulos.viajes.casos_uso.eventos import ErrorEvento, GestorEventos
from modulos.soporte.casos_uso.catalogos_panel import GestorCatalogosPanel


def _conexion():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE eventos (
            id TEXT PRIMARY KEY, creador_id TEXT NOT NULL, nombre TEXT NOT NULL,
            ubicacion TEXT NOT NULL, fecha_inicio TEXT, descripcion TEXT,
            imagen_url TEXT, icono TEXT, creado TEXT NOT NULL,
            es_demo INTEGER NOT NULL DEFAULT 0,
            estado_moderacion TEXT NOT NULL DEFAULT 'aprobado',
            moderado_por TEXT, moderado_en TEXT
        );
        """
    )
    con.execute(
        "CREATE TABLE usuarios (google_id TEXT, nombre TEXT, email TEXT, email_hash TEXT)"
    )
    return con


def _abrir(con):
    @contextmanager
    def abrir():
        yield con
    return abrir


def _body(imagen_url="https://cdn.ruta.example/festival.webp"):
    return SimpleNamespace(
        nombre="Festival de prueba",
        ubicacion="Leones, Córdoba",
        fecha_inicio="2027-02-10",
        descripcion="Evento de prueba",
        imagen_url=imagen_url,
        icono="music",
    )


def test_evento_nuevo_espera_aprobacion_y_registra_moderador(monkeypatch):
    monkeypatch.setenv("EVENT_IMAGE_ALLOWED_HOSTS", "cdn.ruta.example")
    con = _conexion()
    gestor = GestorEventos(
        abrir_conexion=_abrir(con),
        reloj=lambda: "2026-11-27T20:00:00+00:00",
        generar_id=lambda: "evento-nuevo",
    )

    evento = gestor.crear(_body(), {"google_id": "creador-1"}, "2027-02-10")

    assert "estado_moderacion" not in evento
    pendiente = con.execute(
        "SELECT estado_moderacion FROM eventos WHERE id = 'evento-nuevo'"
    ).fetchone()
    assert pendiente["estado_moderacion"] == "pendiente"
    assert gestor.listar(None, None, None)["eventos"] == []
    propios_pendientes = gestor.listar(
        None, None, None, usuario_id="creador-1",
    )["eventos"]
    assert [fila["id"] for fila in propios_pendientes] == ["evento-nuevo"]
    assert gestor.listar(
        None, None, None, usuario_id="otro-usuario",
    )["eventos"] == []
    detalle_propio_pendiente = gestor.viajes_asociados(
        "evento-nuevo", usuario_id="creador-1",
    )
    assert detalle_propio_pendiente["evento"]["id"] == "evento-nuevo"
    assert detalle_propio_pendiente["viajes"] == []
    with pytest.raises(ErrorEvento) as error:
        gestor.viajes_asociados("evento-nuevo")
    assert error.value.codigo == "no_encontrado"

    aprobado = gestor.moderar("evento-nuevo", "aprobado", "admin-finanzas")

    assert aprobado["estado_moderacion"] == "aprobado"
    assert aprobado["moderado_por"] == "admin-finanzas"
    assert aprobado["moderado_en"] == "2026-11-27T20:00:00+00:00"
    registro_admin = con.execute(
        "SELECT moderado_por, moderado_en FROM eventos WHERE id = 'evento-nuevo'"
    ).fetchone()
    assert tuple(registro_admin) == (
        "admin-finanzas", "2026-11-27T20:00:00+00:00",
    )
    eventos_publicos = gestor.listar(None, None, None)["eventos"]
    assert [fila["id"] for fila in eventos_publicos] == ["evento-nuevo"]
    assert "estado_moderacion" not in eventos_publicos[0]
    con.close()


def test_evento_rechazado_no_aparece_en_catalogo_publico(monkeypatch):
    monkeypatch.setenv("EVENT_IMAGE_ALLOWED_HOSTS", "cdn.ruta.example")
    con = _conexion()
    gestor = GestorEventos(
        abrir_conexion=_abrir(con),
        reloj=lambda: "2026-11-27T20:00:00+00:00",
        generar_id=lambda: "evento-rechazado",
    )
    gestor.crear(_body(), {"google_id": "creador-1"}, "2027-02-10")

    rechazado = gestor.moderar(
        "evento-rechazado", "rechazado", "admin-operador",
    )

    assert rechazado["estado_moderacion"] == "rechazado"
    assert gestor.listar(None, None, None)["eventos"] == []
    con.close()


@pytest.mark.parametrize(
    "url",
    [
        "http://cdn.ruta.example/imagen.webp",
        "https://evil.example/imagen.webp",
        "https://cdn.ruta.example.evil.example/imagen.webp",
        "https://usuario:clave@cdn.ruta.example/imagen.webp",
        "https://127.0.0.1/imagen.webp",
        "https://cdn.ruta.example:8443/imagen.webp",
        "https://cdn.ruta.example:99999/imagen.webp",
    ],
)
def test_evento_rechaza_imagen_fuera_del_allowlist(monkeypatch, url):
    monkeypatch.setenv("EVENT_IMAGE_ALLOWED_HOSTS", "cdn.ruta.example")

    with pytest.raises(ErrorEvento) as error:
        GestorEventos().crear(_body(url), {"google_id": "creador-1"}, None)

    assert error.value.codigo == "dato_invalido"



def test_allowlist_no_habilita_ips_aunque_se_declaren(monkeypatch):
    monkeypatch.setenv("EVENT_IMAGE_ALLOWED_HOSTS", "127.0.0.1")

    with pytest.raises(ErrorEvento) as error:
        GestorEventos().crear(
            _body("https://127.0.0.1/evento.webp"),
            {"google_id": "creador-1"},
            None,
        )

    assert error.value.codigo == "dato_invalido"



def test_admin_operador_puede_moderar_y_persiste_su_identidad(monkeypatch):
    from modulos.viajes import api as viajes_api

    llamadas = []
    monkeypatch.setattr(
        viajes_api,
        "moderar_evento",
        lambda evento_id, estado, actor_id: llamadas.append(
            (evento_id, estado, actor_id)
        ) or {"id": evento_id, "estado_moderacion": estado},
    )
    gestor = GestorCatalogosPanel(
        autorizar_admin=lambda _token: {
            "sub": "admin-operador", "support_role": "operador",
        },
    )

    resultado = gestor.moderar_evento("evento-1", "aprobado", "token")

    assert resultado["estado_moderacion"] == "aprobado"
    assert llamadas == [("evento-1", "aprobado", "admin-operador")]


def test_admin_lector_no_puede_moderar_eventos():
    gestor = GestorCatalogosPanel(
        autorizar_admin=lambda _token: {
            "sub": "admin-lector", "support_role": "lector",
        },
    )

    with pytest.raises(HTTPException) as error:
        gestor.moderar_evento("evento-1", "aprobado", "token")

    assert error.value.status_code == 403


def test_moderacion_repetida_devuelve_conflicto_409(monkeypatch):
    monkeypatch.setenv("EVENT_IMAGE_ALLOWED_HOSTS", "cdn.ruta.example")
    con = _conexion()
    gestor = GestorEventos(
        abrir_conexion=_abrir(con),
        reloj=lambda: "2026-11-27T20:00:00+00:00",
        generar_id=lambda: "evento-unico",
    )
    gestor.crear(_body(), {"google_id": "creador-1"}, "2027-02-10")
    gestor.moderar("evento-unico", "aprobado", "admin-1")

    with pytest.raises(ErrorEvento) as error:
        gestor.moderar("evento-unico", "rechazado", "admin-2")

    assert error.value.codigo == "conflicto"
    con.close()


def test_endpoint_administrativo_publica_ruta_patch_de_moderacion():
    from modulos.soporte.rutas.eventos import router

    rutas = {
        (ruta.path, metodo)
        for ruta in router.routes
        for metodo in getattr(ruta, "methods", set())
    }

    assert (
        "/mobile/soporte/admin/eventos/{evento_id}/moderacion",
        "PATCH",
    ) in rutas


def test_catalogo_administrativo_expone_estado_y_actor_de_moderacion(monkeypatch):
    from modulos.soporte.persistencia import catalogos_panel as repositorio

    monkeypatch.setenv("EVENT_IMAGE_ALLOWED_HOSTS", "cdn.ruta.example")
    con = _conexion()
    gestor_eventos = GestorEventos(
        abrir_conexion=_abrir(con),
        reloj=lambda: "2026-11-27T20:00:00+00:00",
        generar_id=lambda: "evento-admin",
    )
    gestor_eventos.crear(_body(), {"google_id": "creador-1"}, "2027-02-10")
    gestor_eventos.moderar("evento-admin", "rechazado", "admin-operador")

    con.execute(
        "INSERT INTO usuarios (google_id, nombre, email, email_hash) VALUES (?, ?, ?, ?)",
        ("creador-1", "Creador", "creador@example.com", "hash-email"),
    )
    filas, total = repositorio.listar_eventos(con, "", 20, 0)
    assert total == 1
    assert filas[0]["estado_moderacion"] == "rechazado"
    assert filas[0]["moderado_por"] == "admin-operador"
    con.close()
