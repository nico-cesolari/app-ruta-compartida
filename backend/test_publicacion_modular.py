# Archivo: backend/test_publicacion_modular.py
"""Pruebas de persistencia del caso de uso de publicación."""
from __future__ import annotations

import sqlite3
from types import SimpleNamespace

from compartido.moneda import registrar_adaptador
from modulos.viajes.casos_uso.publicacion import (
    ConflictoMonedaPublicacion,
    _datos_capacidad,
)

from modulos.viajes import repositorio_publicacion as compatibilidad_repositorio
from modulos.viajes.persistencia import publicacion as repositorio

ESQUEMA = """
CREATE TABLE perfiles_conductor (usuario_id TEXT, marca_modelo TEXT);
CREATE TABLE vehiculos_conductor (
    id TEXT, usuario_id TEXT, marca_modelo TEXT, estado TEXT,
    es_principal INTEGER, actualizado TEXT, creado TEXT
);
CREATE TABLE viajes (
    id TEXT PRIMARY KEY, conductor_id TEXT, fecha_salida TEXT, fecha_salida_local TEXT,
    origen_tipo TEXT, origen TEXT, origen_evento_id TEXT, destino_tipo TEXT, destino TEXT,
    destino_evento_id TEXT, asientos_totales INTEGER, asientos_disponibles INTEGER,
    precio_por_asiento REAL, precio_por_asiento_centavos INTEGER,
    moneda_precio_codigo TEXT NOT NULL DEFAULT 'ARS',
    descripcion TEXT, acepta_paquetes INTEGER, acepta_mascotas INTEGER,
    condiciones_mascotas TEXT, acepta_bebes INTEGER, condiciones_bebes TEXT,
    tipo_vehiculo TEXT, metodos_pago TEXT, estado TEXT, creado TEXT, origen_latitud REAL,
    origen_longitud REAL, destino_latitud REAL, destino_longitud REAL,
    vehiculo_id TEXT, vehiculo_marca_modelo_snapshot TEXT,
    vehiculo_anio_snapshot INTEGER, vehiculo_patente_snapshot TEXT,
    vehiculo_color_snapshot TEXT, vehiculo_foto_snapshot TEXT,
    vehiculo_version_snapshot TEXT, layout_asientos TEXT,
    asientos_no_disponibles TEXT, asientos_ocupados_conductor TEXT
);
CREATE TABLE paradas_viaje (
    id TEXT, viaje_id TEXT, conductor_id TEXT, orden INTEGER,
    nombre TEXT, estado TEXT, creado TEXT, actualizado TEXT
);
INSERT INTO perfiles_conductor VALUES ('conductor-1', 'Toyota Corolla');
"""


def _conexion() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(ESQUEMA)
    return con


def _datos_viaje() -> dict:
    return {
        "id": "viaje-1", "conductor_id": "conductor-1",
        "fecha_salida": "2026-12-10T10:00:00+00:00", "fecha_salida_local": "2026-12-10",
        "origen_tipo": "lugar", "origen": "Bell Ville", "origen_evento_id": None,
        "destino_tipo": "lugar", "destino": "Villa María", "destino_evento_id": None,
        "asientos_totales": 4, "asientos_disponibles": 4,
        "precio_por_asiento": 1500, "precio_por_asiento_centavos": 150000,
        "moneda_precio_codigo": "ARS",
        "descripcion": "Viaje de prueba", "acepta_paquetes": 0, "acepta_mascotas": 0,
        "condiciones_mascotas": "", "acepta_bebes": 0, "condiciones_bebes": "",
        "tipo_vehiculo": "auto", "metodos_pago": '["efectivo"]',
        "estado": "publicado", "creado": "2026-11-01",
        "origen_latitud": None, "origen_longitud": None,
        "destino_latitud": None, "destino_longitud": None,
    }


def _guardar_viaje_y_recursos(con: sqlite3.Connection) -> None:
    repositorio.insertar_viaje(con, _datos_viaje())
    repositorio.guardar_asientos_iniciales(
        con, "viaje-1", '[{"id":"front_right"}]', '["rear_left"]', 3, "publicado"
    )
    repositorio.insertar_paradas(con, [{
        "id": "parada-1", "viaje_id": "viaje-1", "conductor_id": "conductor-1",
        "orden": 1, "nombre": "Terminal", "creado": "2026-11-01", "actualizado": "2026-11-01",
    }])


def _verificar_viaje_y_paradas(con: sqlite3.Connection) -> None:
    viaje = con.execute(
        "SELECT estado, asientos_disponibles, layout_asientos, moneda_precio_codigo FROM viajes WHERE id = ?",
        ("viaje-1",),
    ).fetchone()
    paradas = con.execute(
        "SELECT nombre, orden, estado FROM paradas_viaje WHERE viaje_id = ?",
        ("viaje-1",),
    ).fetchall()
    assert viaje["estado"] == "publicado" and viaje["asientos_disponibles"] == 3
    assert viaje["moneda_precio_codigo"] == "ARS"
    assert viaje["layout_asientos"] == '[{"id":"front_right"}]'
    assert [(fila["nombre"], fila["orden"], fila["estado"]) for fila in paradas] == [
        ("Terminal", 1, "pendiente")
    ]


