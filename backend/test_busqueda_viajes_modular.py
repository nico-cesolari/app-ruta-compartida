# Archivo: backend/test_busqueda_viajes_modular.py
"""Pruebas de filtros SQL para búsqueda de viajes."""
from __future__ import annotations

import sqlite3
import pytest

from compartido.moneda import registrar_adaptador

import modulos.viajes.persistencia.busqueda_viajes as compatibilidad_repositorio
from modulos.viajes.persistencia import busqueda_viajes as repositorio

ESQUEMA_BUSQUEDA = """
CREATE TABLE viajes (
    id TEXT, conductor_id TEXT, estado TEXT, fecha_salida TEXT,
    fecha_salida_local TEXT, origen_tipo TEXT, origen TEXT, origen_evento_id TEXT,
    destino_tipo TEXT, destino TEXT, destino_evento_id TEXT,
    asientos_totales INTEGER, asientos_disponibles INTEGER, acepta_paquetes INTEGER,
    acepta_mascotas INTEGER, acepta_bebes INTEGER, condiciones_mascotas TEXT,
    condiciones_bebes TEXT, metodos_pago TEXT, layout_asientos TEXT,
    origen_latitud REAL, origen_longitud REAL, destino_latitud REAL, destino_longitud REAL,
    tipo_vehiculo TEXT NOT NULL DEFAULT 'auto',
    vehiculo_marca_modelo_snapshot TEXT,
    vehiculo_version_snapshot TEXT,
    vehiculo_anio_snapshot INTEGER,
    vehiculo_color_snapshot TEXT,
    vehiculo_foto_snapshot TEXT
);
CREATE TABLE usuarios (google_id TEXT, nombre TEXT, foto TEXT);
CREATE TABLE perfiles_conductor (
    usuario_id TEXT, marca_modelo TEXT, anio INTEGER, patente TEXT, color TEXT, foto_vehiculo TEXT
);
CREATE TABLE eventos (
    id TEXT, nombre TEXT, ubicacion TEXT, icono TEXT, creador_id TEXT,
    estado_moderacion TEXT NOT NULL DEFAULT 'aprobado'
);
CREATE TABLE licencias_conducir (
    usuario_id TEXT, estado TEXT, nombre_completo TEXT, vencimiento TEXT
);
CREATE TABLE calificaciones (destinatario_id TEXT, rol_destinatario TEXT, puntaje INTEGER);
CREATE TABLE paradas_viaje (
    id TEXT PRIMARY KEY, viaje_id TEXT NOT NULL, orden INTEGER NOT NULL, nombre TEXT NOT NULL
);
CREATE INDEX idx_viajes_publicados_fecha_local
ON viajes (
    estado,
    substr(coalesce(fecha_salida_local, fecha_salida), 1, 10),
    fecha_salida,
    id
);
CREATE INDEX idx_viajes_publicados_disponibles_fecha
ON viajes (fecha_salida, id)
WHERE estado = 'publicado' AND asientos_disponibles > 0;
CREATE INDEX idx_calificaciones_destinatario_puntaje
ON calificaciones (destinatario_id, rol_destinatario, puntaje);
"""


def _insertar_datos_busqueda(con: sqlite3.Connection) -> None:
    con.executescript(
        """
        INSERT INTO usuarios VALUES ('conductor-1', 'Ana', NULL);
        INSERT INTO perfiles_conductor VALUES ('conductor-1', 'Toyota Corolla', 2022, 'AA123BB', 'Blanco', NULL);
        INSERT INTO eventos (id, nombre, ubicacion, icono)
        VALUES ('evento-1', 'Festival del Río', 'Leones, Córdoba', 'music');
        INSERT INTO licencias_conducir VALUES ('conductor-1', 'validada', 'Ana Pérez', '2099-12-31');
        INSERT INTO calificaciones VALUES ('conductor-1', 'conductor', 5);
        INSERT INTO viajes (
            id, conductor_id, estado, fecha_salida, fecha_salida_local,
            origen_tipo, origen, origen_evento_id, destino_tipo, destino,
            destino_evento_id, asientos_totales, asientos_disponibles,
            acepta_paquetes, acepta_mascotas, acepta_bebes, condiciones_mascotas,
            condiciones_bebes, metodos_pago, layout_asientos, origen_latitud,
            origen_longitud, destino_latitud, destino_longitud, tipo_vehiculo,
            vehiculo_version_snapshot
        ) VALUES (
            'viaje-libre', 'conductor-1', 'publicado', '2026-12-10T10:00:00+00:00',
            '2026-12-10', 'evento', 'Festival del Río', 'evento-1',
            'lugar', 'Bell Ville', NULL, 4, 3, 0, 0, 0, '', '',
            '["efectivo"]', '[]', NULL, NULL, NULL, NULL, 'auto', 'XEI Pack'
        );
        INSERT INTO viajes (
            id, conductor_id, estado, fecha_salida, fecha_salida_local,
            origen_tipo, origen, origen_evento_id, destino_tipo, destino,
            destino_evento_id, asientos_totales, asientos_disponibles,
            acepta_paquetes, acepta_mascotas, acepta_bebes, condiciones_mascotas,
            condiciones_bebes, metodos_pago, layout_asientos, origen_latitud,
            origen_longitud, destino_latitud, destino_longitud, tipo_vehiculo,
            vehiculo_version_snapshot
        ) VALUES (
            'viaje-completo', 'conductor-1', 'publicado', '2026-12-11T10:00:00+00:00',
            '2026-12-11', 'evento', 'Festival del Río', 'evento-1',
            'lugar', 'Villa María', NULL, 4, 0, 0, 0, 0, '', '',
            '["efectivo"]', '[]', NULL, NULL, NULL, NULL, 'auto', NULL
        );
        """
    )


def _conexion_busqueda() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(ESQUEMA_BUSQUEDA)
    _insertar_datos_busqueda(con)
    return con


def test_filtrar_por_origen_destino_evento_y_fecha() -> None:
    con = _conexion_busqueda()
    filtros = {
        "fecha": None, "desde": "2026-12-01", "hasta": "2026-12-31",
        "origen": "festival", "destino": "bell ville", "evento": "río",
    }
    viajes = repositorio.buscar_viajes(
        con, filtros, False, "2026-11-06", "2026-11-06T00:00:00+00:00"
    )
    assert [viaje["id"] for viaje in viajes] == ["viaje-libre"]
    assert viajes[0]["origen_evento_nombre"] == "Festival del Río"
    assert viajes[0]["origen_evento_ubicacion"] == "Leones, Córdoba"
    assert viajes[0]["origen_evento_icono"] == "music"
    assert viajes[0]["destino"] == "Bell Ville"
    assert viajes[0]["conductor_verificado"] == 1
    assert viajes[0]["vehiculo_version"] == "XEI Pack"

    # Asegura que el presentador HTTP conserve la ubicación e ícono
    # mientras transforma el nombre del evento en el extremo visible.
    from modulos.viajes.casos_uso.busqueda_viajes import _presentar_viaje
    presentado = _presentar_viaje(con, viajes[0], firmar_fotos=False)
    assert presentado["origen"] == "Festival del Río"
    assert presentado["origen_evento_ubicacion"] == "Leones, Córdoba"
    assert presentado["origen_evento_icono"] == "music"
    assert presentado["vehiculo_version"] == "XEI Pack"
    con.close()


