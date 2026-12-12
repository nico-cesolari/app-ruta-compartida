# Archivo: backend/test_marcas_demo_produccion.py
"""Las marcas internas de datos demo solo se publican en desarrollo y tests."""

from __future__ import annotations

from modulos.pagos.persistencia.paquetes import _presentar_paquete
from modulos.viajes.casos_uso.eventos import _presentar_evento
from modulos.viajes.casos_uso.busqueda_viajes import _presentar_viaje
from modulos.viajes.presentadores import presentar_solicitud
from modulos.viajes import consultas_viajes


def test_produccion_oculta_es_demo_en_todos_los_presentadores(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")

    solicitud = presentar_solicitud({
        "id": "reserva-1",
        "es_demo": 1,
        "asientos_ids": "[]",
        "pasajeros_json": "[]",
    })
    evento = _presentar_evento({"id": "evento-1", "es_demo": 1})
    paquete = _presentar_paquete({"id": "paquete-1", "es_demo": 1})
    viaje = _presentar_viaje(None, {
        "id": "viaje-1",
        "origen": "Leones",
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
        "metodos_pago": '["efectivo"]',
        "asientos_disponibles": 2,
        "es_demo": 1,
    })

    assert "es_demo" not in solicitud
    assert "es_demo" not in evento
    assert "es_demo" not in paquete
    assert "es_demo" not in viaje


def test_desarrollo_y_tests_conservan_es_demo_para_filtrar_seeds(monkeypatch):
    monkeypatch.setenv("APP_ENV", "test")

    assert presentar_solicitud({
        "id": "reserva-1",
        "es_demo": 1,
        "asientos_ids": "[]",
        "pasajeros_json": "[]",
    })["es_demo"] == 1
    assert _presentar_evento({"id": "evento-1", "es_demo": 1})["es_demo"] == 1
    assert _presentar_paquete({"id": "paquete-1", "es_demo": 1})["es_demo"] == 1


def test_detalle_de_viaje_oculta_es_demo_en_produccion(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setattr(
        consultas_viajes,
        "obtener_detalle_viaje",
        lambda _con, _viaje_id, _fecha: {
            "id": "viaje-1",
            "origen": "Leones",
            "destino": "Villa María",
            "origen_evento_nombre": None,
            "destino_evento_nombre": None,
            "origen_latitud": None,
            "origen_longitud": None,
            "destino_latitud": None,
            "destino_longitud": None,
            "metodos_pago": '["efectivo"]',
            "acepta_paquetes": 0,
            "acepta_mascotas": 0,
            "acepta_bebes": 0,
            "layout_asientos": "[]",
            "asientos_totales": 4,
            "vehiculo_marca_modelo": "Sedán",
            "es_demo": 1,
        },
    )
    monkeypatch.setattr(consultas_viajes, "_adjuntar_estado_asientos", lambda *_args: None)

    resultado = consultas_viajes.obtener_viaje(object(), "viaje-1")

    assert "es_demo" not in resultado


def test_detalles_sql_de_viajes_usa_una_sola_consulta_por_lote():
    from modulos.viajes.persistencia.viajes import obtener_detalles_viajes

    class Cursor:
        def fetchall(self):
            return [{"id": "viaje-1"}, {"id": "viaje-2"}]

    class Conexion:
        def __init__(self):
            self.consultas = []

        def execute(self, sql, parametros):
            self.consultas.append((sql, parametros))
            return Cursor()

    con = Conexion()
    filas = obtener_detalles_viajes(con, ["viaje-1", "viaje-2", "viaje-1"], "2026-11-22")

    assert [fila["id"] for fila in filas] == ["viaje-1", "viaje-2"]
    assert len(con.consultas) == 1
    sql, parametros = con.consultas[0]
    assert "WHERE v.id IN (?, ?)" in sql
    assert parametros == ("2026-11-22", "viaje-1", "viaje-2")


def test_disponibilidad_de_asientos_se_calcula_con_una_consulta_para_el_lote(monkeypatch):
    from modulos.viajes.estado_asientos import ServicioEstadoAsientos, estados_asientos_lote

    class Cursor:
        def fetchall(self):
            return [
                {"id": "reserva-1", "viaje_id": "viaje-1", "cantidad_asientos": 1,
                 "estado": "aceptada", "asientos_ids": '["A1"]', "creado": "2026-11-01"},
                {"id": "reserva-2", "viaje_id": "viaje-2", "cantidad_asientos": 1,
                 "estado": "pendiente", "asientos_ids": '["B1"]', "creado": "2026-11-01"},
            ]

    class Conexion:
        def __init__(self):
            self.consultas = []

        def execute(self, sql, parametros):
            self.consultas.append((sql, parametros))
            return Cursor()

    recibidos = []

    def calcular(self):
        recibidos.append((self.viaje_id, self.filas_reservas))
        return {"asientos_disponibles": 2}

    monkeypatch.setattr(ServicioEstadoAsientos, "calcular", calcular)
    con = Conexion()
    resultado = estados_asientos_lote(con, [
        {
            "id": "viaje-1", "layout_asientos": "[]", "asientos_totales": 3,
            "asientos_no_disponibles": "[]", "asientos_ocupados_conductor": "[]",
            "vehiculo_marca_modelo": "Sedán",
        },
        {
            "id": "viaje-2", "layout_asientos": "[]", "asientos_totales": 3,
            "asientos_no_disponibles": "[]", "asientos_ocupados_conductor": "[]",
            "vehiculo_marca_modelo": "Sedán",
        },
    ])

    assert len(con.consultas) == 1
    assert "WHERE viaje_id IN (?, ?)" in con.consultas[0][0]
    assert con.consultas[0][1] == ("viaje-1", "viaje-2")
    assert [item[0] for item in recibidos] == ["viaje-1", "viaje-2"]
    assert len(recibidos[0][1]) == len(recibidos[1][1]) == 1
    assert resultado == {
        "viaje-1": {"asientos_disponibles": 2},
        "viaje-2": {"asientos_disponibles": 2},
    }