class AdaptadorTestSinDecimales:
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


def test_obtener_modelo_vehiculo_prioriza_principal_activo_y_conserva_fallback():
    con = _conexion()
    con.executemany(
        """INSERT INTO vehiculos_conductor
           (id, usuario_id, marca_modelo, estado, es_principal, actualizado, creado)
           VALUES (?, 'conductor-1', ?, ?, ?, ?, ?)""",
        [
            ("vehiculo-antiguo", "Toyota Corolla", "activo", 0, "2026-01-01", "2026-01-01"),
            ("vehiculo-principal", "Ford Focus", "activo", 1, "2026-02-01", "2026-02-01"),
            ("vehiculo-baja", "Honda Civic", "baja", 0, "2026-03-01", "2026-03-01"),
        ],
    )

    assert repositorio.obtener_modelo_vehiculo(con, "conductor-1") == "Ford Focus"

    con.execute("UPDATE vehiculos_conductor SET estado = 'baja' WHERE usuario_id = ?", ("conductor-1",))
    assert repositorio.obtener_modelo_vehiculo(con, "conductor-1") == "Toyota Corolla"
    con.close()


def test_publicacion_fija_moneda_y_unidades_menores_del_precio(monkeypatch) -> None:
    registrar_adaptador(AdaptadorTestSinDecimales())
    monkeypatch.setenv("MONEDA_CODIGO_ACTIVA", "TST")
    capacidad = _datos_capacidad(SimpleNamespace(
        asientos_totales=3, precio_por_asiento="1500.49",
        descripcion="Viaje de prueba", tipo_vehiculo="auto",
        metodos_pago=["efectivo"],
    ))

    assert capacidad["moneda_precio_codigo"] == "TST"
    assert capacidad["precio_por_asiento_centavos"] == 1500
    assert capacidad["precio_por_asiento"] == 1500.0

class AdaptadorPublicacionSinDecimales:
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


def test_capacidad_de_publicacion_guarda_moneda_activa_y_precision(monkeypatch) -> None:
    registrar_adaptador(AdaptadorPublicacionSinDecimales())
    monkeypatch.setenv("MONEDA_CODIGO_ACTIVA", "TST")
    datos = _datos_capacidad(SimpleNamespace(
        asientos_totales=2, precio_por_asiento="1250.4",
        descripcion="Viaje", tipo_vehiculo="auto", metodos_pago=["efectivo"],
    ))
    assert datos["moneda_precio_codigo"] == "TST"
    assert datos["precio_por_asiento_centavos"] == 1250
    assert datos["precio_por_asiento"] == 1250.0

class AdaptadorTestTresDecimales(AdaptadorTestSinDecimales):
    codigo = "TD3"
    nombre = "Moneda de prueba con tres decimales"
    simbolo = "T3$"
    decimales = 3


def test_esquema_publicacion_respeta_precision_del_adapter_activo(monkeypatch) -> None:
    import pytest
    from pydantic import ValidationError
    from modulos.viajes.modelos import ViajeBody

    registrar_adaptador(AdaptadorTestTresDecimales())
    monkeypatch.setenv("MONEDA_CODIGO_ACTIVA", "TD3")

    viaje = ViajeBody(
        fecha_salida="2026-12-10T10:00:00+00:00",
        asientos_totales=2,
        precio_por_asiento="123.456",
    )
    assert str(viaje.precio_por_asiento) == "123.456"

    with pytest.raises(ValidationError, match="admite hasta 3 decimales"):
        ViajeBody(
            fecha_salida="2026-12-10T10:00:00+00:00",
            asientos_totales=2,
            precio_por_asiento="123.4567",
        )


def test_insertar_viaje_guardar_layout_y_crear_paradas() -> None:
    con = _conexion()
    assert repositorio.obtener_modelo_vehiculo(con, "conductor-1") == "Toyota Corolla"
    _guardar_viaje_y_recursos(con)
    _verificar_viaje_y_paradas(con)
    con.close()



def test_fachada_historica_reexporta_persistencia_de_publicacion() -> None:
    assert compatibilidad_repositorio.insertar_viaje is repositorio.insertar_viaje
    assert compatibilidad_repositorio.guardar_asientos_iniciales is repositorio.guardar_asientos_iniciales
    assert compatibilidad_repositorio.insertar_paradas is repositorio.insertar_paradas


