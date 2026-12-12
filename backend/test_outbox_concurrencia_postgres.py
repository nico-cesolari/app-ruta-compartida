# Archivo: backend/test_outbox_concurrencia_postgres.py
"""Prueba de concurrencia real de los reclamos de notificaciones outbox."""

from __future__ import annotations

import importlib
import os
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from threading import Barrier
from urllib.parse import urlparse

import pytest


def _url_postgres_descartable() -> str | None:
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        return None
    parsed = urlparse(url)
    if parsed.hostname not in {"localhost", "127.0.0.1", "postgres"}:
        return None
    if parsed.path.rstrip("/") != "/ruta_compartida_test":
        return None
    return url


def test_dos_workers_no_reclaman_el_mismo_evento_postgres(monkeypatch):
    """El bloqueo por fila y el fencing token impiden reclamos duplicados."""
    database_url = _url_postgres_descartable()
    if not database_url:
        pytest.skip("Requiere TEST_DATABASE_URL local y descartable.")

    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.setenv("DATABASE_URL", database_url)
    monkeypatch.setenv(
        "JWT_SECRET",
        os.environ.get("JWT_SECRET")
        or "test-only-jwt-secret-not-for-production-0123456789-abcdef",
    )
    monkeypatch.delenv("SUPABASE_DB_URL", raising=False)

    import db_postgres

    monkeypatch.setattr(db_postgres, "DATABASE_URL", database_url)
    db_postgres.cerrar_pool()

    import compartido.persistencia as persistencia

    persistencia.cerrar()
    persistencia = importlib.reload(persistencia)

    from compartido.esquema import inicializar_esquema
    from modulos.notificaciones.persistencia import outbox as repositorio_outbox

    repositorio_outbox = importlib.reload(repositorio_outbox)
    inicializar_esquema(db_postgres.conexion)

    evento_id = "outbox-concurrente-" + uuid.uuid4().hex
    ahora = datetime.now(timezone.utc)
    marca = ahora.isoformat()

    try:
        with persistencia.conexion() as con:
            con.execute(
                """INSERT INTO notificaciones_outbox (
                    id, usuario_id, titulo, cuerpo, datos, estado, intentos,
                    disponible_en, creada_en
                ) VALUES (?, ?, ?, ?, ?, 'pendiente', 0, ?, ?)""",
                (
                    evento_id, "usuario-prueba", "Título", "Cuerpo",
                    "{}", marca, marca,
                ),
            )

        barrera = Barrier(2)

        def reclamar():
            barrera.wait(timeout=10)
            with persistencia.conexion() as con:
                return repositorio_outbox.reclamar_siguiente(con, ahora)

        with ThreadPoolExecutor(max_workers=2) as executor:
            resultados = list(executor.map(lambda _: reclamar(), range(2)))

        reclamados = [evento for evento in resultados if evento is not None]
        assert len(reclamados) == 1
        assert reclamados[0]["id"] == evento_id
        assert reclamados[0]["reclamo_id"]

        with persistencia.conexion() as con:
            fila = con.execute(
                """SELECT estado, intentos, reclamo_id
                   FROM notificaciones_outbox WHERE id = ?""",
                (evento_id,),
            ).fetchone()

        assert fila["estado"] == "procesando"
        assert fila["intentos"] == 1
        assert fila["reclamo_id"] == reclamados[0]["reclamo_id"]
    finally:
        try:
            with persistencia.conexion() as con:
                con.execute(
                    "DELETE FROM notificaciones_outbox WHERE id = ?",
                    (evento_id,),
                )
        finally:
            persistencia.cerrar()
            db_postgres.cerrar_pool()



def test_postgres_skip_locked_permite_dos_reclamos_simultaneos(monkeypatch):
    """Una transacción no bloquea a otro worker que puede tomar otra fila."""
    database_url = _url_postgres_descartable()
    if not database_url:
        pytest.skip("Requiere TEST_DATABASE_URL local y descartable.")

    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.setenv("DATABASE_URL", database_url)
    monkeypatch.setenv(
        "JWT_SECRET",
        os.environ.get("JWT_SECRET")
        or "test-only-jwt-secret-not-for-production-0123456789-abcdef",
    )
    monkeypatch.delenv("SUPABASE_DB_URL", raising=False)

    import db_postgres

    monkeypatch.setattr(db_postgres, "DATABASE_URL", database_url)
    db_postgres.cerrar_pool()

    import compartido.persistencia as persistencia

    persistencia.cerrar()
    persistencia = importlib.reload(persistencia)

    from compartido.esquema import inicializar_esquema
    from modulos.notificaciones.persistencia import outbox as repositorio_outbox

    repositorio_outbox = importlib.reload(repositorio_outbox)
    inicializar_esquema(db_postgres.conexion)

    prefijo = "outbox-skip-locked-" + uuid.uuid4().hex
    ids = [prefijo + "-1", prefijo + "-2"]
    ahora = datetime.now(timezone.utc)
    marca = ahora.isoformat()

    try:
        with persistencia.conexion() as con:
            con.executemany(
                """INSERT INTO notificaciones_outbox (
                    id, usuario_id, titulo, cuerpo, datos, estado, intentos,
                    disponible_en, creada_en
                ) VALUES (?, ?, ?, ?, ?, 'pendiente', 0, ?, ?)""",
                [
                    (
                        evento_id, "usuario-prueba", "Título", "Cuerpo",
                        "{}", marca, marca,
                    )
                    for evento_id in ids
                ],
            )

        # Se mantienen ambas transacciones abiertas: el primer worker conserva
        # bloqueada su fila mientras el segundo debe saltarla y tomar la otra.
        with db_postgres.conexion() as con_primera:
            with db_postgres.conexion() as con_segunda:
                primer_evento = repositorio_outbox.reclamar_siguiente(
                    con_primera, ahora,
                )
                segundo_evento = repositorio_outbox.reclamar_siguiente(
                    con_segunda, ahora,
                )

                assert primer_evento is not None
                assert segundo_evento is not None
                assert primer_evento["id"] != segundo_evento["id"]
                assert {primer_evento["id"], segundo_evento["id"]} == set(ids)

        with persistencia.conexion() as con:
            filas = con.execute(
                """SELECT id, estado, intentos, reclamo_id
                   FROM notificaciones_outbox
                   WHERE id IN (?, ?) ORDER BY id""",
                ids,
            ).fetchall()

        assert len(filas) == 2
        assert all(fila["estado"] == "procesando" for fila in filas)
        assert all(fila["intentos"] == 1 for fila in filas)
        assert all(fila["reclamo_id"] for fila in filas)
    finally:
        try:
            with persistencia.conexion() as con:
                con.execute(
                    "DELETE FROM notificaciones_outbox WHERE id IN (?, ?)",
                    ids,
                )
        finally:
            persistencia.cerrar()
            db_postgres.cerrar_pool()