def test_filtros_operativos_se_aplican_antes_de_paginar() -> None:
    con = _conexion_busqueda()
    con.execute(
        """INSERT INTO viajes (
            id, conductor_id, estado, fecha_salida, fecha_salida_local,
            origen_tipo, origen, origen_evento_id, destino_tipo, destino,
            destino_evento_id, asientos_totales, asientos_disponibles,
            acepta_paquetes, acepta_mascotas, acepta_bebes, condiciones_mascotas,
            condiciones_bebes, metodos_pago, layout_asientos, origen_latitud,
            origen_longitud, destino_latitud, destino_longitud, tipo_vehiculo,
            vehiculo_version_snapshot
        ) VALUES (
            'viaje-filtros', 'conductor-1', 'publicado', '2026-12-10T18:00:00+00:00',
            '2026-12-10', 'lugar', 'Leones', NULL,
            'lugar', 'Río Cuarto', NULL, 4, 3, 1, 1, 0, '', '',
            '["efectivo"]', '[]', NULL, NULL, NULL, NULL, 'trafic', NULL
        )"""
    )
    filtros = {
        "fecha": None, "desde": "2026-12-01", "hasta": "2026-12-31",
        "origen": None, "destino": None, "evento": None,
        "asientos_minimos": 2,
        "franja_horaria": "tarde",
        "tipo_vehiculo": "trafic",
        "acepta_mascotas": True,
        "acepta_paquetes": True,
    }

    viajes = repositorio.buscar_viajes(
        con, filtros, False, "2026-11-06", "2026-11-06T00:00:00+00:00",
        limite=1,
    )

    assert [viaje["id"] for viaje in viajes] == ["viaje-filtros"]
    con.close()


def test_busqueda_oculta_viajes_de_eventos_no_aprobados_a_terceros() -> None:
    con = _conexion_busqueda()
    con.executemany(
        """INSERT INTO eventos (
            id, nombre, ubicacion, icono, creador_id, estado_moderacion
        ) VALUES (?, ?, ?, ?, ?, ?)""",
        [
            ("evento-pendiente-propio", "Pendiente propio", "Leones", None, "conductor-1", "pendiente"),
            ("evento-pendiente-ajeno", "Pendiente ajeno", "Bell Ville", None, "otro-creador", "pendiente"),
            ("evento-rechazado", "Evento rechazado", "Villa María", None, "conductor-1", "rechazado"),
        ],
    )
    con.executemany(
        """INSERT INTO eventos (
            id, nombre, ubicacion, icono, creador_id, estado_moderacion
        ) VALUES (?, ?, ?, ?, ?, ?)""",
        [
            ("evento-pendiente-destino-propio", "Destino pendiente propio", "Leones", None, "conductor-1", "pendiente"),
            ("evento-pendiente-destino-ajeno", "Destino pendiente ajeno", "Bell Ville", None, "otro-creador", "pendiente"),
        ],
    )
    con.executemany(
        """INSERT INTO viajes (
            id, conductor_id, estado, fecha_salida, fecha_salida_local,
            origen_tipo, origen, origen_evento_id, destino_tipo, destino,
            destino_evento_id, asientos_totales, asientos_disponibles, metodos_pago
        ) VALUES (?, 'conductor-1', 'publicado', '2099-12-10T10:00:00+00:00',
                  '2099-12-10', ?, ?, ?, ?, ?, ?, 4, 4, '["efectivo"]')""",
        [
            ("viaje-evento-aprobado", "evento", "Festival del Río", "evento-1", "lugar", "Destino", None),
            ("viaje-pendiente-propio", "evento", "Pendiente propio", "evento-pendiente-propio", "lugar", "Destino", None),
            ("viaje-pendiente-ajeno", "evento", "Pendiente ajeno", "evento-pendiente-ajeno", "lugar", "Destino", None),
            ("viaje-rechazado", "evento", "Evento rechazado", "evento-rechazado", "lugar", "Destino", None),
            ("viaje-destino-pendiente-propio", "lugar", "Origen", None, "evento", "Destino propio", "evento-pendiente-destino-propio"),
            ("viaje-destino-pendiente-ajeno", "lugar", "Origen", None, "evento", "Destino ajeno", "evento-pendiente-destino-ajeno"),
        ],
    )
    filtros = {
        "fecha": None, "desde": None, "hasta": None,
        "origen": None, "destino": None, "evento": None,
    }

    propios = repositorio.buscar_viajes(
        con, filtros, True, "2099-12-01", "2099-12-09T00:00:00+00:00",
        usuario_id="conductor-1",
    )
    ajenos = repositorio.buscar_viajes(
        con, filtros, True, "2099-12-01", "2099-12-09T00:00:00+00:00",
        usuario_id="otro-usuario",
    )

    ids_propios = {fila["id"] for fila in propios}
    ids_ajenos = {fila["id"] for fila in ajenos}
    assert "viaje-evento-aprobado" in ids_propios
    assert "viaje-pendiente-propio" in ids_propios
    assert "viaje-destino-pendiente-propio" in ids_propios
    assert "viaje-pendiente-ajeno" not in ids_propios
    assert "viaje-destino-pendiente-ajeno" not in ids_propios
    assert "viaje-rechazado" not in ids_propios
    assert "viaje-pendiente-propio" not in ids_ajenos
    assert "viaje-destino-pendiente-propio" not in ids_ajenos
    assert "viaje-pendiente-ajeno" not in ids_ajenos
    assert "viaje-destino-pendiente-ajeno" not in ids_ajenos
    assert "viaje-rechazado" not in ids_ajenos
    assert "viaje-evento-aprobado" in ids_ajenos
    con.close()


def test_incluir_completos_controla_la_disponibilidad_en_sql() -> None:
    con = _conexion_busqueda()
    filtros = {
        "fecha": None, "desde": None, "hasta": None,
        "origen": None, "destino": None, "evento": None,
    }
    libres = repositorio.buscar_viajes(
        con, filtros, False, "2026-11-06", "2026-11-06T00:00:00+00:00"
    )
    todos = repositorio.buscar_viajes(
        con, filtros, True, "2026-11-06", "2026-11-06T00:00:00+00:00"
    )
    assert [viaje["id"] for viaje in libres] == ["viaje-libre"]
    assert [viaje["id"] for viaje in todos] == ["viaje-libre", "viaje-completo"]
    con.close()


