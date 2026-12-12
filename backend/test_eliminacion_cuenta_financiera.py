# Archivo: backend/test_eliminacion_cuenta_financiera.py
"""Regresiones de retención financiera, anonimización y baja segura."""

import sqlite3
from datetime import datetime, timedelta, timezone

import pytest

from modulos.pagos import limpieza_cuenta as limpieza_pagos
from modulos.viajes import limpieza_cuenta as limpieza_viajes
from modulos.identidad.casos_uso.eliminacion_cuenta import _exigir_sin_viajes_activos
from modulos.identidad.errores import ErrorIdentidad


def _paquetes_db():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE viajes (id TEXT PRIMARY KEY, conductor_id TEXT);
        INSERT INTO viajes VALUES ('v-owner', 'u-owner'), ('v-other', 'u-other');
        CREATE TABLE paquetes (
            id TEXT PRIMARY KEY, usuario_id TEXT, viaje_id TEXT,
            viaje_resumen TEXT, descripcion TEXT, tamano TEXT, peso_kg REAL,
            destinatario TEXT, telefono_dest TEXT, estado TEXT,
            estado_pago_sena TEXT, preferencia_pago_sena TEXT,
            checkout_sena_token TEXT, checkout_sena_lease_hasta INTEGER,
            sena_seguridad REAL, sena_seguridad_centavos INTEGER,
            pago_sena_id TEXT, sena_pagada_en TEXT,
            moneda_sena_codigo TEXT NOT NULL DEFAULT 'ARS'
        );
        CREATE TABLE pagos_sena_confirmados (
            id TEXT PRIMARY KEY, pago_id TEXT UNIQUE, paquete_id TEXT UNIQUE,
            confirmado_en TEXT
        );
        CREATE TABLE pagos_sena_movimientos (
            pago_id TEXT PRIMARY KEY, paquete_id TEXT NOT NULL, tipo TEXT NOT NULL,
            importe_centavos INTEGER NOT NULL, moneda_codigo TEXT NOT NULL,
            registrado_en TEXT NOT NULL, conflicto_integridad INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE pagos_sena_reintegros (
            id TEXT PRIMARY KEY, pago_id TEXT UNIQUE, paquete_id TEXT,
            importe_centavos INTEGER, moneda_codigo TEXT, motivo TEXT,
            estado TEXT, registrado_en TEXT, resuelto_en TEXT,
            referencia_reintegro TEXT
        );
        CREATE TABLE historial_reintegros_sena (
            id TEXT PRIMARY KEY, reintegro_id TEXT, actor_id TEXT, accion TEXT,
            estado_anterior TEXT, estado_nuevo TEXT, estado_proveedor TEXT,
            referencia_proveedor TEXT, detalle TEXT, creado TEXT
        );
        INSERT INTO paquetes VALUES
            ('own-paid','u-owner','v-other','Ruta A - B','Libros','chico',2,'Ana','111','pendiente','pagada',NULL,NULL,0,1000,100000,'pay-1','2026-11-22T10:00:00Z','ARS'),
            ('own-unpaid','u-owner','v-other','Ruta A - B','Ropa','chico',1,'Ana','111','pendiente_pago','pendiente',NULL,NULL,0,1000,100000,NULL,NULL,'ARS'),
            ('driver-paid','u-other','v-owner','Ruta C - D','Caja','mediano',5,'Luis','222','pendiente','pagada',NULL,NULL,0,1000,100000,'pay-2','2026-11-22T11:00:00Z','ARS'),
            ('driver-unpaid','u-other','v-owner','Ruta C - D','Zapatos','chico',1,'Luis','222','pendiente_pago','pendiente',NULL,NULL,0,1000,100000,NULL,NULL,'ARS'),
            ('own-delivered','u-owner','v-other','Ruta A - B','Entregado','chico',1,'Ana','111','entregado','pagada',NULL,NULL,0,1000,100000,'pay-3','2026-11-21T10:00:00Z','ARS'),
            ('unrelated','u-third','v-other','Ruta A - B','Otros','chico',1,'Eva','333','pendiente','pendiente',NULL,NULL,0,1000,100000,NULL,NULL,'ARS');
        INSERT INTO pagos_sena_confirmados VALUES
            ('ledger-1','pay-1','own-paid','2026-11-22T10:00:00Z'),
            ('ledger-2','pay-2','driver-paid','2026-11-22T11:00:00Z');
        INSERT INTO pagos_sena_movimientos VALUES
            ('pay-1','own-paid','principal',100000,'ARS','2026-11-22T10:00:00Z',0),
            ('pay-2','driver-paid','principal',100000,'ARS','2026-11-22T11:00:00Z',0),
            ('pay-3','own-delivered','principal',100000,'ARS','2026-11-21T10:00:00Z',0);
        """
    )
    return con


def test_baja_conserva_ledger_y_anonimiza_paquetes_con_sena_pagada():
    con = _paquetes_db()

    limpieza_pagos._anonimizar_paquetes_con_pagos(con, "u-owner")
    limpieza_pagos._eliminar_paquetes_no_pagados(con, "u-owner")

    filas = {
        fila["id"]: dict(fila)
        for fila in con.execute("SELECT * FROM paquetes").fetchall()
    }
    ledger = con.execute(
        "SELECT pago_id, paquete_id FROM pagos_sena_confirmados ORDER BY pago_id"
    ).fetchall()

    assert set(filas) == {"own-paid", "driver-paid", "own-delivered", "unrelated"}
    assert filas["own-paid"]["descripcion"] == "Envío anonimizado"
    assert filas["driver-paid"]["destinatario"] == "Datos protegidos"
    assert filas["own-paid"]["estado"] == "cancelado"
    assert filas["own-delivered"]["estado"] == "entregado"
    assert filas["own-paid"]["sena_seguridad_centavos"] == 100000
    assert filas["own-paid"]["pago_sena_id"] == "pay-1"
    assert [tuple(row) for row in ledger] == [
        ("pay-1", "own-paid"), ("pay-2", "driver-paid"), ("pay-3", "own-delivered"),
    ]
    reintegros = con.execute(
        """SELECT pago_id, paquete_id, importe_centavos, moneda_codigo, motivo, estado
           FROM pagos_sena_reintegros ORDER BY pago_id"""
    ).fetchall()
    assert [tuple(row) for row in reintegros] == [
        ("pay-1", "own-paid", 100000, "ARS", "paquete_cancelado", "pendiente"),
        ("pay-2", "driver-paid", 100000, "ARS", "paquete_cancelado", "pendiente"),
    ]
    con.close()


def test_baja_conserva_confirmaciones_de_cobro_y_anomiza_padres_requeridos():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY, conductor_id TEXT, estado TEXT, origen TEXT,
            destino TEXT, origen_tipo TEXT, destino_tipo TEXT,
            origen_evento_id TEXT, destino_evento_id TEXT, descripcion TEXT,
            origen_latitud REAL, origen_longitud REAL,
            destino_latitud REAL, destino_longitud REAL,
            vehiculo_id TEXT, vehiculo_marca_modelo_snapshot TEXT,
            vehiculo_anio_snapshot INTEGER, vehiculo_patente_snapshot TEXT,
            vehiculo_color_snapshot TEXT, vehiculo_foto_snapshot TEXT,
            vehiculo_version_snapshot TEXT
        );
        INSERT INTO viajes VALUES
          ('v1','u-driver','finalizado','A','B','lugar','lugar',NULL,NULL,'detalle',1,2,3,4,
           'vehiculo-1','Toyota Corolla',2023,'AA123BB','Blanco','vehiculo/auto.jpg','XLi'),
          ('v2','u-other','finalizado','C','D','lugar','lugar',NULL,NULL,'detalle',5,6,7,8,
           NULL,NULL,NULL,NULL,NULL,NULL,NULL);
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY, viaje_id TEXT, pasajero_id TEXT, estado TEXT,
            punto_encuentro TEXT, punto_encuentro_actualizado TEXT,
            pasajeros_json TEXT, asientos_ids TEXT, actualizado TEXT
        );
        INSERT INTO solicitudes_reserva VALUES
          ('r1','v1','u-passenger','aceptada','Terminal',NULL,'[]','[]','2026-11-20'),
          ('r2','v1','u-other','pendiente',NULL,NULL,'[]','[]','2026-11-20'),
          ('r3','v2','u-driver','aceptada','Centro',NULL,'[]','[]','2026-11-20'),
          ('r4','v2','u-driver','pendiente',NULL,NULL,'[]','[]','2026-11-20');
        CREATE TABLE confirmaciones_cobro (
            id TEXT PRIMARY KEY, viaje_id TEXT, solicitud_id TEXT,
            pasajero_id TEXT, conductor_id TEXT, asiento_numero INTEGER,
            importe REAL, confirmado_en TEXT
        );
        INSERT INTO confirmaciones_cobro VALUES
          ('c1','v1','r1','u-passenger','u-driver',1,1500,'2026-11-20T10:00:00Z'),
          ('c2','v2','r3','u-driver','u-other',1,1200,'2026-11-20T11:00:00Z');
        CREATE TABLE paradas_viaje (id TEXT, viaje_id TEXT);
        INSERT INTO paradas_viaje VALUES ('p1','v1');
        CREATE TABLE seguimiento_viajes (
            viaje_id TEXT, latitud REAL, longitud REAL, rumbo REAL, velocidad REAL,
            precision_m REAL, eta_segundos INTEGER, distancia_restante_m REAL,
            polyline TEXT, ruta_actualizada TEXT, finalizado TEXT
        );
        INSERT INTO seguimiento_viajes VALUES ('v1',1,2,3,4,5,6,7,'ruta','2026-11-20',NULL);
        CREATE TABLE eventos (id TEXT, creador_id TEXT);
        """
    )

    limpieza_viajes._eliminar_reservas_y_viajes(con, "u-driver")

    assert con.execute("SELECT COUNT(*) FROM confirmaciones_cobro").fetchone()[0] == 2
    assert con.execute("SELECT COUNT(*) FROM viajes").fetchone()[0] == 2
    assert con.execute("SELECT COUNT(*) FROM solicitudes_reserva").fetchone()[0] == 2
    viaje = con.execute("SELECT origen, destino, descripcion FROM viajes WHERE id='v1'").fetchone()
    assert tuple(viaje) == ("Viaje anonimizado", "Viaje anonimizado", "")
    vehiculo = con.execute(
        """SELECT vehiculo_id, vehiculo_marca_modelo_snapshot,
                  vehiculo_anio_snapshot, vehiculo_patente_snapshot,
                  vehiculo_color_snapshot, vehiculo_foto_snapshot,
                  vehiculo_version_snapshot
           FROM viajes WHERE id = 'v1'"""
    ).fetchone()
    assert tuple(vehiculo) == (None,) * 7
    solicitud = con.execute("SELECT estado, punto_encuentro, pasajeros_json FROM solicitudes_reserva WHERE id='r1'").fetchone()
    assert tuple(solicitud) == ("cancelada", None, None)
    geo = con.execute("SELECT latitud, longitud, polyline, finalizado FROM seguimiento_viajes WHERE viaje_id='v1'").fetchone()
    assert tuple(geo[:3]) == (None, None, None)
    assert geo["finalizado"] is not None
    con.close()


