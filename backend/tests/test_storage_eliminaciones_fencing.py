# Archivo: backend/tests/test_storage_eliminaciones_fencing.py
"""Pruebas de concurrencia para los leases de eliminación de Storage."""

from __future__ import annotations

import sqlite3

from modulos.identidad.persistencia import storage_eliminaciones as repositorio


def _crear_conexion():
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
    con.execute(
        """INSERT INTO eliminaciones_storage_pendientes
           (id, ruta, creado, proximo_intento, intentos, ultimo_error)
           VALUES ('trabajo-1', 'perfiles/usuario/foto.jpg', 1, 1, 0, NULL)"""
    )
    return con


def test_tomar_pendientes_entrega_un_fencing_token_y_respeta_el_lease():
    con = _crear_conexion()
    try:
        tomados = repositorio.tomar_pendientes(con, ahora=100, limite=10)

        assert len(tomados) == 1
        assert tomados[0]["lease_hasta"] == 400
        assert repositorio.tomar_pendientes(con, ahora=399, limite=10) == []
    finally:
        con.close()


def test_worker_anterior_no_puede_completar_un_trabajo_reclamado_de_nuevo():
    con = _crear_conexion()
    try:
        primer_reclamo = repositorio.tomar_pendientes(con, ahora=100)[0]
        segundo_reclamo = repositorio.tomar_pendientes(con, ahora=400)[0]

        assert primer_reclamo["lease_hasta"] == 400
        assert segundo_reclamo["lease_hasta"] == 700
        assert not repositorio.marcar_completada(
            con, "trabajo-1", lease_hasta=primer_reclamo["lease_hasta"],
        )
        assert con.execute(
            "SELECT COUNT(*) FROM eliminaciones_storage_pendientes"
        ).fetchone()[0] == 1
        assert repositorio.marcar_completada(
            con, "trabajo-1", lease_hasta=segundo_reclamo["lease_hasta"],
        )
        assert con.execute(
            "SELECT COUNT(*) FROM eliminaciones_storage_pendientes"
        ).fetchone()[0] == 0
    finally:
        con.close()


def test_worker_anterior_no_puede_reprogramar_el_lease_de_otro_worker():
    con = _crear_conexion()
    try:
        primer_reclamo = repositorio.tomar_pendientes(con, ahora=100)[0]
        segundo_reclamo = repositorio.tomar_pendientes(con, ahora=400)[0]

        assert not repositorio.registrar_fallo(
            con,
            "trabajo-1",
            "fallo tardío del worker anterior",
            ahora=450,
            lease_hasta=primer_reclamo["lease_hasta"],
        )

        fila = con.execute(
            """SELECT intentos, proximo_intento, ultimo_error
               FROM eliminaciones_storage_pendientes WHERE id = 'trabajo-1'"""
        ).fetchone()
        assert fila["intentos"] == 0
        assert fila["proximo_intento"] == segundo_reclamo["lease_hasta"]
        assert fila["ultimo_error"] is None

        assert repositorio.registrar_fallo(
            con,
            "trabajo-1",
            "fallo del propietario actual",
            ahora=450,
            lease_hasta=segundo_reclamo["lease_hasta"],
        )
        fila = con.execute(
            """SELECT intentos, proximo_intento, ultimo_error
               FROM eliminaciones_storage_pendientes WHERE id = 'trabajo-1'"""
        ).fetchone()
        assert fila["intentos"] == 1
        assert fila["proximo_intento"] == 480
        assert fila["ultimo_error"] == "fallo del propietario actual"
    finally:
        con.close()