def test_presentar_busqueda_usa_disponibilidad_guardada_sin_detalle_de_asientos() -> None:
    from modulos.viajes.servicio_busqueda_viajes import _presentar_viaje

    fila = {
        "id": "viaje-1",
        "origen": "Bell Ville",
        "destino": "Villa María",
        "origen_evento_nombre": None,
        "destino_evento_nombre": None,
        "origen_latitud": None,
        "origen_longitud": None,
        "destino_latitud": None,
        "destino_longitud": None,
        "acepta_paquetes": 0,
        "acepta_mascotas": 0,
        "acepta_bebes": 0,
        "condiciones_mascotas": "",
        "condiciones_bebes": "",
        "metodos_pago": '["efectivo"]',
        "asientos_disponibles": 3,
        "layout_asientos": "[]",
        "asientos_no_disponibles": "[]",
        "asientos_ocupados_conductor": "[]",
    }

    viaje = _presentar_viaje(
        None, fila, paradas=["Marcos Juárez, Córdoba", "Bell Ville, Córdoba"],
    )

    assert viaje["paradas"] == ["Marcos Juárez, Córdoba", "Bell Ville, Córdoba"]
    assert viaje["asientos_disponibles"] == 3
    assert "layout_asientos" not in viaje
    assert "asientos_no_disponibles" not in viaje
    assert "asientos_ocupados_conductor" not in viaje


class AdaptadorBusquedaSinDecimales:
    codigo = "TST"
    nombre = "Moneda de prueba"
    simbolo = "T$"
    decimales = 0

    def a_unidades_menores(self, importe, *, permitir_negativo=False):
        from decimal import Decimal, ROUND_HALF_UP
        valor = Decimal(str(importe))
        if valor < 0 and not permitir_negativo:
            raise ValueError("El importe no puede ser negativo.")
        return int(valor.quantize(Decimal("1"), rounding=ROUND_HALF_UP))

    def desde_unidades_menores(self, importe):
        from decimal import Decimal
        return Decimal(str(importe))

    def formatear(self, importe, *, incluir_codigo=False):
        return f"{self.codigo if incluir_codigo else self.simbolo} {importe}"


def test_busqueda_firma_fotos_privadas_y_preserva_urls_externas() -> None:
    from modulos.viajes.servicio_busqueda_viajes import _presentar_viaje

    claves = {
        "perfiles/a/avatar/foto.jpg",
        "vehiculos/b/principal/auto.jpg",
    }
    presentadas = []

    def firmar(valor):
        presentadas.append(valor)
        return f"https://storage.example/signed/{valor}" if valor in claves else valor

    fila = {
        "id": "viaje-fotos",
        "origen": "Leones",
        "destino": "Villa María",
        "origen_evento_nombre": None,
        "destino_evento_nombre": None,
        "conductor_foto": "perfiles/a/avatar/foto.jpg",
        "vehiculo_foto": "vehiculos/b/principal/auto.jpg",
        "origen_latitud": None,
        "origen_longitud": None,
        "destino_latitud": None,
        "destino_longitud": None,
        "acepta_paquetes": 0,
        "acepta_mascotas": 0,
        "acepta_bebes": 0,
        "condiciones_mascotas": "",
        "condiciones_bebes": "",
        "metodos_pago": '["efectivo"]',
        "asientos_disponibles": 2,
        "precio_por_asiento": 0,
        "layout_asientos": "[]",
        "asientos_no_disponibles": "[]",
        "asientos_ocupados_conductor": "[]",
    }

    viaje = _presentar_viaje(None, fila, presentar_foto=firmar)

    assert viaje["conductor_foto"] == (
        "https://storage.example/signed/perfiles/a/avatar/foto.jpg"
    )
    assert viaje["vehiculo_foto"] == (
        "https://storage.example/signed/vehiculos/b/principal/auto.jpg"
    )
    assert presentadas == [
        "perfiles/a/avatar/foto.jpg",
        "vehiculos/b/principal/auto.jpg",
    ]

    fila["conductor_foto"] = "https://accounts.example/avatar.jpg"
    viaje_externo = _presentar_viaje(None, fila, presentar_foto=firmar)
    assert viaje_externo["conductor_foto"] == "https://accounts.example/avatar.jpg"


def test_busqueda_presenta_precio_con_moneda_historica_del_viaje(monkeypatch) -> None:
    registrar_adaptador(AdaptadorBusquedaSinDecimales())
    monkeypatch.setenv("MONEDA_CODIGO_ACTIVA", "ARS")
    from modulos.viajes.servicio_busqueda_viajes import _presentar_viaje

    fila = {
        "id": "viaje-tst", "origen": "Bell Ville", "destino": "Villa María",
        "origen_evento_nombre": None, "destino_evento_nombre": None,
        "origen_latitud": None, "origen_longitud": None,
        "destino_latitud": None, "destino_longitud": None,
        "acepta_paquetes": 0, "acepta_mascotas": 0, "acepta_bebes": 0,
        "condiciones_mascotas": "", "condiciones_bebes": "",
        "metodos_pago": '["efectivo"]', "asientos_disponibles": 3,
        "layout_asientos": "[]", "asientos_no_disponibles": "[]",
        "asientos_ocupados_conductor": "[]",
        "precio_por_asiento": 1500, "precio_por_asiento_centavos": 1500,
        "moneda_precio_codigo": "TST",
    }

    viaje = _presentar_viaje(None, fila)

    assert viaje["precio_por_asiento"] == 1500.0
    assert viaje["moneda_codigo"] == "TST"
    assert viaje["moneda_simbolo"] == "T$"
    assert viaje["moneda_decimales"] == 0
    assert "moneda_precio_codigo" not in viaje

def test_keyset_pagina_por_fecha_e_id_sin_repetir_viajes() -> None:
    con = _conexion_busqueda()
    con.execute(
        """INSERT INTO viajes (
            id, conductor_id, estado, fecha_salida, fecha_salida_local,
            origen_tipo, origen, origen_evento_id, destino_tipo, destino,
            destino_evento_id, asientos_totales, asientos_disponibles,
            acepta_paquetes, acepta_mascotas, acepta_bebes, condiciones_mascotas,
            condiciones_bebes, metodos_pago, layout_asientos, origen_latitud,
            origen_longitud, destino_latitud, destino_longitud, tipo_vehiculo,
            vehiculo_version_snapshot
        ) VALUES (
            'viaje-libre-z', 'conductor-1', 'publicado',
            '2026-12-10T10:00:00+00:00', '2026-12-10',
            'lugar', 'Bell Ville', NULL, 'lugar', 'Villa María', NULL,
            4, 2, 0, 0, 0, '', '', '["efectivo"]', '[]',
            NULL, NULL, NULL, NULL, 'auto', NULL
        )"""
    )
    filtros = {
        "fecha": None, "desde": None, "hasta": None,
        "origen": None, "destino": None, "evento": None,
    }
    primera = repositorio.buscar_viajes(
        con, filtros, False, "2026-11-06", "2026-11-06T00:00:00+00:00",
        limite=1,
    )
    segunda = repositorio.buscar_viajes(
        con, filtros, False, "2026-11-06", "2026-11-06T00:00:00+00:00",
        cursor=(primera[0]["fecha_salida"], primera[0]["id"]), limite=1,
    )
    # La persistencia trae una fila adicional para detectar si existe otra página.
    assert [fila["id"] for fila in primera[:1]] == ["viaje-libre"]
    assert [fila["id"] for fila in primera[1:]] == ["viaje-libre-z"]
    assert [fila["id"] for fila in segunda] == ["viaje-libre-z"]
    con.close()


