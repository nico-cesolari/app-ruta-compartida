# Archivo: backend/tests/test_mochileros_visitas.py
"""Pruebas del flujo de permanencia y acreditación de destinos."""
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
import sqlite3
from modulos.mochileros.catalogo import DESTINOS
from modulos.social.casos_uso.perfiles_publicos import _datos_mochilero

import pytest

from modulos.mochileros.casos_uso.gestor import ErrorMochileros, GestorMochileros
from modulos.mochileros.persistencia.esquema import crear_tablas_mochileros


class RelojControlado:
    def __init__(self):
        self.instante = datetime(2026, 1, 1, 12, 0, tzinfo=timezone.utc)

    def ahora(self):
        return self.instante

    def avanzar(self, segundos: int):
        self.instante += timedelta(seconds=segundos)


@pytest.fixture

def entorno():
    conexion = sqlite3.connect(":memory:")
    conexion.row_factory = sqlite3.Row
    conexion.execute("CREATE TABLE usuarios (google_id TEXT PRIMARY KEY)")
    conexion.execute("INSERT INTO usuarios (google_id) VALUES ('usuario-1')")
    crear_tablas_mochileros(conexion)
    conexion.commit()

    @contextmanager
    def abrir_conexion():
        try:
            yield conexion
            conexion.commit()
        except Exception:
            conexion.rollback()
            raise

    reloj = RelojControlado()
    gestor = GestorMochileros(
        abrir_conexion=abrir_conexion,
        reloj=reloj.ahora,
        bloquear=lambda _con, _clave: None,
    )
    usuario = {"google_id": "usuario-1"}
    ubicacion = {
        "latitud": -31.4167,
        "longitud": -64.1833,
        "precision_m": 8,
    }
    yield gestor, reloj, usuario, ubicacion
    conexion.close()


def _conexion_publica_mochileros():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute("CREATE TABLE usuarios (google_id TEXT PRIMARY KEY)")
    con.executemany("INSERT INTO usuarios (google_id) VALUES (?)", [("usuario-a",), ("usuario-b",)])
    crear_tablas_mochileros(con)
    con.execute(
        """CREATE TABLE amistades (
            id TEXT PRIMARY KEY, usuario_1_id TEXT NOT NULL, usuario_2_id TEXT NOT NULL,
            solicitante_id TEXT NOT NULL, estado TEXT NOT NULL, creado TEXT NOT NULL
        )"""
    )
    return con


def _guardar_perfil_publico(con, visibilidad="amigos", activo=1, mostrar_insignia=1, mostrar_destinos=0):
    con.execute(
        """INSERT INTO mochileros_perfiles
           (usuario_id, estilo, descripcion, visibilidad, actualizado,
            activo, mostrar_insignia, mostrar_destinos_visitados)
           VALUES ('usuario-b', 'equilibrado', '', ?, '2026-01-01T00:00:00+00:00', ?, ?, ?)""",
        (visibilidad, activo, mostrar_insignia, mostrar_destinos),
    )


def test_migracion_agrega_preferencias_desactivadas_a_perfiles_anteriores():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute("CREATE TABLE usuarios (google_id TEXT PRIMARY KEY)")
    con.execute("INSERT INTO usuarios (google_id) VALUES ('usuario-a')")
    con.execute(
        """CREATE TABLE mochileros_perfiles (
            usuario_id TEXT PRIMARY KEY REFERENCES usuarios(google_id),
            estilo TEXT NOT NULL DEFAULT 'equilibrado', descripcion TEXT NOT NULL DEFAULT '',
            visibilidad TEXT NOT NULL DEFAULT 'amigos', actualizado TEXT NOT NULL
        )"""
    )
    con.execute(
        "INSERT INTO mochileros_perfiles (usuario_id, actualizado) VALUES ('usuario-a', '2026-01-01')"
    )
    crear_tablas_mochileros(con)
    crear_tablas_mochileros(con)
    perfil = con.execute("SELECT activo, mostrar_insignia, mostrar_destinos_visitados FROM mochileros_perfiles").fetchone()
    assert tuple(perfil) == (0, 0, 0)
    con.close()


def test_perfil_mochilero_privado_no_se_publica_a_otra_persona():
    con = _conexion_publica_mochileros()
    _guardar_perfil_publico(con, visibilidad="privado")
    assert _datos_mochilero(con, "usuario-a", "usuario-b") is None
    propio = _datos_mochilero(con, "usuario-b", "usuario-b")
    assert propio is not None and propio["insignia_visible"] is True
    con.close()


