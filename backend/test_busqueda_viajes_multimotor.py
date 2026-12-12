# Archivo: backend/test_busqueda_viajes_multimotor.py
"""Prueba multimotor de franjas horarias de búsqueda de viajes."""
from __future__ import annotations

import pytest

from modulos.viajes.persistencia import busqueda_viajes as repositorio


@pytest.fixture
def viajes_franjas(conexion_integracion):
    con = conexion_integracion
    for ddl in (
        """CREATE TEMP TABLE viajes (
            id TEXT PRIMARY KEY, conductor_id TEXT, estado TEXT,
            fecha_salida TEXT, fecha_salida_local TEXT,
            origen_tipo TEXT, origen TEXT, origen_evento_id TEXT,
            destino_tipo TEXT, destino TEXT, destino_evento_id TEXT,
            asientos_totales INTEGER, asientos_disponibles INTEGER,
            acepta_paquetes INTEGER, acepta_mascotas INTEGER,
            tipo_vehiculo TEXT,
            vehiculo_marca_modelo_snapshot TEXT,
            vehiculo_anio_snapshot INTEGER, vehiculo_color_snapshot TEXT,
            vehiculo_foto_snapshot TEXT, vehiculo_version_snapshot TEXT
        )""",
        """CREATE TEMP TABLE usuarios (
            google_id TEXT, nombre TEXT, foto TEXT
        )""",
        """CREATE TEMP TABLE perfiles_conductor (
            usuario_id TEXT, marca_modelo TEXT, anio INTEGER,
            color TEXT, foto_vehiculo TEXT
        )""",
        """CREATE TEMP TABLE eventos (
            id TEXT, nombre TEXT, ubicacion TEXT, icono TEXT,
            creador_id TEXT, estado_moderacion TEXT NOT NULL DEFAULT 'aprobado'
        )""",
        """CREATE TEMP TABLE licencias_conducir (
            usuario_id TEXT, estado TEXT, nombre_completo TEXT,
            vencimiento TEXT
        )""",
        """CREATE TEMP TABLE calificaciones (
            destinatario_id TEXT, rol_destinatario TEXT, puntaje INTEGER
        )""",
    ):
        con.execute(ddl)
    con.execute(
        "INSERT INTO usuarios VALUES ('conductor-franjas', 'Ana', NULL)"
    )
    con.execute(
        """INSERT INTO perfiles_conductor
           VALUES ('conductor-franjas', 'Sedán', 2024, 'Negro', NULL)"""
    )
    con.execute(
        """INSERT INTO licencias_conducir
           VALUES ('conductor-franjas', 'validada', 'Ana Pérez', '2100-01-01')"""
    )
    horas_utc = (7, 8, 14, 15, 21, 22)
    for hora in horas_utc:
        con.execute(
            """INSERT INTO viajes (
                id, conductor_id, estado, fecha_salida,
                origen_tipo, origen, destino_tipo, destino,
                asientos_totales, asientos_disponibles,
                acepta_paquetes, acepta_mascotas, tipo_vehiculo
            ) VALUES (?, 'conductor-franjas', 'publicado', ?,
                      'lugar', 'Leones', 'lugar', 'Villa María',
                      4, 4, 0, 0, 'auto')""",
            (
                f"viaje-utc-{hora:02d}",
                f"2099-12-10T{hora:02d}:00:00+00:00",
            ),
        )
    return con


@pytest.mark.parametrize(
    ("franja", "horas_esperadas"),
    [
        ("manana", (8, 14)),
        ("tarde", (15, 21)),
        ("noche", (7, 22)),
    ],
)
def test_franja_horaria_es_portable_y_respeta_hora_argentina(
    viajes_franjas, franja: str, horas_esperadas: tuple[int, ...],
) -> None:
    filtros = {
        "fecha": None, "desde": None, "hasta": None,
        "origen": None, "destino": None, "evento": None,
        "franja_horaria": franja,
    }

    filas = repositorio.buscar_viajes(
        viajes_franjas,
        filtros,
        False,
        "2099-12-01",
        "2099-12-09T00:00:00+00:00",
    )

    assert [fila["id"] for fila in filas] == [
        f"viaje-utc-{hora:02d}" for hora in horas_esperadas
    ]


def test_consulta_de_franja_no_depende_de_strftime() -> None:
    filtros = {
        "fecha": None, "desde": None, "hasta": None,
        "origen": None, "destino": None, "evento": None,
        "franja_horaria": "manana",
    }

    sql, _ = repositorio._aplicar_filtros(
        repositorio.SQL_BUSQUEDA_VIAJES,
        ["2099-12-01", "2099-12-09T00:00:00+00:00"],
        filtros,
        False,
        None,
        10,
    )

    assert "strftime" not in sql.lower()
    assert "substr(v.fecha_salida, 12, 2)" in sql