def test_cursor_de_busqueda_se_codifica_y_se_valida() -> None:
    from modulos.viajes.servicio_busqueda_viajes import (
        ErrorFiltrosViaje, _codificar_cursor, _decodificar_cursor,
    )

    original = {
        "fecha_salida": "2026-12-10T10:00:00+00:00",
        "id": "viaje-123",
    }
    cursor = _codificar_cursor(original)
    assert _decodificar_cursor(cursor) == (
        "2026-12-10T10:00:00+00:00", "viaje-123",
    )
    try:
        _decodificar_cursor("cursor-invalido")
    except ErrorFiltrosViaje as error:
        assert str(error) == "El cursor de búsqueda no es válido."
    else:
        raise AssertionError("Se aceptó un cursor inválido.")


def test_fachada_historica_reexporta_busqueda_canonica() -> None:
    assert compatibilidad_repositorio.buscar_viajes is repositorio.buscar_viajes
    assert compatibilidad_repositorio.obtener_ids_viajes_conductor is repositorio.obtener_ids_viajes_conductor



def test_filtro_fecha_local_puede_usar_indice_de_expresion() -> None:
    con = _conexion_busqueda()
    plan = con.execute(
        """EXPLAIN QUERY PLAN
           SELECT id FROM viajes INDEXED BY idx_viajes_publicados_fecha_local
           WHERE estado = 'publicado'
             AND substr(coalesce(fecha_salida_local, fecha_salida), 1, 10) >= ?
        """,
        ("2026-12-01",),
    ).fetchall()
    assert any(
        "idx_viajes_publicados_fecha_local" in str(fila["detail"])
        for fila in plan
    )
    con.close()



def test_busqueda_publica_puede_usar_indice_parcial_de_viajes_disponibles() -> None:
    con = _conexion_busqueda()
    plan = con.execute(
        """EXPLAIN QUERY PLAN
           SELECT id FROM viajes INDEXED BY idx_viajes_publicados_disponibles_fecha
           WHERE estado = 'publicado'
             AND asientos_disponibles > 0
             AND fecha_salida >= ?
           ORDER BY fecha_salida ASC, id ASC
           LIMIT 50""",
        ("2026-12-01T00:00:00+00:00",),
    ).fetchall()
    assert any(
        "idx_viajes_publicados_disponibles_fecha" in str(fila["detail"])
        for fila in plan
    )
    con.close()


def test_calificaciones_de_conductor_pueden_leerse_desde_indice_cubierto() -> None:
    con = _conexion_busqueda()
    plan = con.execute(
        """EXPLAIN QUERY PLAN
           SELECT AVG(puntaje), COUNT(*)
           FROM calificaciones
           WHERE destinatario_id = ? AND rol_destinatario = 'conductor'""",
        ("conductor-1",),
    ).fetchall()
    assert any(
        "idx_calificaciones_destinatario_puntaje" in str(fila["detail"])
        and "COVERING INDEX" in str(fila["detail"])
        for fila in plan
    )
    con.close()


def test_cursor_keyset_usa_comparacion_compuesta_y_indice_ordenado() -> None:
    from modulos.viajes.persistencia.busqueda_viajes import _agregar_cursor

    sql, parametros = _agregar_cursor(
        "SELECT v.id FROM viajes v WHERE v.estado = 'publicado' AND v.asientos_disponibles > 0",
        [],
        ("2026-12-10T10:00:00+00:00", "viaje-libre"),
    )
    assert "(v.fecha_salida, v.id) > (?, ?)" in sql
    assert parametros == ["2026-12-10T10:00:00+00:00", "viaje-libre"]
    assert " OR " not in sql

    con = _conexion_busqueda()
    plan = con.execute(
        """EXPLAIN QUERY PLAN
           SELECT id FROM viajes INDEXED BY idx_viajes_publicados_disponibles_fecha
           WHERE estado = 'publicado'
             AND asientos_disponibles > 0
             AND fecha_salida >= ?
             AND (fecha_salida, id) > (?, ?)
           ORDER BY fecha_salida ASC, id ASC
           LIMIT 50""",
        (
            "2026-12-01T00:00:00+00:00",
            "2026-12-10T10:00:00+00:00",
            "viaje-libre",
        ),
    ).fetchall()
    detalle = " ".join(str(fila["detail"]) for fila in plan)
    assert "idx_viajes_publicados_disponibles_fecha" in detalle
    assert "TEMP B-TREE FOR ORDER BY" not in detalle.upper()
    con.close()


def test_pagina_siguiente_usa_el_mayor_limite_entre_ahora_y_cursor() -> None:
    from modulos.viajes.persistencia.busqueda_viajes import (
        SQL_BUSQUEDA_VIAJES, _aplicar_filtros,
    )

    filtros = {
        "fecha": None, "desde": None, "hasta": None,
        "origen": None, "destino": None, "evento": None,
    }
    sql, parametros = _aplicar_filtros(
        SQL_BUSQUEDA_VIAJES,
        ["2026-12-01", "2026-12-01T10:00:00.000000Z"],
        filtros, False,
        ("2026-12-10T10:00:00.000000Z", "viaje-10"),
        50,
    )
    assert parametros[:2] == [
        "2026-12-01", "2026-12-10T10:00:00.000000Z",
    ]
    assert "(v.fecha_salida, v.id) > (?, ?)" in sql

    _, parametros_anteriores = _aplicar_filtros(
        SQL_BUSQUEDA_VIAJES,
        ["2026-12-01", "2026-12-10T10:00:00.000000Z"],
        filtros, False,
        ("2026-12-05T10:00:00.000000Z", "viaje-05"),
        50,
    )
    assert parametros_anteriores[:2] == [
        "2026-12-01", "2026-12-10T10:00:00.000000Z",
    ]


def test_cursor_rechaza_timestamps_sin_zona_y_payloads_excesivos() -> None:
    import base64
    import json
    from modulos.viajes.servicio_busqueda_viajes import (
        ErrorFiltrosViaje, _decodificar_cursor,
    )

    cursor_sin_zona = base64.urlsafe_b64encode(
        json.dumps({
            "fecha_salida": "2026-12-10T10:00:00",
            "id": "viaje-123",
        }).encode("utf-8")
    ).decode("ascii").rstrip("=")

    for cursor in (cursor_sin_zona, "A" * 513, "no válido"):
        try:
            _decodificar_cursor(cursor)
        except ErrorFiltrosViaje:
            continue
        raise AssertionError("Se aceptó un cursor inválido.")