def test_eliminar_cuenta_bloquea_viajes_futuros_y_seguimiento_abierto():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY, conductor_id TEXT, fecha_salida TEXT, estado TEXT
        );
        CREATE TABLE seguimiento_viajes (
            viaje_id TEXT, iniciado TEXT, finalizado TEXT
        );
        """
    )
    futuro = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat().replace("+00:00", "Z")
    con.execute("INSERT INTO viajes VALUES ('v1','u-driver',?,'publicado')", (futuro,))
    with pytest.raises(ErrorIdentidad) as error:
        _exigir_sin_viajes_activos(con, "u-driver")
    assert error.value.codigo_http == 409

    con.execute("UPDATE viajes SET estado='cancelado' WHERE id='v1'")
    con.execute("INSERT INTO seguimiento_viajes VALUES ('v1','2026-11-20T10:00:00Z',NULL)")
    with pytest.raises(ErrorIdentidad) as error:
        _exigir_sin_viajes_activos(con, "u-driver")
    assert error.value.codigo_http == 409
    con.close()

def test_baja_de_conductor_notifica_a_pasajeros_con_reservas_activas(monkeypatch):
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY, conductor_id TEXT, origen TEXT, destino TEXT
        );
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY, viaje_id TEXT, pasajero_id TEXT,
            cantidad_asientos INTEGER, estado TEXT
        );
        INSERT INTO viajes VALUES
            ('v-owner', 'u-owner', 'Leones', 'Córdoba'),
            ('v-other', 'u-other', 'Villa María', 'Rosario');
        INSERT INTO solicitudes_reserva VALUES
            ('r-pendiente', 'v-owner', 'pasajero-1', 1, 'pendiente'),
            ('r-aceptada', 'v-owner', 'pasajero-2', 2, 'aceptada'),
            ('r-cancelada', 'v-owner', 'pasajero-3', 1, 'cancelada'),
            ('r-ajena', 'v-other', 'pasajero-4', 1, 'aceptada');
        """
    )
    avisos = []
    monkeypatch.setattr(
        limpieza_viajes, "notificar",
        lambda *args, **kwargs: avisos.append((args, kwargs)),
    )

    limpieza_viajes._notificar_reservas_de_viajes_eliminados(con, "u-owner")

    assert [aviso[0][1] for aviso in avisos] == ["pasajero-1", "pasajero-2"]
    assert all(aviso[0][2] == "reserva_cancelada" for aviso in avisos)
    assert all(aviso[1]["enviar_push"] is True for aviso in avisos)
    assert "conductor eliminó su cuenta" in avisos[0][0][4]
    con.close()



