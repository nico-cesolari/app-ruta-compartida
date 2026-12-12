# Archivo: backend/test_solicitudes_viaje_concurrencia_postgres.py
"""Concurrencia real: el límite diario de solicitudes de viaje no puede superarse."""
from __future__ import annotations

import importlib
import os
import uuid
from concurrent.futures import ThreadPoolExecutor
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


def test_solicitudes_concurrentes_no_superan_tres_por_dia(monkeypatch) -> None:
    """Diez intentos simultáneos para una cuenta crean como máximo tres filas."""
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
    assert persistencia.usa_postgres is True

    from compartido.esquema import inicializar_esquema
    inicializar_esquema(db_postgres.conexion)

    modulo_solicitudes = importlib.import_module(
        "modulos.viajes.casos_uso.solicitudes_viaje"
    )
    modulo_solicitudes = importlib.reload(modulo_solicitudes)
    from modulos.viajes.modelos import SolicitudViajeBody

    monkeypatch.setattr(
        modulo_solicitudes, "notificar",
        lambda *_args, **_kwargs: None,
    )

    prefijo = "solicitudes-diarias-" + uuid.uuid4().hex
    pasajero_id = prefijo
    creado = "2098-01-01T12:00:00+00:00"
    body = SolicitudViajeBody(
        origen="Leones",
        destino="Villa María",
        fecha_salida="2098-01-02T09:00:00-03:00",
    )
    gestor = modulo_solicitudes.GestorSolicitudesViaje(
        abrir_conexion=persistencia.conexion,
        reloj=lambda: creado,
    )

    try:
        with persistencia.conexion() as con:
            con.execute(
                """INSERT INTO usuarios (google_id, email, nombre)
                   VALUES (?, ?, ?)""",
                (pasajero_id, f"{pasajero_id}@example.test", "Pasajero de prueba"),
            )
            con.execute(
                "INSERT INTO roles_usuario (usuario_id, rol) VALUES (?, 'pasajero')",
                (pasajero_id,),
            )

        barrera = Barrier(10)

        def crear(_indice: int) -> str:
            barrera.wait(timeout=15)
            try:
                gestor.crear(body, {"google_id": pasajero_id})
                return "creada"
            except modulo_solicitudes.ErrorSolicitudViaje as error:
                if error.codigo == 429:
                    return "limite"
                raise

        with ThreadPoolExecutor(max_workers=10) as executor:
            resultados = list(executor.map(crear, range(10)))

        assert resultados.count("creada") == 3
        assert resultados.count("limite") == 7

        with persistencia.conexion() as con:
            cantidad = con.execute(
                """SELECT COUNT(*) AS total
                   FROM solicitudes_viaje WHERE pasajero_id = ? AND creado >= ?""",
                (pasajero_id, "2098-01-01T00:00:00+00:00"),
            ).fetchone()
        assert cantidad["total"] == 3
    finally:
        try:
            with persistencia.conexion() as con:
                con.execute(
                    "DELETE FROM solicitudes_viaje WHERE pasajero_id = ?",
                    (pasajero_id,),
                )
                con.execute(
                    "DELETE FROM roles_usuario WHERE usuario_id = ?",
                    (pasajero_id,),
                )
                con.execute(
                    "DELETE FROM usuarios WHERE google_id = ?",
                    (pasajero_id,),
                )
        finally:
            persistencia.cerrar()
            db_postgres.cerrar_pool()