def test_detalles_incluyen_viajes_publicos_completos_propios_o_reservados():
    from modulos.viajes.persistencia.viajes import (
        listar_viajes_visibles_para_usuario,
    )

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY, conductor_id TEXT NOT NULL, estado TEXT NOT NULL,
            origen_evento_id TEXT, destino_evento_id TEXT
        );
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY, viaje_id TEXT NOT NULL, pasajero_id TEXT NOT NULL,
            estado TEXT NOT NULL DEFAULT 'aceptada'
        );
        CREATE TABLE eventos (
            id TEXT PRIMARY KEY, creador_id TEXT NOT NULL,
            estado_moderacion TEXT NOT NULL
        );
        INSERT INTO viajes (id, conductor_id, estado) VALUES
            ('publicado', 'conductor-2', 'publicado'),
            ('completo', 'conductor-5', 'completo'),
            ('propio', 'usuario-1', 'borrador'),
            ('reservado', 'conductor-3', 'finalizado'),
            ('privado', 'conductor-4', 'borrador');
        INSERT INTO eventos VALUES
            ('pendiente-propio', 'usuario-1', 'pendiente'),
            ('pendiente-ajeno', 'otro-creador', 'pendiente'),
            ('rechazado', 'usuario-1', 'rechazado'),
            ('aprobado', 'otro-creador', 'aprobado');
        INSERT INTO viajes (id, conductor_id, estado, origen_evento_id) VALUES
            ('viaje-pendiente-propio', 'conductor-6', 'publicado', 'pendiente-propio'),
            ('viaje-pendiente-ajeno', 'conductor-7', 'publicado', 'pendiente-ajeno'),
            ('viaje-rechazado', 'conductor-8', 'publicado', 'rechazado'),
            ('viaje-evento-aprobado', 'conductor-9', 'publicado', 'aprobado');
        INSERT INTO solicitudes_reserva (id, viaje_id, pasajero_id) VALUES
            ('solicitud-1', 'reservado', 'usuario-1');
        """
    )

    ids = [
        "publicado", "completo", "propio", "reservado", "privado",
        "viaje-pendiente-propio", "viaje-pendiente-ajeno", "viaje-rechazado",
        "viaje-evento-aprobado", "inexistente",
    ]
    visibles = listar_viajes_visibles_para_usuario(con, "usuario-1", ids)
    assert visibles == [
        "completo", "propio", "publicado", "reservado",
        "viaje-evento-aprobado", "viaje-pendiente-propio",
    ]
    visibles_otro = listar_viajes_visibles_para_usuario(con, "usuario-2", ids)
    assert visibles_otro == ["completo", "publicado", "viaje-evento-aprobado"]
    assert listar_viajes_visibles_para_usuario(con, "usuario-1", []) == []
    con.close()
def test_consultar_lote_filtra_antes_de_presentar_fotos(monkeypatch):
    from contextlib import contextmanager
    from modulos.viajes.casos_uso import busqueda_viajes as casos

    con = object()
    presentados = []
    conexion_activa = {"valor": False}
    detalles = {
        "publicado": {
            "id": "publicado",
            "conductor_foto": "perfiles/1/avatar/a.jpg",
            "vehiculo_patente": "AA123BB",
        },
        "propio": {
            "id": "propio",
            "conductor_foto": "perfiles/1/avatar/b.jpg",
            "vehiculo_patente": "CC456DD",
        },
        "privado": {
            "id": "privado",
            "conductor_foto": "perfiles/2/avatar/c.jpg",
            "vehiculo_patente": "EE789FF",
        },
    }
    ids_consultados = []

    @contextmanager
    def abrir():
        conexion_activa["valor"] = True
        try:
            yield con
        finally:
            conexion_activa["valor"] = False

    monkeypatch.setattr(casos, "conexion", abrir)
    def obtener_detalles(_con, ids):
        ids_consultados.extend(ids)
        return {viaje_id: detalles[viaje_id] for viaje_id in ids if viaje_id in detalles}

    monkeypatch.setattr(casos, "obtener_viajes", obtener_detalles)
    def obtener_permisos(_con, _usuario, ids):
        assert ids == ["publicado", "propio", "privado"]
        return {"publicado": False, "propio": True}

    monkeypatch.setattr(casos, "obtener_permisos_detalle_viajes", obtener_permisos)

    def presentar_lote(viajes):
        assert conexion_activa["valor"] is False
        presentados.extend(viaje["id"] for viaje in viajes)
        return [
            {**viaje, "conductor_foto": "https://storage.example/signed/" + viaje["id"]}
            for viaje in viajes
        ]

    monkeypatch.setattr(casos, "presentar_fotos_viajes", presentar_lote)

    resultado = casos.consultar_viajes(
        ["publicado", "propio", "privado"], usuario_id="usuario-1",
    )

    assert ids_consultados == ["publicado", "propio"]
    assert list(resultado) == ["publicado", "propio"]
    assert presentados == ["publicado", "propio"]
    assert "privado" not in resultado
    assert resultado["propio"]["conductor_foto"] == (
        "https://storage.example/signed/propio"
    )
    assert "vehiculo_patente" not in resultado["publicado"]
    assert resultado["propio"]["vehiculo_patente"] == "CC456DD"


def test_autorizacion_por_reserva_usa_indice_compuesto():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY,
            conductor_id TEXT NOT NULL,
            estado TEXT NOT NULL,
            origen_evento_id TEXT,
            destino_evento_id TEXT
        );
        CREATE TABLE eventos (
            id TEXT PRIMARY KEY, creador_id TEXT NOT NULL,
            estado_moderacion TEXT NOT NULL
        );
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY,
            viaje_id TEXT NOT NULL,
            pasajero_id TEXT NOT NULL
        );
        CREATE INDEX idx_reservas_viaje_pasajero
            ON solicitudes_reserva (viaje_id, pasajero_id);
        """
    )
    viajes = [
        (f"viaje-{indice}", f"conductor-{indice}", "borrador")
        for indice in range(500)
    ]
    reservas = [
        (f"solicitud-{viaje}-{pasajero}", f"viaje-{viaje}", f"pasajero-{pasajero}")
        for viaje in range(500)
        for pasajero in range(10)
    ]
    con.executemany(
        "INSERT INTO viajes (id, conductor_id, estado) VALUES (?, ?, ?)", viajes,
    )
    con.executemany("INSERT INTO solicitudes_reserva VALUES (?, ?, ?)", reservas)
    con.execute("ANALYZE")

    plan = con.execute(
        """EXPLAIN QUERY PLAN
           SELECT v.id
           FROM viajes v
           WHERE v.id IN (?, ?, ?)
             AND (
                 v.estado = 'publicado'
                 OR v.conductor_id = ?
                 OR EXISTS (
                     SELECT 1
                     FROM solicitudes_reserva s
                     WHERE s.viaje_id = v.id
                       AND s.pasajero_id = ?
                 )
             )
           ORDER BY v.id""",
        ("viaje-1", "viaje-2", "viaje-3", "usuario-1", "usuario-1"),
    ).fetchall()
    detalle = " ".join(str(fila["detail"]) for fila in plan)
    assert "idx_reservas_viaje_pasajero" in detalle
    assert "COVERING INDEX" in detalle
    con.close()