@pytest.mark.parametrize("estado_reserva", ["pendiente", "aceptada"])
def test_baja_de_pasajero_devuelve_todas_las_plazas_activas(
    estado_reserva: str,
) -> None:
    """Tanto las solicitudes pendientes como las aceptadas bloquean plazas."""
    con = sqlite3.connect(":memory:")
    con.executescript(
        """
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY, conductor_id TEXT NOT NULL,
            asientos_totales INTEGER NOT NULL,
            asientos_disponibles INTEGER NOT NULL,
            estado TEXT NOT NULL
        );
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY, viaje_id TEXT NOT NULL,
            pasajero_id TEXT NOT NULL, cantidad_asientos INTEGER NOT NULL,
            estado TEXT NOT NULL
        );
        INSERT INTO viajes VALUES
            ('viaje-propio', 'conductor-1', 4, 0, 'completo'),
            ('viaje-ajeno', 'conductor-2', 4, 3, 'publicado');
        """
    )
    con.execute(
        """INSERT INTO solicitudes_reserva
           (id, viaje_id, pasajero_id, cantidad_asientos, estado)
           VALUES ('reserva-baja', 'viaje-propio', 'pasajero-baja', 2, ?)""",
        (estado_reserva,),
    )
    con.execute(
        """INSERT INTO solicitudes_reserva
           (id, viaje_id, pasajero_id, cantidad_asientos, estado)
           VALUES ('reserva-ajena', 'viaje-ajeno', 'otro-pasajero', 1, 'pendiente')"""
    )

    limpieza_viajes._devolver_asientos_reservados(con, "pasajero-baja")

    propio = con.execute(
        "SELECT asientos_disponibles, estado FROM viajes WHERE id = 'viaje-propio'"
    ).fetchone()
    ajeno = con.execute(
        "SELECT asientos_disponibles, estado FROM viajes WHERE id = 'viaje-ajeno'"
    ).fetchone()
    assert propio == (2, "publicado")
    assert ajeno == (3, "publicado")
    con.close()
