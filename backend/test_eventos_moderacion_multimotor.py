# Archivo: backend/test_eventos_moderacion_multimotor.py
"""Contrato multimotor de persistencia para moderación de eventos."""
from __future__ import annotations

from modulos.viajes.persistencia import eventos as repositorio


def test_evento_pendiente_no_se_publica_hasta_aprobacion(conexion_integracion):
    con = conexion_integracion
    con.execute(
        """CREATE TEMP TABLE eventos (
            id TEXT PRIMARY KEY, creador_id TEXT NOT NULL,
            nombre TEXT NOT NULL, ubicacion TEXT NOT NULL,
            fecha_inicio TEXT, descripcion TEXT NOT NULL DEFAULT '',
            imagen_url TEXT, icono TEXT, creado TEXT NOT NULL,
            es_demo INTEGER NOT NULL DEFAULT 0,
            estado_moderacion TEXT NOT NULL DEFAULT 'aprobado',
            moderado_por TEXT, moderado_en TEXT
        )"""
    )
    con.execute(
        """CREATE TEMP TABLE viajes (
            id TEXT PRIMARY KEY, estado TEXT NOT NULL,
            fecha_salida TEXT NOT NULL, origen_evento_id TEXT,
            destino_evento_id TEXT
        )"""
    )
    evento = {
        "id": "evento-multimotor",
        "creador_id": "creador-multimotor",
        "nombre": "Festival de prueba",
        "ubicacion": "Leones",
        "fecha_inicio": "2027-02-10",
        "descripcion": "Evento pendiente",
        "imagen_url": None,
        "icono": None,
        "creado": "2026-11-27T20:00:00+00:00",
        "estado_moderacion": "pendiente",
        "moderado_por": None,
        "moderado_en": None,
    }
    repositorio.insertar_evento(con, evento)
    con.execute(
        """INSERT INTO viajes
           (id, estado, fecha_salida, origen_evento_id, destino_evento_id)
           VALUES ('viaje-evento-1', 'publicado', '2027-02-10T10:00:00+00:00',
                   NULL, 'evento-multimotor')"""
    )

    assert repositorio.listar_eventos(con, None, None, None) == []
    assert repositorio.listar_viajes_de_evento(
        con, "evento-multimotor", "2027-01-01T00:00:00+00:00",
    ) == []

    moderado = repositorio.moderar_evento(
        con,
        "evento-multimotor",
        "aprobado",
        "admin-multimotor",
        "2026-11-27T20:05:00+00:00",
    )

    assert moderado["estado_moderacion"] == "aprobado"
    assert moderado["moderado_por"] == "admin-multimotor"
    assert moderado["moderado_en"] == "2026-11-27T20:05:00+00:00"
    assert len(repositorio.listar_eventos(con, None, None, None)) == 1
    assert len(repositorio.listar_viajes_de_evento(
        con, "evento-multimotor", "2027-01-01T00:00:00+00:00",
    )) == 1

    # La operación es de una sola transición: el segundo intento no modifica
    # ni sustituye el actor/fecha de la primera decisión.
    assert repositorio.moderar_evento(
        con,
        "evento-multimotor",
        "rechazado",
        "admin-duplicado",
        "2026-11-27T20:10:00+00:00",
    ) is None
    final = repositorio.obtener_evento(con, "evento-multimotor")
    assert final["estado_moderacion"] == "aprobado"
    assert final["moderado_por"] == "admin-multimotor"