def test_publicacion_rechaza_moneda_obsoleta_del_cliente(monkeypatch) -> None:
    import pytest

    monkeypatch.delenv("MONEDA_CODIGO_ACTIVA", raising=False)
    with pytest.raises(ConflictoMonedaPublicacion, match="moneda habilitada cambió"):
        _datos_capacidad(SimpleNamespace(
            asientos_totales=2,
            precio_por_asiento="1250",
            descripcion="Viaje",
            tipo_vehiculo="auto",
            metodos_pago=["efectivo"],
            moneda_codigo="USD",
        ))


def test_publicacion_acepta_moneda_coincidente_del_cliente(monkeypatch) -> None:
    monkeypatch.delenv("MONEDA_CODIGO_ACTIVA", raising=False)
    datos = _datos_capacidad(SimpleNamespace(
        asientos_totales=2,
        precio_por_asiento="1250",
        descripcion="Viaje",
        tipo_vehiculo="auto",
        metodos_pago=["efectivo"],
        moneda_codigo="ARS",
    ))
    assert datos["moneda_precio_codigo"] == "ARS"


def test_insertar_viaje_conserva_version_snapshot_y_acepta_datos_anteriores():
    con = _conexion()

    datos_nuevo = _datos_viaje()
    datos_nuevo.update({
        "vehiculo_id": "vehiculo-1",
        "vehiculo_marca_modelo_snapshot": "Toyota Corolla",
        "vehiculo_version_snapshot": "XEI Pack",
    })
    repositorio.insertar_viaje(con, datos_nuevo)

    datos_anterior = _datos_viaje()
    datos_anterior["id"] = "viaje-legado"
    repositorio.insertar_viaje(con, datos_anterior)

    filas = {
        fila["id"]: fila["vehiculo_version_snapshot"]
        for fila in con.execute(
            "SELECT id, vehiculo_version_snapshot FROM viajes"
        ).fetchall()
    }
    assert filas["viaje-1"] == "XEI Pack"
    assert filas["viaje-legado"] is None
    con.close()


def test_gestor_publicacion_fija_la_version_del_vehiculo_en_el_snapshot(monkeypatch):
    from modulos.viajes.casos_uso import publicacion as caso

    body = SimpleNamespace(
        tipo_vehiculo="auto", vehiculo_id="vehiculo-1", paradas=[],
    )

    def copiar_body(update):
        actualizado = SimpleNamespace(**{**vars(body), **update})
        actualizado.model_copy = copiar_body
        return actualizado

    body.model_copy = copiar_body

    class Conexion:
        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

    class Repositorio:
        datos_guardados = None

        def insertar_viaje(self, _con, datos):
            self.datos_guardados = dict(datos)

        def insertar_paradas(self, _con, _paradas):
            return None

    vehiculo = {
        "id": "vehiculo-1",
        "marca_modelo": "Toyota Corolla",
        "version": "XEI Pack",
        "tipo_vehiculo": "auto",
        "anio": 2022,
        "patente": "AA123BB",
        "color": "Blanco",
        "foto_vehiculo": "vehiculos/conductor-1/corolla.jpg",
    }
    repositorio_fake = Repositorio()

    monkeypatch.setattr(caso, "_validar_publicacion", lambda _body: "2026-12-10T10:00:00Z")
    monkeypatch.setattr(
        caso, "obtener_vehiculo_activo_para_publicacion",
        lambda *_args: vehiculo,
    )
    monkeypatch.setattr(
        caso, "_resolver_extremos",
        lambda *_args: (("Bell Ville", None), ("Villa María", None)),
    )
    monkeypatch.setattr(
        caso, "_datos_viaje",
        lambda *_args: {"id": "viaje-1", "conductor_id": "conductor-1"},
    )
    monkeypatch.setattr(
        caso, "_preparar_asientos",
        lambda *_args: ([], [], 4, "publicado"),
    )
    monkeypatch.setattr(caso, "_guardar_asientos", lambda *_args: None)
    monkeypatch.setattr(caso, "_datos_paradas", lambda *_args: [])
    monkeypatch.setattr(caso, "registrar_actividad", lambda *_args: None)
    monkeypatch.setattr(caso, "obtener_viaje", lambda _con, viaje_id: {"id": viaje_id})

    eventos = []
    gestor = caso.GestorPublicacionViaje(
        abrir_conexion=Conexion,
        repositorio_publicacion=repositorio_fake,
        bloquear=lambda _con, recurso: eventos.append(("bloqueo", recurso)),
        autorizar_rol=lambda _con, usuario_id, rol: eventos.append(
            ("autorizacion", usuario_id, rol)
        ),
    )
    resultado = gestor.ejecutar(body, {"google_id": "conductor-1"})

    assert resultado == {"id": "viaje-1"}
    assert repositorio_fake.datos_guardados["vehiculo_id"] == "vehiculo-1"
    assert repositorio_fake.datos_guardados["vehiculo_version_snapshot"] == "XEI Pack"
    assert eventos[:2] == [
        ("bloqueo", "cuenta:conductor-1"),
        ("autorizacion", "conductor-1", "conductor"),
    ]