def test_perfil_mochilero_amigos_y_destinos_visitados_respetan_preferencias():
    con = _conexion_publica_mochileros()
    _guardar_perfil_publico(con, visibilidad="amigos", mostrar_destinos=1)
    assert _datos_mochilero(con, "usuario-a", "usuario-b") is None
    con.execute(
        """INSERT INTO amistades
           (id, usuario_1_id, usuario_2_id, solicitante_id, estado, creado)
           VALUES ('amistad-1', 'usuario-a', 'usuario-b', 'usuario-a', 'aceptada', '2026-01-01')"""
    )
    destino_id = str(DESTINOS[0]["id"])
    con.execute(
        """INSERT INTO mochileros_destinos_visitados
           (usuario_id, destino_id, confirmado_en, precision_maxima_m)
           VALUES ('usuario-b', ?, '2026-01-02T00:00:00+00:00', 8)""",
        (destino_id,),
    )
    publicado = _datos_mochilero(con, "usuario-a", "usuario-b")
    assert publicado is not None
    assert publicado["insignia_visible"] is True
    assert [destino["id"] for destino in publicado["destinos_visitados"]] == [destino_id]
    con.close()


def test_preferencias_mochilero_se_guardan_y_se_devuelven_en_estado(entorno):
    gestor, _reloj, usuario, _ubicacion = entorno
    gestor.actualizar_perfil({
        "estilo": "aventura",
        "descripcion": "Viajar liviano",
        "visibilidad": "publico",
        "activo": True,
        "mostrar_insignia": True,
        "mostrar_destinos_visitados": True,
    }, usuario)

    perfil = gestor.obtener_estado(usuario)["perfil"]
    assert perfil["activo"] is True
    assert perfil["mostrar_insignia"] is True
    assert perfil["mostrar_destinos_visitados"] is True


def test_actualizacion_de_cliente_anterior_no_resetea_preferencias_nuevas(entorno):
    gestor, _reloj, usuario, _ubicacion = entorno
    gestor.actualizar_perfil({
        "activo": True,
        "mostrar_insignia": True,
        "mostrar_destinos_visitados": True,
    }, usuario)
    gestor.actualizar_perfil({
        "estilo": "tranquilo",
        "descripcion": "",
        "visibilidad": "amigos",
    }, usuario)

    perfil = gestor.obtener_estado(usuario)["perfil"]
    assert perfil["activo"] is True
    assert perfil["mostrar_insignia"] is True
    assert perfil["mostrar_destinos_visitados"] is True


def test_acredita_destino_despues_de_cinco_minutos_con_pulsos_activos(entorno):
    gestor, reloj, usuario, ubicacion = entorno
    inicio = gestor.iniciar_visita("cordoba_capital", ubicacion, usuario)
    assert inicio["estado"] == "en_progreso"

    respuesta = None
    for _ in range(10):
        reloj.avanzar(30)
        respuesta = gestor.registrar_pulso("cordoba_capital", ubicacion, usuario)

    assert respuesta is not None
    assert respuesta["estado"] == "visitado"
    estado = gestor.obtener_estado(usuario)
    assert estado["destinos_visitados"] == 1
    assert next(d for d in estado["destinos"] if d["id"] == "cordoba_capital")["visitado"] is True


def test_no_acredita_con_precision_mayor_a_veinte_metros(entorno):
    gestor, _reloj, usuario, ubicacion = entorno
    ubicacion_imprecisa = {**ubicacion, "precision_m": 21}

    with pytest.raises(ErrorMochileros) as error:
        gestor.iniciar_visita("cordoba_capital", ubicacion_imprecisa, usuario)

    assert error.value.codigo == "precision_insuficiente"


def test_interrupcion_de_pulsos_expira_sesion(entorno):
    gestor, reloj, usuario, ubicacion = entorno
    gestor.iniciar_visita("cordoba_capital", ubicacion, usuario)
    reloj.avanzar(60)

    with pytest.raises(ErrorMochileros) as error:
        gestor.registrar_pulso("cordoba_capital", ubicacion, usuario)

    assert error.value.codigo == "seguimiento_interrumpido"
    assert gestor.obtener_estado(usuario)["destinos_visitados"] == 0