def test_patente_solo_visible_para_conductor_o_reserva_aceptada():
    from modulos.viajes.persistencia.viajes import (
        obtener_permisos_detalle_viajes,
    )

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY,
            conductor_id TEXT NOT NULL,
            estado TEXT NOT NULL,
            origen_evento_id TEXT,
            destino_evento_id TEXT
        );
        CREATE TABLE eventos (
            id TEXT PRIMARY KEY, creador_id TEXT NOT NULL,
            estado_moderacion TEXT NOT NULL
        );
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY,
            viaje_id TEXT NOT NULL,
            pasajero_id TEXT NOT NULL,
            estado TEXT NOT NULL,
            creado TEXT NOT NULL
        );
        CREATE INDEX idx_reservas_viaje_estado
            ON solicitudes_reserva (viaje_id, estado, creado);
        INSERT INTO viajes (id, conductor_id, estado) VALUES
            ('viaje-propio', 'usuario-1', 'publicado'),
            ('viaje-aceptado', 'conductor-2', 'publicado'),
            ('viaje-pendiente', 'conductor-3', 'publicado'),
            ('viaje-rechazado', 'conductor-4', 'publicado');
        INSERT INTO solicitudes_reserva VALUES
            ('s-aceptada', 'viaje-aceptado', 'usuario-1', 'aceptada', '2026-11-24'),
            ('s-pendiente', 'viaje-pendiente', 'usuario-1', 'pendiente', '2026-11-24'),
            ('s-rechazada', 'viaje-rechazado', 'usuario-1', 'rechazada', '2026-11-24');
        """
    )

    permisos = obtener_permisos_detalle_viajes(
        con, "usuario-1",
        ["viaje-propio", "viaje-aceptado", "viaje-pendiente", "viaje-rechazado"],
    )

    assert permisos == {
        "viaje-aceptado": True,
        "viaje-pendiente": False,
        "viaje-propio": True,
        "viaje-rechazado": False,
    }
    assert obtener_permisos_detalle_viajes(
        con, "usuario-2", ["viaje-pendiente", "viaje-rechazado"],
    ) == {
        "viaje-pendiente": False,
        "viaje-rechazado": False,
    }

    plan = con.execute(
        """EXPLAIN QUERY PLAN
           SELECT 1 FROM solicitudes_reserva INDEXED BY idx_reservas_viaje_estado
           WHERE viaje_id = ? AND pasajero_id = ? AND estado = 'aceptada'""",
        ("viaje-aceptado", "usuario-1"),
    ).fetchall()
    detalle = " ".join(str(fila["detail"]) for fila in plan)
    assert "idx_reservas_viaje_estado" in detalle
    con.close()


def test_detalle_individual_no_firma_fotos_antes_de_autorizar(monkeypatch):
    from contextlib import contextmanager
    import pytest
    from fastapi import HTTPException
    from modulos.viajes import consultas_viajes as consultas

    @contextmanager
    def abrir():
        yield object()

    monkeypatch.setattr(consultas, "conexion", abrir)
    monkeypatch.setattr(
        consultas, "obtener_viaje",
        lambda _con, viaje_id: {
            "id": viaje_id,
            "conductor_foto": "perfiles/privado/avatar/foto.jpg",
            "vehiculo_patente": "AA123BB",
        },
    )
    presentadas = []
    monkeypatch.setattr(
        consultas, "presentar_fotos_viaje",
        lambda viaje: presentadas.append(viaje["id"]) or viaje,
    )
    monkeypatch.setattr(
        consultas, "obtener_permisos_detalle_viajes",
        lambda _con, _usuario, _ids: {},
    )

    with pytest.raises(HTTPException) as error:
        consultas.consultar_viaje("viaje-privado", usuario_id="usuario-ajeno")

    assert error.value.status_code == 404
    assert presentadas == []

    monkeypatch.setattr(
        consultas, "obtener_permisos_detalle_viajes",
        lambda _con, _usuario, ids: {viaje_id: True for viaje_id in ids},
    )
    resultado = consultas.consultar_viaje(
        "viaje-propio", usuario_id="conductor-propietario",
    )
    assert resultado["id"] == "viaje-propio"
    assert resultado["vehiculo_patente"] == "AA123BB"

    monkeypatch.setattr(
        consultas, "obtener_permisos_detalle_viajes",
        lambda _con, _usuario, ids: {viaje_id: False for viaje_id in ids},
    )
    resultado_publico = consultas.consultar_viaje(
        "viaje-publico", usuario_id="pasajero-con-reserva-pendiente",
    )
    assert resultado_publico["id"] == "viaje-publico"
    assert "vehiculo_patente" not in resultado_publico
    assert presentadas == ["viaje-propio", "viaje-publico"]


def test_presentar_fotos_viajes_firma_rutas_unicas_en_una_operacion():
    from modulos.viajes.presentadores import presentar_fotos_viajes

    llamados = []
    rutas = {
        "perfiles/usuario/avatar/foto.jpg":
            "https://storage.example/signed/avatar",
        "vehiculos/usuario/principal/auto.jpg":
            "https://storage.example/signed/auto",
    }

    def presentar_lote(claves):
        llamados.append(claves)
        return {clave: rutas[clave] for clave in claves if clave in rutas}

    viajes = [
        {
            "id": "v1",
            "conductor_foto": "perfiles/usuario/avatar/foto.jpg",
            "vehiculo_foto": "vehiculos/usuario/principal/auto.jpg",
        },
        {
            "id": "v2",
            "conductor_foto": "perfiles/usuario/avatar/foto.jpg",
            "vehiculo_foto": "https://oauth.example/avatar.jpg",
        },
    ]

    resultado = presentar_fotos_viajes(viajes, presentar_imagenes=presentar_lote)

    assert len(llamados) == 1
    assert llamados[0] == [
        "perfiles/usuario/avatar/foto.jpg",
        "vehiculos/usuario/principal/auto.jpg",
        "https://oauth.example/avatar.jpg",
    ]
    assert resultado[0]["conductor_foto"] == rutas["perfiles/usuario/avatar/foto.jpg"]
    assert resultado[0]["vehiculo_foto"] == rutas["vehiculos/usuario/principal/auto.jpg"]
    assert resultado[1]["conductor_foto"] == rutas["perfiles/usuario/avatar/foto.jpg"]
    assert resultado[1]["vehiculo_foto"] == "https://oauth.example/avatar.jpg"
    assert viajes[0]["conductor_foto"] == "perfiles/usuario/avatar/foto.jpg"


def test_gestor_busqueda_firma_fotos_una_vez_y_fuera_de_la_transaccion():
    from contextlib import contextmanager
    from modulos.viajes.casos_uso.busqueda_viajes import GestorBusquedaViajes

    con = _conexion_busqueda()
    con.execute(
        "UPDATE usuarios SET foto = ? WHERE google_id = ?",
        ("perfiles/conductor/avatar/foto.jpg", "conductor-1"),
    )
    con.execute(
        "UPDATE perfiles_conductor SET foto_vehiculo = ? WHERE usuario_id = ?",
        ("vehiculos/conductor/principal/auto.jpg", "conductor-1"),
    )
    en_transaccion = {"activa": False}
    llamadas = []

    @contextmanager
    def abrir():
        en_transaccion["activa"] = True
        try:
            yield con
        finally:
            en_transaccion["activa"] = False

    def presentar_lote(claves):
        assert en_transaccion["activa"] is False
        llamadas.append(claves)
        return {clave: "https://storage.example/signed/" + clave for clave in claves}

    gestor = GestorBusquedaViajes(
        abrir_conexion=abrir,
        repositorio_busqueda=repositorio,
        reloj=lambda: "2026-11-24T12:00:00+00:00",
        presentar_imagenes=presentar_lote,
    )
    resultado = gestor.ejecutar(
        fecha=None, desde=None, hasta=None,
        origen=None, destino=None, evento=None,
        incluir_completos=False, limite=10,
    )

    assert len(resultado["viajes"]) == 1
    assert "vehiculo_patente" not in resultado["viajes"][0]
    assert len(llamadas) == 1
    assert llamadas[0] == [
        "perfiles/conductor/avatar/foto.jpg",
        "vehiculos/conductor/principal/auto.jpg",
    ]
    assert resultado["viajes"][0]["conductor_foto"].startswith(
        "https://storage.example/signed/"
    )
    con.close()


def test_mis_viajes_presenta_fotos_en_lote_fuera_de_la_conexion(monkeypatch):
    from contextlib import contextmanager
    from modulos.viajes.casos_uso import busqueda_viajes as casos

    con = object()
    conexion_abierta = {"activa": False}
    presentados = []
    consultas = []

    @contextmanager
    def abrir():
        conexion_abierta["activa"] = True
        try:
            yield con
        finally:
            conexion_abierta["activa"] = False

    class Repositorio:
        def obtener_ids_viajes_conductor(self, _con, _usuario):
            return [{"id": f"v{indice}"} for indice in range(120)]

    def obtener_lote(_con, ids):
        consultas.append(len(ids))
        return {
            viaje_id: {
                "id": viaje_id,
                "conductor_foto": f"perfiles/{viaje_id}/avatar/a.jpg",
            }
            for viaje_id in ids
        }

    monkeypatch.setattr(casos, "obtener_viajes", obtener_lote)

    def presentar_lote(viajes):
        assert conexion_abierta["activa"] is False
        presentados.extend(viaje["id"] for viaje in viajes)
        return [
            {**viaje, "conductor_foto": "https://storage.example/" + viaje["id"]}
            for viaje in viajes
        ]

    monkeypatch.setattr(casos, "presentar_fotos_viajes", presentar_lote)
    gestor = casos.GestorViajesDelConductor(
        abrir_conexion=abrir,
        repositorio_busqueda=Repositorio(),
        autorizar_rol=lambda *_: None,
    )

    resultado = gestor.ejecutar({"google_id": "conductor-1"})

    assert consultas == [100, 20]
    assert presentados == [f"v{indice}" for indice in range(120)]
    assert [viaje["id"] for viaje in resultado["viajes"]] == [
        f"v{indice}" for indice in range(120)
    ]
    assert resultado["viajes"][0]["conductor_foto"] == "https://storage.example/v0"
    assert resultado["viajes"][-1]["conductor_foto"] == "https://storage.example/v119"

def test_cursor_busqueda_queda_vinculado_a_filtros_y_version_de_orden():
    import pytest
    from modulos.viajes.casos_uso.busqueda_viajes import (
        ErrorFiltrosViaje,
        _codificar_cursor,
        _decodificar_cursor,
        _huella_contexto_busqueda,
    )

    filtros = {
        "fecha": None,
        "desde": "2026-12-10",
        "hasta": "2026-12-20",
        "origen": "leones",
        "destino": "villa maria",
        "evento": None,
        "asientos_minimos": 2,
        "franja_horaria": "manana",
        "tipo_vehiculo": "auto",
        "acepta_mascotas": True,
        "acepta_paquetes": False,
    }
    fila = {
        "fecha_salida": "2026-12-12T10:00:00+00:00",
        "id": "viaje-123",
    }
    huella = _huella_contexto_busqueda(filtros, incluir_completos=False)
    cursor = _codificar_cursor(fila, huella)

    assert _decodificar_cursor(cursor, huella) == (
        "2026-12-12T10:00:00+00:00", "viaje-123",
    )

    filtros_modificados = {**filtros, "origen": "cordoba"}
    huella_modificada = _huella_contexto_busqueda(
        filtros_modificados, incluir_completos=False,
    )
    huella_completos = _huella_contexto_busqueda(
        filtros, incluir_completos=True,
    )
    filtros_operativos_modificados = {**filtros, "asientos_minimos": 3}
    huella_operativa_modificada = _huella_contexto_busqueda(
        filtros_operativos_modificados, incluir_completos=False,
    )
    for contexto in (huella_modificada, huella_completos, huella_operativa_modificada):
        with pytest.raises(ErrorFiltrosViaje):
            _decodificar_cursor(cursor, contexto)

    # Los cursores anteriores, sin versión ni contexto, no se reutilizan
    # silenciosamente en una búsqueda nueva.
    cursor_legacy = _codificar_cursor(fila)
    with pytest.raises(ErrorFiltrosViaje):
        _decodificar_cursor(cursor_legacy, huella)


def test_detalle_de_viaje_usa_version_snapshot_y_no_la_ficha_actual():
    from modulos.viajes.persistencia.viajes import obtener_detalle_viaje

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY,
            conductor_id TEXT NOT NULL,
            estado TEXT NOT NULL,
            origen_evento_id TEXT,
            destino_evento_id TEXT,
            vehiculo_marca_modelo_snapshot TEXT,
            vehiculo_version_snapshot TEXT,
            vehiculo_anio_snapshot INTEGER,
            vehiculo_patente_snapshot TEXT,
            vehiculo_color_snapshot TEXT,
            vehiculo_foto_snapshot TEXT
        );
        CREATE TABLE usuarios (google_id TEXT, nombre TEXT, foto TEXT);
        CREATE TABLE perfiles_conductor (
            usuario_id TEXT, marca_modelo TEXT, version TEXT, anio INTEGER,
            patente TEXT, color TEXT, foto_vehiculo TEXT
        );
        CREATE TABLE eventos (id TEXT, nombre TEXT, icono TEXT);
        CREATE TABLE licencias_conducir (
            usuario_id TEXT, estado TEXT, nombre_completo TEXT, vencimiento TEXT
        );
        CREATE TABLE calificaciones (
            destinatario_id TEXT, rol_destinatario TEXT, puntaje INTEGER
        );
        INSERT INTO usuarios VALUES ('conductor-1', 'Ana', NULL);
        INSERT INTO perfiles_conductor VALUES (
            'conductor-1', 'Toyota Corolla', 'XLE', 2022, 'AA123BB', 'Blanco', NULL
        );
        INSERT INTO viajes (
            id, conductor_id, estado, vehiculo_marca_modelo_snapshot,
            vehiculo_version_snapshot, vehiculo_anio_snapshot,
            vehiculo_patente_snapshot, vehiculo_color_snapshot, vehiculo_foto_snapshot
        ) VALUES (
            'viaje-1', 'conductor-1', 'publicado', 'Toyota Corolla',
            'XEI Pack', 2022, 'AA123BB', 'Blanco', NULL
        );
        INSERT INTO viajes (
            id, conductor_id, estado, vehiculo_marca_modelo_snapshot,
            vehiculo_version_snapshot
        ) VALUES (
            'viaje-legado', 'conductor-1', 'publicado', 'Toyota Corolla', NULL
        );
        """
    )

    detalle = obtener_detalle_viaje(con, "viaje-1", "2099-12-31")
    legado = obtener_detalle_viaje(con, "viaje-legado", "2099-12-31")

    assert detalle["vehiculo_version"] == "XEI Pack"
    # Los viajes anteriores no heredan la variante actual del perfil.
    assert legado["vehiculo_version"] is None

    con.execute(
        "UPDATE perfiles_conductor SET version = 'Limited' WHERE usuario_id = ?",
        ("conductor-1",),
    )
    detalle_despues = obtener_detalle_viaje(con, "viaje-1", "2099-12-31")
    assert detalle_despues["vehiculo_version"] == "XEI Pack"
    con.close()



