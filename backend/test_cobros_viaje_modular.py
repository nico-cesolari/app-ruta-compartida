# Archivo: backend/test_cobros_viaje_modular.py
"""Pruebas de QR, idempotencia y conciliación de cobros por asiento."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager

import pytest

from modulos.pagos import servicio_cobros_viaje as servicio
from modulos.pagos.api import crear_router_cobro_viaje
from modulos.pagos.router_cobro_viaje import crear_router
from modulos.viajes.router_cobro_qr import crear_router as crear_router_compatibilidad
from modulos.pagos.persistencia import cobros_viaje as repositorio
from compartido.moneda import registrar_adaptador

ESQUEMA = """
CREATE TABLE viajes (
    id TEXT PRIMARY KEY, conductor_id TEXT, estado TEXT, origen TEXT, destino TEXT,
    precio_por_asiento REAL,
    precio_por_asiento_centavos INTEGER NOT NULL DEFAULT 0,
    moneda_precio_codigo TEXT NOT NULL DEFAULT 'ARS'
);
CREATE TABLE solicitudes_reserva (
    id TEXT PRIMARY KEY, viaje_id TEXT, pasajero_id TEXT,
    cantidad_asientos INTEGER, estado TEXT
);
CREATE TABLE confirmaciones_cobro (
    id TEXT PRIMARY KEY, viaje_id TEXT, solicitud_id TEXT, pasajero_id TEXT,
    conductor_id TEXT, asiento_numero INTEGER, importe REAL,
    importe_centavos INTEGER NOT NULL DEFAULT 0,
    moneda_codigo TEXT NOT NULL DEFAULT 'ARS', confirmado_en TEXT,
    UNIQUE(solicitud_id, asiento_numero)
);
CREATE TABLE metodos_pago (
    id TEXT, usuario_id TEXT, tipo TEXT, titular TEXT, principal INTEGER,
    creado INTEGER, creado_iso TEXT, finalidad TEXT, referencia TEXT
);
INSERT INTO viajes VALUES (
    'viaje-1', 'conductor-1', 'completo', 'Bell Ville', 'Villa María', 1500, 150000, 'ARS'
);
INSERT INTO solicitudes_reserva VALUES (
    'solicitud-1', 'viaje-1', 'pasajero-1', 2, 'aceptada'
);
"""


def _conexion() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(ESQUEMA)
    return con


def _parchear_servicio(monkeypatch, con) -> None:
    @contextmanager
    def abrir():
        yield con
    monkeypatch.setattr(servicio.db, "conexion", abrir)
    monkeypatch.setattr(servicio, "exigir_rol", lambda *args: None)


def _confirmar_dos_asientos(con, monkeypatch):
    _parchear_servicio(monkeypatch, con)
    principal = servicio.confirmar_cobro_pasajero(
        "viaje-1", "solicitud-1", {"google_id": "conductor-1"}
    )
    repetida = servicio.confirmar_cobro_pasajero(
        "viaje-1", "solicitud-1", {"google_id": "conductor-1"}
    )
    segunda = servicio.confirmar_cobro_pasajero(
        "viaje-1", "solicitud-1:asiento:2", {"google_id": "conductor-1"}
    )
    return principal, repetida, segunda


def test_confirmar_cobro_es_idempotente_por_asiento(monkeypatch) -> None:
    con = _conexion()
    principal, repetida, segunda = _confirmar_dos_asientos(con, monkeypatch)
    _verificar_confirmaciones(con, principal, repetida, segunda)
    con.close()


def test_listar_cobros_viaje_devuelve_un_registro_por_asiento(monkeypatch) -> None:
    con = _conexion()
    _confirmar_dos_asientos(con, monkeypatch)

    resultado = servicio.listar_cobros_viaje(
        "viaje-1", {"google_id": "conductor-1"},
    )

    assert resultado["viaje_id"] == "viaje-1"
    assert len(resultado["confirmaciones"]) == 2
    por_asiento = {
        fila["asiento_numero"]: fila
        for fila in resultado["confirmaciones"]
    }
    assert set(por_asiento) == {1, 2}
    assert all(fila["solicitud_id"] == "solicitud-1" for fila in por_asiento.values())
    assert all(fila["pasajero_id"] == "pasajero-1" for fila in por_asiento.values())
    assert all(fila["importe"] == 1500 for fila in por_asiento.values())
    assert all(fila["moneda_codigo"] == "ARS" for fila in por_asiento.values())
    assert all(fila["confirmado_en"] for fila in por_asiento.values())
    con.close()


def test_listar_detalles_cobros_lee_registros_legacy_sin_columnas_de_moneda() -> None:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute(
        """CREATE TABLE confirmaciones_cobro (
            id TEXT, viaje_id TEXT, solicitud_id TEXT, pasajero_id TEXT,
            asiento_numero INTEGER, importe REAL, confirmado_en TEXT
        )"""
    )
    con.execute(
        """INSERT INTO confirmaciones_cobro VALUES
           ('c1', 'viaje-1', 'solicitud-1', 'pasajero-1', 1, 1250, '2026-11-27')"""
    )

    filas = repositorio.listar_detalles_confirmaciones_viaje(con, "viaje-1")

    assert len(filas) == 1
    assert filas[0]["importe_centavos"] is None
    assert filas[0]["moneda_codigo"] == "ARS"
    assert filas[0]["importe"] == 1250
    con.close()


def test_listar_cobros_viaje_no_expone_un_viaje_ajeno(monkeypatch) -> None:
    con = _conexion()
    _parchear_servicio(monkeypatch, con)

    with pytest.raises(servicio.ErrorCobroViaje) as error:
        servicio.listar_cobros_viaje(
            "viaje-inexistente", {"google_id": "conductor-1"},
        )

    assert error.value.codigo == 404
    con.close()


def _verificar_confirmaciones(con, principal, repetida, segunda) -> None:
    assert principal["importe"] == 1500 and principal["repetido"] is False
    assert principal["moneda_codigo"] == "ARS"
    importe = con.execute(
        "SELECT importe_centavos FROM confirmaciones_cobro WHERE id = ?",
        (principal["id"],),
    ).fetchone()
    assert importe["importe_centavos"] == 150000
    assert con.execute(
        "SELECT moneda_codigo FROM confirmaciones_cobro WHERE id = ?",
        (principal["id"],),
    ).fetchone()[0] == "ARS"
    assert repetida["id"] == principal["id"] and repetida["repetido"] is True
    assert segunda["estado"] == "pagado"
    assert segunda["pasajero_id"] == "solicitud-1:asiento:2"
    filas = con.execute(
        "SELECT asiento_numero FROM confirmaciones_cobro ORDER BY asiento_numero"
    ).fetchall()
    assert [fila["asiento_numero"] for fila in filas] == [1, 2]

class AdaptadorPruebaSinDecimales:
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


def test_cobro_y_qr_conservan_moneda_historica_del_viaje(monkeypatch) -> None:
    registrar_adaptador(AdaptadorPruebaSinDecimales())
    monkeypatch.setenv("MONEDA_CODIGO_ACTIVA", "ARS")
    con = _conexion()
    con.execute(
        """UPDATE viajes SET precio_por_asiento = 1000,
           precio_por_asiento_centavos = 1000, moneda_precio_codigo = 'TST'
           WHERE id = 'viaje-1'"""
    )
    con.execute(
        """INSERT INTO metodos_pago
           (id, usuario_id, tipo, titular, principal, creado, finalidad, referencia)
           VALUES ('metodo-tst', 'conductor-1', 'mercadopago', 'Mercado Pago',
             1, 10, 'cobro', 'https://link.mercadopago.com.ar/ruta-compartida')"""
    )
    _parchear_servicio(monkeypatch, con)

    resultado = servicio.confirmar_cobro_pasajero(
        "viaje-1", "solicitud-1", {"google_id": "conductor-1"},
    )
    assert resultado["importe"] == 1000.0
    assert resultado["moneda_codigo"] == "TST"
    assert resultado["moneda_simbolo"] == "T$"
    assert resultado["moneda_decimales"] == 0
    confirmacion = con.execute(
        "SELECT importe_centavos, moneda_codigo FROM confirmaciones_cobro WHERE id = ?",
        (resultado["id"],),
    ).fetchone()
    assert tuple(confirmacion) == (1000, "TST")

    qr = servicio.generar_qr_cobro(
        "viaje-1", {"google_id": "conductor-1"},
    )
    assert qr["moneda_codigo"] == "TST"
    assert qr["moneda_simbolo"] == "T$"
    assert qr["moneda_decimales"] == 0
    repetido = servicio.confirmar_cobro_pasajero(
        "viaje-1", "solicitud-1",
        {"google_id": "conductor-1"},
    )
    assert repetido["id"] == resultado["id"]
    assert repetido["repetido"] is True
    assert repetido["moneda_codigo"] == "TST"

    libro = servicio.listar_cobros_viaje(
        "viaje-1", {"google_id": "conductor-1"},
    )
    assert len(libro["confirmaciones"]) == 1
    assert libro["confirmaciones"][0]["importe"] == 1000
    assert libro["confirmaciones"][0]["moneda_codigo"] == "TST"
    assert libro["confirmaciones"][0]["moneda_simbolo"] == "T$"
    assert libro["confirmaciones"][0]["moneda_decimales"] == 0
    con.close()

def test_rechazar_asiento_que_no_pertenece_a_la_reserva(monkeypatch) -> None:
    con = _conexion()
    _parchear_servicio(monkeypatch, con)
    with pytest.raises(servicio.ErrorCobroViaje) as error:
        servicio.confirmar_cobro_pasajero(
            "viaje-1", "solicitud-1:asiento:3", {"google_id": "conductor-1"}
        )
    assert error.value.codigo == 422
    con.close()


def test_no_confirmar_reserva_inexistente_ni_viaje_cancelado(monkeypatch) -> None:
    con = _conexion()
    _parchear_servicio(monkeypatch, con)
    with pytest.raises(servicio.ErrorCobroViaje) as reserva:
        servicio.confirmar_cobro_pasajero(
            "viaje-1", "otra-solicitud", {"google_id": "conductor-1"}
        )
    assert reserva.value.codigo == 404
    con.execute("UPDATE viajes SET estado = 'cancelado' WHERE id = 'viaje-1'")
    with pytest.raises(servicio.ErrorCobroViaje) as viaje:
        servicio.confirmar_cobro_pasajero(
            "viaje-1", "solicitud-1", {"google_id": "conductor-1"}
        )
    assert viaje.value.codigo == 409
    con.close()


def _guardar_metodo_y_confirmacion(con) -> None:
    con.execute(
        """INSERT INTO metodos_pago
           (id, usuario_id, tipo, titular, principal, creado, finalidad)
           VALUES ('metodo-1', 'conductor-1', 'mercadopago',
             'https://link.mercadopago.com.ar/ruta-compartida', 1, 10, 'cobro')"""
    )
    repositorio.insertar_confirmacion(con, {
        "id": "c1", "viaje_id": "viaje-1", "solicitud_id": "solicitud-1",
        "pasajero_id": "pasajero-1", "conductor_id": "conductor-1",
        "asiento_numero": 1, "importe": 1500, "confirmado_en": "2026-11-07",
    })


def test_estados_cobro_distingue_un_reintegro_del_pago_acreditado() -> None:
    from modulos.pagos.politicas_cobros_viaje import estados_cobro

    filas = [
        {"solicitud_id": "reserva-1", "asiento_numero": 1, "estado_pago": "reintegrado"},
        {"solicitud_id": "reserva-1", "asiento_numero": 2, "estado_pago": "pagado"},
    ]

    assert estados_cobro(filas) == {
        "reserva-1": "reintegrado",
        "reserva-1:asiento:2": "pagado",
    }


def test_qr_reconstruye_estados_persistidos_por_asiento(monkeypatch) -> None:
    con = _conexion()
    _parchear_servicio(monkeypatch, con)
    _guardar_metodo_y_confirmacion(con)
    resultado = servicio.generar_qr_cobro(
        "viaje-1", {"google_id": "conductor-1"}
    )
    _verificar_qr(resultado)
    con.close()


def _verificar_qr(resultado) -> None:
    assert resultado["link_cobro"] == "https://link.mercadopago.com.ar/ruta-compartida"
    assert resultado["estados_pago"] == {"solicitud-1": "pagado"}
    assert resultado["moneda_codigo"] == "ARS"
    assert resultado["qr_svg"].startswith("<?xml") or "<svg" in resultado["qr_svg"]
    assert resultado["qr_matriz"] and all(isinstance(fila, list) for fila in resultado["qr_matriz"])


def test_qr_incluye_alias_de_transferencia_como_alternativa_al_link(monkeypatch) -> None:
    con = _conexion()
    _parchear_servicio(monkeypatch, con)
    con.execute(
        """INSERT INTO metodos_pago
           (id, usuario_id, tipo, titular, principal, creado, creado_iso, finalidad, referencia)
           VALUES ('metodo-mp', 'conductor-1', 'mercadopago', 'Mercado Pago',
             1, 10, '2026-11-30T10:00:00Z', 'cobro',
             'https://link.mercadopago.com.ar/ruta-compartida')"""
    )
    con.execute(
        """INSERT INTO metodos_pago
           (id, usuario_id, tipo, titular, principal, creado, creado_iso, finalidad, referencia)
           VALUES ('metodo-transferencia', 'conductor-1', 'transferencia', 'nico.cesolari',
             0, 9, '2026-11-29T10:00:00Z', 'cobro', NULL)"""
    )

    resultado = servicio.generar_qr_cobro(
        "viaje-1", {"google_id": "conductor-1"},
    )

    assert resultado["link_cobro"] == "https://link.mercadopago.com.ar/ruta-compartida"
    assert resultado["qr_matriz"]
    assert resultado["alias_cobro"] == "nico.cesolari"
    assert resultado["tipo_cobro"] == "mercadopago"
    assert "no podés escanear" in resultado["nota"].lower()
    con.close()


def test_cobro_solo_con_transferencia_no_exige_qr_ni_link(monkeypatch) -> None:
    con = _conexion()
    _parchear_servicio(monkeypatch, con)
    con.execute(
        """INSERT INTO metodos_pago
           (id, usuario_id, tipo, titular, principal, creado, creado_iso, finalidad, referencia)
           VALUES ('metodo-transferencia', 'conductor-1', 'transferencia', 'nico.cesolari',
             1, 10, '2026-11-30T10:00:00Z', 'cobro', NULL)"""
    )

    resultado = servicio.generar_qr_cobro(
        "viaje-1", {"google_id": "conductor-1"},
    )

    assert resultado["link_cobro"] is None
    assert resultado["qr_svg"] is None
    assert resultado["qr_matriz"] is None
    assert resultado["alias_cobro"] == "nico.cesolari"
    assert resultado["tipo_cobro"] == "transferencia"
    assert "verificá" in resultado["nota"].lower()
    con.close()


def test_transferencia_valida_sigue_disponible_si_link_mp_historico_es_invalido(monkeypatch) -> None:
    con = _conexion()
    _parchear_servicio(monkeypatch, con)
    con.execute(
        """INSERT INTO metodos_pago
           (id, usuario_id, tipo, titular, principal, creado, creado_iso, finalidad, referencia)
           VALUES ('metodo-mp', 'conductor-1', 'mercadopago', 'Mercado Pago',
             1, 10, '2026-11-30T10:00:00Z', 'cobro', 'https://sitio-falso.example/cobro')"""
    )
    con.execute(
        """INSERT INTO metodos_pago
           (id, usuario_id, tipo, titular, principal, creado, creado_iso, finalidad, referencia)
           VALUES ('metodo-transferencia', 'conductor-1', 'transferencia', 'nico.cesolari',
             0, 9, '2026-11-29T10:00:00Z', 'cobro', NULL)"""
    )

    resultado = servicio.generar_qr_cobro(
        "viaje-1", {"google_id": "conductor-1"},
    )

    assert resultado["link_cobro"] is None
    assert resultado["alias_cobro"] == "nico.cesolari"
    con.close()

def test_qr_rechaza_enlaces_fuera_de_dominio_mercado_pago(monkeypatch) -> None:
    con = _conexion()
    _parchear_servicio(monkeypatch, con)
    con.execute(
        """INSERT INTO metodos_pago
           (id, usuario_id, tipo, titular, principal, creado, finalidad)
           VALUES ('metodo-1', 'conductor-1', 'mercadopago',
             'https://sitio-falso.example/cobro', 1, 10, 'cobro')"""
    )
    with pytest.raises(servicio.ErrorCobroViaje) as error:
        servicio.generar_qr_cobro("viaje-1", {"google_id": "conductor-1"})
    assert error.value.codigo == 409
    con.close()


def test_router_conserva_paths_metodos_y_nombres_originales() -> None:
    router = crear_router(lambda: {"google_id": "conductor-1"})
    contratos = {
        (ruta.path, metodo, ruta.name)
        for ruta in router.routes
        for metodo in getattr(ruta, "methods", set())
    }
    assert ("/viajes/{viaje_id}/cobros", "GET", "listar_cobros_viaje") in contratos
    assert ("/viajes/{viaje_id}/qr-cobro", "POST", "qr_cobro_viaje") in contratos
    assert (
        "/viajes/{viaje_id}/cobros/{pasajero_id}/confirmar",
        "POST", "confirmar_cobro_pasajero",
    ) in contratos



def test_politicas_de_cobro_por_asiento_son_independientes_del_servicio():
    import inspect
    from modulos.pagos import politicas_cobros_viaje

    codigo = inspect.getsource(politicas_cobros_viaje)
    assert "fastapi" not in codigo.lower()
    assert "repositorio" not in codigo.lower()
    assert "conexion(" not in codigo


def test_politica_parsea_identificadores_historicos_y_asientos():
    from modulos.pagos import politicas_cobros_viaje as politicas

    assert politicas.parsear_asiento("solicitud-1") == ("solicitud-1", 1)
    assert politicas.parsear_asiento("solicitud-1:asiento:2") == ("solicitud-1", 2)
    assert politicas.validar_asiento(2, 2) is None
    assert politicas.validar_asiento(3, 2)


def test_politica_rechaza_identificadores_de_asiento_invalidos():
    from modulos.pagos import politicas_cobros_viaje as politicas

    for identificador in ("", ":asiento:1", "solicitud-1:asiento:cero", "solicitud-1:asiento:0"):
        with pytest.raises(ValueError):
            politicas.parsear_asiento(identificador)


def test_fachada_historica_de_viajes_delega_en_api_publica_de_pagos() -> None:
    assert crear_router_compatibilidad is crear_router_cobro_viaje
