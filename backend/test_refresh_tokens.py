# Archivo: backend/test_refresh_tokens.py
"""Pruebas del ciclo de vida de refresh tokens con rotación y revocación."""
from __future__ import annotations

import sqlite3
import time

import pytest
from contextlib import contextmanager

from modulos.identidad import repositorio_sesiones as compatibilidad_sesiones
from modulos.identidad.persistencia import cuentas, sesiones as repositorio_sesiones
from modulos.identidad.errores import ErrorIdentidad


def _base_datos(monkeypatch):
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE usuarios (
            google_id TEXT PRIMARY KEY, email TEXT, nombre TEXT,
            token_version INTEGER NOT NULL DEFAULT 0, eliminada_en TEXT
        );
        CREATE TABLE sesiones_refresh (
            id TEXT PRIMARY KEY, familia_id TEXT NOT NULL,
            usuario_id TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE,
            token_version INTEGER NOT NULL, creado_en INTEGER NOT NULL,
            expira_en INTEGER NOT NULL, revocado_en INTEGER,
            rotacion_en INTEGER, gracia_hasta INTEGER,
            token_reemplazo_hash TEXT
        );
        INSERT INTO usuarios VALUES ('usuario-1', 'ana@example.com', 'Ana', 0, NULL);
        """
    )
    monkeypatch.setattr(repositorio_sesiones, "conexion", lambda: _conexion(con))
    monkeypatch.setattr(repositorio_sesiones, "bloquear_recurso", lambda *_: None)
    monkeypatch.setattr(cuentas, "bloquear_recurso", lambda *_: None)
    monkeypatch.setattr(repositorio_sesiones, "JWT_SECRET", "secreto-de-prueba-suficientemente-largo")
    return con


@contextmanager
def _conexion(con):
    try:
        yield con
        con.commit()
    except Exception:
        con.rollback()
        raise


def test_refresh_token_se_guarda_hasheado_y_solo_se_devuelve_una_vez(monkeypatch):
    con = _base_datos(monkeypatch)
    token = repositorio_sesiones.crear_refresh_token("usuario-1", 0)
    fila = con.execute("SELECT * FROM sesiones_refresh").fetchone()

    assert len(token) >= 60
    assert fila["token_hash"] != token
    assert token not in tuple(fila)
    assert fila["revocado_en"] is None



def test_refresh_no_se_emite_para_una_cuenta_eliminada(monkeypatch):
    con = _base_datos(monkeypatch)
    con.execute(
        "UPDATE usuarios SET eliminada_en = '2026-12-03T00:00:00Z' WHERE google_id = ?",
        ("usuario-1",),
    )

    with pytest.raises(ErrorIdentidad) as error:
        repositorio_sesiones.crear_refresh_token("usuario-1", 0)

    assert error.value.codigo_http == 401
    assert con.execute("SELECT COUNT(*) FROM sesiones_refresh").fetchone()[0] == 0


def test_refresh_no_se_emite_con_token_version_obsoleta(monkeypatch):
    con = _base_datos(monkeypatch)
    con.execute(
        "UPDATE usuarios SET token_version = 1 WHERE google_id = ?",
        ("usuario-1",),
    )

    with pytest.raises(ErrorIdentidad) as error:
        repositorio_sesiones.crear_refresh_token("usuario-1", 0)

    assert error.value.codigo_http == 401
    assert con.execute("SELECT COUNT(*) FROM sesiones_refresh").fetchone()[0] == 0


def test_rotacion_revoca_la_familia_si_la_cuenta_fue_eliminada(monkeypatch):
    con = _base_datos(monkeypatch)
    token = repositorio_sesiones.crear_refresh_token("usuario-1", 0)
    con.execute(
        "UPDATE usuarios SET eliminada_en = '2026-12-03T00:00:00Z' WHERE google_id = ?",
        ("usuario-1",),
    )

    assert repositorio_sesiones.rotar_refresh_token(token) is None
    assert con.execute(
        "SELECT COUNT(*) FROM sesiones_refresh WHERE revocado_en IS NULL"
    ).fetchone()[0] == 0

def test_rotacion_reintenta_el_mismo_sucesor_dentro_de_la_ventana(monkeypatch):
    con = _base_datos(monkeypatch)
    reloj = [1_800_000_000]
    monkeypatch.setattr(repositorio_sesiones.time, "time", lambda: reloj[0])
    token = repositorio_sesiones.crear_refresh_token("usuario-1", 0)

    usuario, nuevo = repositorio_sesiones.rotar_refresh_token(token)
    reloj[0] += 3
    usuario_reintento, sucesor_reintento = repositorio_sesiones.rotar_refresh_token(token)

    assert usuario["google_id"] == "usuario-1"
    assert usuario_reintento["google_id"] == "usuario-1"
    assert nuevo != token
    assert sucesor_reintento == nuevo
    filas = con.execute(
        "SELECT revocado_en FROM sesiones_refresh ORDER BY creado_en, id"
    ).fetchall()
    assert sum(fila["revocado_en"] is not None for fila in filas) == 1
    assert con.execute(
        "SELECT count(*) FROM sesiones_refresh WHERE revocado_en IS NULL"
    ).fetchone()[0] == 1


def test_reutilizacion_fuera_de_gracia_revoca_toda_la_familia(monkeypatch):
    con = _base_datos(monkeypatch)
    reloj = [1_800_000_000]
    monkeypatch.setattr(repositorio_sesiones.time, "time", lambda: reloj[0])
    token = repositorio_sesiones.crear_refresh_token("usuario-1", 0)
    _, nuevo = repositorio_sesiones.rotar_refresh_token(token)
    reloj[0] += repositorio_sesiones.VENTANA_GRACIA_REFRESH_SEGUNDOS + 1

    assert repositorio_sesiones.rotar_refresh_token(token) is None
    assert repositorio_sesiones.rotar_refresh_token(nuevo) is None
    assert con.execute(
        "SELECT count(*) FROM sesiones_refresh WHERE revocado_en IS NULL"
    ).fetchone()[0] == 0


def test_reutilizacion_de_token_anterior_revoca_toda_la_familia(monkeypatch):
    con = _base_datos(monkeypatch)
    token = repositorio_sesiones.crear_refresh_token("usuario-1", 0)
    _, nuevo = repositorio_sesiones.rotar_refresh_token(token)

    assert repositorio_sesiones.revocar_refresh_token(token) is True
    assert repositorio_sesiones.rotar_refresh_token(nuevo) is None
    assert con.execute(
        "SELECT count(*) FROM sesiones_refresh WHERE revocado_en IS NULL"
    ).fetchone()[0] == 0


def test_rotacion_rechaza_tokens_con_version_de_usuario_revocada(monkeypatch):
    con = _base_datos(monkeypatch)
    token = repositorio_sesiones.crear_refresh_token("usuario-1", 0)
    con.execute("UPDATE usuarios SET token_version = 1")

    assert repositorio_sesiones.rotar_refresh_token(token) is None
    assert con.execute(
        "SELECT revocado_en FROM sesiones_refresh"
    ).fetchone()[0] is not None


def test_refresh_expirado_no_se_puede_rotar(monkeypatch):
    con = _base_datos(monkeypatch)
    ahora = [1_800_000_000]
    monkeypatch.setattr(repositorio_sesiones.time, "time", lambda: ahora[0])
    token = repositorio_sesiones.crear_refresh_token("usuario-1", 0)
    ahora[0] += repositorio_sesiones.DURACION_REFRESH_SEGUNDOS + 1

    assert repositorio_sesiones.rotar_refresh_token(token) is None
    assert con.execute(
        "SELECT revocado_en FROM sesiones_refresh"
    ).fetchone()[0] is not None


def test_cerrar_sesion_revoca_todas_las_familias_del_usuario(monkeypatch):
    con = _base_datos(monkeypatch)
    repositorio_sesiones.crear_refresh_token("usuario-1", 0)
    repositorio_sesiones.crear_refresh_token("usuario-1", 0)

    repositorio_sesiones.revocar_todas_las_sesiones("usuario-1")

    assert con.execute(
        "SELECT count(*) FROM sesiones_refresh WHERE revocado_en IS NULL"
    ).fetchone()[0] == 0


def test_fachada_historica_de_refresh_reexporta_la_persistencia_canonica() -> None:
    assert compatibilidad_sesiones.crear_refresh_token is repositorio_sesiones.crear_refresh_token
    assert compatibilidad_sesiones.rotar_refresh_token is repositorio_sesiones.rotar_refresh_token
    assert compatibilidad_sesiones.revocar_refresh_token is repositorio_sesiones.revocar_refresh_token


def test_refresh_legado_sigue_rotando_despues_de_configurar_clave_k1(monkeypatch):
    con = _base_datos(monkeypatch)
    monkeypatch.setenv(
        "REFRESH_TOKEN_HASH_KEY_K1",
        "refresh-token-k1-test-secret-0123456789",
    )
    token = "refresh-token-heredado-de-dispositivo"
    ahora = int(time.time())
    con.execute(
        """INSERT INTO sesiones_refresh
           (id, familia_id, usuario_id, token_hash, token_version,
            creado_en, expira_en, revocado_en)
           VALUES ('legacy-1', 'familia-legacy', 'usuario-1', ?, 0, ?, ?, NULL)""",
        (
            repositorio_sesiones._hash_token_legado(token),
            ahora,
            ahora + repositorio_sesiones.DURACION_REFRESH_SEGUNDOS,
        ),
    )
    con.commit()

    usuario, renovado = repositorio_sesiones.rotar_refresh_token(token)

    assert usuario["google_id"] == "usuario-1"
    assert renovado != token
    filas = con.execute(
        "SELECT token_hash, revocado_en FROM sesiones_refresh ORDER BY id"
    ).fetchall()
    fila_nueva = next(fila for fila in filas if fila["revocado_en"] is None)
    fila_legada = next(fila for fila in filas if fila["revocado_en"] is not None)
    assert fila_legada["token_hash"] == repositorio_sesiones._hash_token_legado(token)
    assert fila_nueva["token_hash"].startswith("k1:")
    con.close()



def test_esquema_migra_columnas_de_gracia_en_refresh_legacy():
    from modulos.identidad.persistencia.esquema import _migrar_columnas_sesiones_refresh

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute(
        """CREATE TABLE sesiones_refresh (
            id TEXT PRIMARY KEY, familia_id TEXT NOT NULL,
            usuario_id TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE,
            token_version INTEGER NOT NULL, creado_en INTEGER NOT NULL,
            expira_en INTEGER NOT NULL, revocado_en INTEGER
        )"""
    )

    _migrar_columnas_sesiones_refresh(con)
    _migrar_columnas_sesiones_refresh(con)

    columnas = {
        fila["name"] for fila in con.execute("PRAGMA table_info(sesiones_refresh)")
    }
    assert {"rotacion_en", "gracia_hasta", "token_reemplazo_hash"} <= columnas
    con.close()



def test_esquema_crea_indice_de_expiracion_para_refresh_legacy():
    from modulos.identidad.persistencia.esquema import _crear_indice_expiracion_refresh

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute(
        """CREATE TABLE sesiones_refresh (
            id TEXT PRIMARY KEY, expira_en INTEGER NOT NULL
        )"""
    )

    _crear_indice_expiracion_refresh(con)
    _crear_indice_expiracion_refresh(con)

    indices = {
        fila["name"] for fila in con.execute("PRAGMA index_list(sesiones_refresh)")
    }
    assert "idx_sesiones_refresh_expira_en" in indices
    plan = con.execute(
        "EXPLAIN QUERY PLAN SELECT id FROM sesiones_refresh WHERE expira_en < ?",
        (1_800_000_000,),
    ).fetchall()
    assert any("idx_sesiones_refresh_expira_en" in fila[3] for fila in plan)
    con.close()
