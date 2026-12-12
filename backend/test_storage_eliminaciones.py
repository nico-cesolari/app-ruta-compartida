# Archivo: backend/test_storage_eliminaciones.py
"""Pruebas de seguridad y reintentos para la cola de objetos privados."""

import sqlite3

from modulos.identidad.persistencia import storage_eliminaciones as repositorio


def _conexion():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute(
        """CREATE TABLE eliminaciones_storage_pendientes (
            id TEXT PRIMARY KEY,
            ruta TEXT NOT NULL UNIQUE,
            creado INTEGER NOT NULL,
            proximo_intento INTEGER NOT NULL,
            intentos INTEGER NOT NULL DEFAULT 0,
            ultimo_error TEXT
        )"""
    )
    return con


def test_encolar_objetos_valida_prefijos_y_deduplica_rutas():
    con = _conexion()
    encolados = repositorio.encolar_objetos(
        con,
        [
            "identidad/u1/perfil/foto.jpg",
            "identidad/u1/perfil/foto.jpg",
            "viajes/chat-1/foto.jpg",
            "amigos/chat-1/archivo.pdf",
            "perfiles/u1/avatar/foto.jpg",
            "vehiculos/u1/principal/auto.jpg",
            "licencias/u1/conducir/licencia.png",
            "../secreto.txt",
            "/etc/passwd",
            "https://storage.example.com/foto.jpg",
            "viajes/../../secreto.txt",
        ],
    )

    pendientes = repositorio.listar_pendientes(con, ahora=9999999999)

    assert encolados == 6
    assert {fila["ruta"] for fila in pendientes} == {
        "identidad/u1/perfil/foto.jpg",
        "viajes/chat-1/foto.jpg",
        "amigos/chat-1/archivo.pdf",
        "perfiles/u1/avatar/foto.jpg",
        "vehiculos/u1/principal/auto.jpg",
        "licencias/u1/conducir/licencia.png",
    }
    con.close()


def test_fallo_aplica_backoff_y_no_reintenta_antes_de_tiempo():
    con = _conexion()
    repositorio.encolar_objetos(con, ["identidad/u1/licencia/licencia.jpg"])
    item = repositorio.listar_pendientes(con, ahora=100)[0]

    repositorio.registrar_fallo(
        con, item["id"], "Storage temporalmente no disponible", ahora=100,
    )

    fila = con.execute(
        """SELECT intentos, proximo_intento, ultimo_error
           FROM eliminaciones_storage_pendientes WHERE id = ?""",
        (item["id"],),
    ).fetchone()
    assert tuple(fila) == (1, 130, "Storage temporalmente no disponible")
    assert repositorio.listar_pendientes(con, ahora=129) == []
    assert len(repositorio.listar_pendientes(con, ahora=130)) == 1
    con.close()


def test_borrado_confirmado_elimina_la_entrada_de_la_cola():
    con = _conexion()
    repositorio.encolar_objetos(con, ["identidad/u1/vehiculo/auto.jpg"])
    item = repositorio.listar_pendientes(con, ahora=9999999999)[0]

    repositorio.marcar_completada(con, item["id"])

    assert repositorio.listar_pendientes(con, ahora=9999999999) == []
    con.close()


def test_repetir_encolado_de_una_ruta_conserva_el_reintento_existente():
    con = _conexion()
    repositorio.encolar_objetos(con, ["identidad/u1/perfil/foto.jpg"])
    item = repositorio.listar_pendientes(con, ahora=9999999999)[0]
    repositorio.registrar_fallo(con, item["id"], "timeout", ahora=100)

    encolados = repositorio.encolar_objetos(
        con, ["identidad/u1/perfil/foto.jpg"],
    )
    fila = con.execute(
        "SELECT id, intentos, proximo_intento FROM eliminaciones_storage_pendientes"
    ).fetchone()

    assert encolados == 0
    assert fila["id"] == item["id"]
    assert fila["intentos"] == 1
    assert fila["proximo_intento"] == 130
    con.close()