@pytest.mark.parametrize(
    ("franja", "incluidos", "excluidos"),
    [
        ("manana", {"manana-inicio", "manana-fin"}, {"manana-antes", "manana-despues"}),
        ("tarde", {"tarde-inicio", "tarde-fin"}, {"tarde-antes", "tarde-despues"}),
        ("noche", {"noche-inicio", "noche-fin"}, {"noche-antes", "noche-despues"}),
    ],
)
def test_franjas_horarias_usan_hora_local_de_argentina(
    franja: str, incluidos: set[str], excluidos: set[str],
) -> None:
    con = sqlite3.connect(":memory:")
    con.execute(
        "CREATE TABLE viajes (id TEXT, fecha_salida TEXT, asientos_disponibles INTEGER, "
        "tipo_vehiculo TEXT, acepta_mascotas INTEGER, acepta_paquetes INTEGER)"
    )
    filas_por_franja = {
        "manana": [
            ("antes", "2026-12-12T10:59:00+00:00"),
            ("inicio", "2026-12-12T11:00:00+00:00"),
            ("fin", "2026-12-12T17:59:00+00:00"),
            ("despues", "2026-12-12T18:00:00+00:00"),
        ],
        "tarde": [
            ("antes", "2026-12-12T17:59:00+00:00"),
            ("inicio", "2026-12-12T18:00:00+00:00"),
            ("fin", "2026-12-13T00:59:00+00:00"),
            ("despues", "2026-12-13T01:00:00+00:00"),
        ],
        "noche": [
            ("antes", "2026-12-13T00:59:00+00:00"),
            ("inicio", "2026-12-13T01:00:00+00:00"),
            ("fin", "2026-12-13T10:59:00+00:00"),
            ("despues", "2026-12-13T11:00:00+00:00"),
        ],
    }
    filas = [(f"{franja}-{nombre}", fecha) for nombre, fecha in filas_por_franja[franja]]
    con.executemany(
        "INSERT INTO viajes (id, fecha_salida) VALUES (?, ?)",
        filas,
    )
    consulta, parametros = repositorio._agregar_filtros_operativos(
        "SELECT v.id FROM viajes v WHERE 1 = 1", [], {"franja_horaria": franja},
    )
    obtenidos = {fila[0] for fila in con.execute(consulta, parametros).fetchall()}
    assert obtenidos == incluidos
    assert obtenidos.isdisjoint(excluidos)
    con.close()


