# Archivo: backend/test_reservas_concurrencia_postgres.py
"""Prueba de concurrencia real para el último asiento de un viaje."""
from __future__ import annotations

import importlib
import json
import os
import uuid
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from urllib.parse import urlparse

import pytest


def _url_postgres_descartable() -> str | None:
    """Acepta únicamente la base local reservada para integración de CI."""
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        return None
    parsed = urlparse(url)
    if parsed.hostname not in {"localhost", "127.0.0.1", "postgres"}:
        return None
    if parsed.path.rstrip("/") != "/ruta_compartida_test":
        return None
    return url


def test_dos_pasajeros_no_pueden_reservar_el_ultimo_asiento(monkeypatch):
    """El lock transaccional serializa solicitudes concurrentes del mismo viaje."""
    database_url = _url_postgres_descartable()
    if not database_url:
        pytest.skip("Requiere TEST_DATABASE_URL local y descartable.")

    monkeypatch.setenv("DATABASE_URL", database_url)
    import db_postgres

    monkeypatch.setattr(db_postgres, "DATABASE_URL", database_url)
    db_postgres.cerrar_pool()

    import compartido.persistencia as persistencia

    # El adaptador se selecciona al importar persistencia. Recargarlo evita
    # heredar una conexión SQLite creada durante la colección de pytest.
    persistencia.cerrar()
    persistencia = importlib.reload(persistencia)

    from modulos.viajes import servicio_solicitudes_creacion as servicio
    from modulos.viajes.asientos import generar_layout_asientos
    from modulos.viajes.modelos import PasajeroBody, SolicitudBody

    monkeypatch.setattr(servicio, "conexion", persistencia.conexion)
    monkeypatch.setattr(servicio, "bloquear_recurso", persistencia.bloquear_recurso)
    monkeypatch.setattr(servicio, "notificar", lambda *args, **kwargs: None)
    monkeypatch.setattr(
        servicio, "registrar_actividad", lambda *args, **kwargs: None
    )

    prefijo = uuid.uuid4().hex
    conductor_id = f"conductor-{prefijo}"
    pasajeros = [f"pasajero-a-{prefijo}", f"pasajero-b-{prefijo}"]
    viaje_id = f"viaje-ultimo-asiento-{prefijo}"
    layout = generar_layout_asientos(1, "Sedán")
    asiento_id = next(
        item["id"] for item in layout if item["rol"] == "pasajero"
    )

    try:
        persistencia.inicializar()
        with persistencia.conexion() as con:
            for indice, usuario_id in enumerate([conductor_id, *pasajeros]):
                con.execute(
                    "INSERT INTO usuarios (google_id, email, nombre) VALUES (?, ?, ?)",
                    (
                        usuario_id,
                        f"{usuario_id}@example.test",
                        f"Usuario {indice}",
                    ),
                )
            for usuario_id in pasajeros:
                con.execute(
                    "INSERT INTO roles_usuario (usuario_id, rol) VALUES (?, 'pasajero')",
                    (usuario_id,),
                )
            con.execute(
                """INSERT INTO viajes (
                    id, conductor_id, fecha_salida, origen_tipo, origen,
                    destino_tipo, destino, asientos_totales, asientos_disponibles,
                    metodos_pago, layout_asientos, creado
                ) VALUES (
                    ?, ?, '2099-01-01T10:00:00+00:00', 'lugar', 'Origen',
                    'lugar', 'Destino', 1, 1, '["efectivo"]', ?, '2098-01-01'
                )""",
                (viaje_id, conductor_id, json.dumps(layout, ensure_ascii=False)),
            )

        barrera = Barrier(2)

        def solicitar(usuario_id: str):
            barrera.wait(timeout=10)
            body = SolicitudBody(
                cantidad_asientos=1,
                asientos_ids=[asiento_id],
                pasajeros=[
                    PasajeroBody(usuario_id=usuario_id, nombre="Pasajero")
                ],
            )
            try:
                servicio.solicitar_reserva(
                    viaje_id,
                    body,
                    {"google_id": usuario_id, "nombre": "Pasajero"},
                )
                return "creada"
            except servicio.ErrorSolicitudCreacion as error:
                if error.codigo == 409:
                    return "conflicto"
                raise

        with ThreadPoolExecutor(max_workers=2) as executor:
            resultados = list(executor.map(solicitar, pasajeros))

        assert sorted(resultados) == ["conflicto", "creada"]

        with persistencia.conexion() as con:
            reservas = con.execute(
                """SELECT COUNT(*) AS total
                   FROM solicitudes_reserva
                   WHERE viaje_id = ? AND estado IN ('pendiente', 'aceptada')""",
                (viaje_id,),
            ).fetchone()
            assert reservas["total"] == 1
            plazas = con.execute(
                """SELECT COUNT(*) AS total FROM solicitudes_asientos_activos
                   WHERE viaje_id = ?""",
                (viaje_id,),
            ).fetchone()
            assert plazas["total"] == 1
            reserva = con.execute(
                """SELECT id, asientos_ids FROM solicitudes_reserva
                   WHERE viaje_id = ? AND estado IN ('pendiente', 'aceptada')""",
                (viaje_id,),
            ).fetchone()
            asiento_id = json.loads(reserva["asientos_ids"])[0]
            con.execute("SAVEPOINT verificar_asiento_unico")
            try:
                con.execute(
                    """INSERT INTO solicitudes_asientos_activos
                       (viaje_id, solicitud_id, asiento_id) VALUES (?, ?, ?)""",
                    (viaje_id, reserva["id"], asiento_id),
                )
            except persistencia.IntegrityError:
                con.execute("ROLLBACK TO SAVEPOINT verificar_asiento_unico")
            else:
                con.execute("ROLLBACK TO SAVEPOINT verificar_asiento_unico")
                raise AssertionError("PostgreSQL aceptó una asignación duplicada de asiento.")
            finally:
                con.execute("RELEASE SAVEPOINT verificar_asiento_unico")
    finally:
        try:
            with persistencia.conexion() as con:
                con.execute(
                    "DELETE FROM conversaciones WHERE viaje_id = ?", (viaje_id,)
                )
                con.execute(
                    "DELETE FROM solicitudes_reserva WHERE viaje_id = ?", (viaje_id,)
                )
                con.execute("DELETE FROM viajes WHERE id = ?", (viaje_id,))
                con.execute(
                    "DELETE FROM roles_usuario WHERE usuario_id IN (?, ?)",
                    pasajeros,
                )
                con.execute(
                    "DELETE FROM usuarios WHERE google_id IN (?, ?, ?)",
                    [conductor_id, *pasajeros],
                )
        finally:
            persistencia.cerrar()