def test_busqueda_acepta_origen_y_destino_en_paradas_solo_en_orden_del_recorrido() -> None:
    con = _conexion_busqueda()
    con.executemany(
        "INSERT INTO paradas_viaje (id, viaje_id, orden, nombre) VALUES (?, ?, ?, ?)",
        [
            ("p1", "viaje-libre", 1, "Marcos Juárez, Córdoba"),
            ("p2", "viaje-libre", 2, "Bell Ville, Córdoba"),
            ("p3", "viaje-libre", 3, "Villa María, Córdoba"),
            ("p4", "viaje-completo", 1, "Bell Ville, Córdoba"),
            ("p5", "viaje-completo", 2, "Marcos Juárez, Córdoba"),
        ],
    )
    filtros = {
        "fecha": None, "desde": None, "hasta": None,
        "origen": "marcos juárez", "destino": "bell ville", "evento": None,
    }
    resultado = repositorio.buscar_viajes(
        con, filtros, True, "2026-11-06", "2026-11-06T00:00:00+00:00",
    )
    assert [fila["id"] for fila in resultado] == ["viaje-libre"]

    invertidos = repositorio.buscar_viajes(
        con, {**filtros, "origen": "bell ville", "destino": "marcos juárez"},
        True, "2026-11-06", "2026-11-06T00:00:00+00:00",
    )
    assert [fila["id"] for fila in invertidos] == ["viaje-completo"]

    hasta_parada = repositorio.buscar_viajes(
        con, {**filtros, "destino": "bell ville"},
        True, "2026-11-06", "2026-11-06T00:00:00+00:00",
    )
    assert [fila["id"] for fila in hasta_parada] == ["viaje-libre"]
    con.close()


def test_listar_paradas_por_viajes_retorna_orden_de_recorrido() -> None:
    from modulos.viajes.persistencia.paradas import listar_por_viajes

    con = _conexion_busqueda()
    con.executemany(
        "INSERT INTO paradas_viaje (id, viaje_id, orden, nombre) VALUES (?, ?, ?, ?)",
        [
            ("parada-2", "viaje-libre", 2, "Bell Ville, Córdoba"),
            ("parada-1", "viaje-libre", 1, "Marcos Juárez, Córdoba"),
        ],
    )

    resultado = listar_por_viajes(con, ["viaje-libre", "viaje-no-existe"])
    assert resultado == {
        "viaje-libre": ["Marcos Juárez, Córdoba", "Bell Ville, Córdoba"],
        "viaje-no-existe": [],
    }
    con.close()
