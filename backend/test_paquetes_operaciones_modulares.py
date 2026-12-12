# Archivo: backend/test_paquetes_operaciones_modulares.py
"""Pruebas del servicio modular y los contratos operativos de paquetes."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from compartido.moneda import registrar_adaptador

from modulos.pagos.modelos import PaqueteBody, PaqueteEstadoBody
from modulos.pagos.persistencia import paquetes as repositorio
from modulos.pagos import servicio_paquetes as servicio
from modulos.pagos.router_paquetes import crear_router

ESQUEMA_PAQUETES = """
CREATE TABLE viajes (
    id TEXT, conductor_id TEXT, fecha_salida TEXT, acepta_paquetes INTEGER,
    estado TEXT, es_demo INTEGER DEFAULT 0
);
CREATE TABLE usuarios (
    google_id TEXT PRIMARY KEY, nombre TEXT NOT NULL DEFAULT ''
);
INSERT INTO usuarios (google_id, nombre)
VALUES ('pasajero-1', 'Juan'), ('conductor-1', 'Nicolás');
CREATE TABLE paquetes (
    id TEXT PRIMARY KEY, usuario_id TEXT, viaje_id TEXT, viaje_resumen TEXT,
    descripcion TEXT, tamano TEXT, peso_kg REAL, destinatario TEXT,
    telefono_dest TEXT, estado TEXT, creado INTEGER, sena_seguridad REAL,
    estado_pago_sena TEXT, metodo_pago_sena TEXT, pago_sena_id TEXT,
    sena_pagada_en TEXT, preferencia_pago_sena TEXT,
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
INSERT INTO viajes VALUES (
    'viaje-1', 'conductor-1', '2099-12-10T10:00:00+00:00',
    1, 'publicado', 0
);
"""


def _conexion(monkeypatch):
    con = sqlite3.connect(":memory:")
    _preparar_esquema(con)
    _inyectar_conexion(monkeypatch, con)
    return con


def _preparar_esquema(con: sqlite3.Connection) -> None:
    con.row_factory = sqlite3.Row
    con.executescript(ESQUEMA_PAQUETES)
    from modulos.notificaciones.persistencia.esquema import crear_tablas_notificaciones
    crear_tablas_notificaciones(con)


def _inyectar_conexion(monkeypatch, con: sqlite3.Connection) -> None:
    @contextmanager
    def abrir():
        try:
            yield con
            con.commit()
        except Exception:
            con.rollback()
            raise
    monkeypatch.setattr(servicio, "conexion", abrir)
    monkeypatch.setattr(repositorio, "conexion", abrir)
    monkeypatch.setattr(servicio, "obtener_roles", lambda uid: ["pasajero", "conductor"])
    monkeypatch.setattr(servicio, "obtener_viaje_para_envio", _obtener_viaje)


def _obtener_viaje(con, viaje_id: str):
    return con.execute("SELECT * FROM viajes WHERE id = ?", (viaje_id,)).fetchone()


def _body() -> PaqueteBody:
    return PaqueteBody(
        viaje_id="viaje-1", viaje_resumen="Bell Ville → Villa María",
        descripcion="Caja con libros", tamano="chico", peso_kg=2,
        destinatario="Juan Pérez", telefono_dest="3511234567",
        metodo_pago_sena="mercadopago",
    )


def _registrar_pago_principal_valido(con, paquete_id: str, pago_id: str) -> None:
    fecha = "2026-11-22T10:00:00+00:00"
    con.execute(
        """UPDATE paquetes SET pago_sena_id = ?, sena_pagada_en = ?,
           sena_seguridad_centavos = 100000 WHERE id = ?""",
        (pago_id, fecha, paquete_id),
    )
    con.execute(
        """INSERT INTO pagos_sena_confirmados
           (id, pago_id, paquete_id, confirmado_en)
           VALUES (?, ?, ?, ?)""",
        ("ledger-" + pago_id, pago_id, paquete_id, fecha),
    )
    con.execute(
        """INSERT INTO pagos_sena_movimientos
           (pago_id, paquete_id, tipo, importe_centavos, moneda_codigo, registrado_en)
           VALUES (?, ?, 'principal', 100000, 'ARS', ?)""",
        (pago_id, paquete_id, fecha),
    )
    con.commit()


def test_solicitar_paquete_verifica_viaje_y_persiste_seña_pendiente(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    paquete = servicio.solicitar_paquete(_body(), {"google_id": "pasajero-1"})
    assert paquete["viaje_id"] == "viaje-1"
    assert paquete["usuario_id"] == "pasajero-1"
    assert paquete["estado"] == "pendiente_pago"
    assert paquete["estado_pago_sena"] == "pendiente"
    assert paquete["metodo_pago_sena"] == "mercadopago"
    assert paquete["moneda_codigo"] == "ARS"
    moneda_guardada = con.execute(
        "SELECT moneda_sena_codigo FROM paquetes WHERE id = ?",
        (paquete["id"],),
    ).fetchone()[0]
    assert moneda_guardada == "ARS"
    con.close()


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


def test_crear_paquete_no_carga_el_historial_completo_del_usuario(monkeypatch) -> None:
    con = _conexion(monkeypatch)

    def no_listar_historial(_usuario_id):
        raise AssertionError(
            "El alta no debe recuperar todos los paquetes del usuario."
        )

    monkeypatch.setattr(repositorio, "listar_paquetes", no_listar_historial)

    paquete = servicio.solicitar_paquete(
        _body(), {"google_id": "pasajero-1"},
    )

    assert paquete["usuario_id"] == "pasajero-1"
    assert paquete["viaje_id"] == "viaje-1"
    assert paquete["moneda_codigo"] == "ARS"
    assert con.execute(
        "SELECT COUNT(*) FROM paquetes WHERE usuario_id = 'pasajero-1'"
    ).fetchone()[0] == 1
    con.close()


def test_paquete_guarda_y_presenta_su_moneda_historica(monkeypatch) -> None:
    registrar_adaptador(AdaptadorPruebaSinDecimales())
    monkeypatch.setenv("MONEDA_CODIGO_ACTIVA", "TST")
    con = _conexion(monkeypatch)
    paquete = servicio.solicitar_paquete(_body(), {"google_id": "pasajero-1"})

    assert paquete["moneda_codigo"] == "TST"
    assert paquete["moneda_simbolo"] == "T$"
    assert paquete["moneda_decimales"] == 0
    assert paquete["sena_seguridad"] == 1000.0
    assert con.execute(
        "SELECT moneda_sena_codigo FROM paquetes WHERE id = ?",
        (paquete["id"],),
    ).fetchone()[0] == "TST"
    con.close()

def test_solicitud_rechaza_viaje_propio_y_viaje_sin_paquetes(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    _verificar_viaje_propio_rechazado(con)
    _verificar_viaje_sin_paquetes_rechazado(con)
    con.close()


def _verificar_viaje_propio_rechazado(con) -> None:
    con.execute("UPDATE viajes SET conductor_id = 'pasajero-1' WHERE id = 'viaje-1'")
    try:
        servicio.solicitar_paquete(_body(), {"google_id": "pasajero-1"})
        raise AssertionError("Debía rechazar el viaje propio.")
    except servicio.ErrorPaquete as error:
        assert error.codigo == 400


def _verificar_viaje_sin_paquetes_rechazado(con) -> None:
    con.execute(
        "UPDATE viajes SET conductor_id = 'conductor-1', acepta_paquetes = 0 WHERE id = 'viaje-1'"
    )
    try:
        servicio.solicitar_paquete(_body(), {"google_id": "pasajero-1"})
        raise AssertionError("Debía rechazar el viaje que no acepta paquetes.")
    except servicio.ErrorPaquete as error:
        assert error.codigo == 409


def _insertar_paquete(con, estado="pendiente", pago="pagada") -> None:
    repositorio.insertar_paquete(con, {
        "id": "paquete-1", "usuario_id": "pasajero-1", "viaje_id": "viaje-1",
        "viaje_resumen": "Bell Ville → Villa María", "descripcion": "Libros",
        "tamano": "chico", "peso_kg": 2, "destinatario": "Juan Pérez",
        "telefono_dest": "3511234567", "creado": 100,
        "sena_seguridad": 1000, "metodo_pago_sena": "mercadopago",
    })
    con.execute(
        "UPDATE paquetes SET estado = ?, estado_pago_sena = ? WHERE id = 'paquete-1'",
        (estado, pago),
    )
    con.commit()


def test_transicion_notifica_en_la_misma_conexion_y_exige_pago(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    _insertar_paquete(con, pago="pendiente")
    notificaciones = _capturar_notificaciones(monkeypatch)
    _rechazar_sin_pago(notificaciones)
    _pagar_paquete(con)
    recibidos = _aceptar_paquete(notificaciones)
    assert recibidos[0]["estado"] == "aceptado"
    assert notificaciones[0][0] is con
    assert notificaciones[0][1][1] == "paquete_aceptado"
    con.close()


def _capturar_notificaciones(monkeypatch) -> list:
    notificaciones = []
    monkeypatch.setattr(
        servicio, "notificar",
        lambda conexion, *args, **kwargs: notificaciones.append((conexion, args, kwargs)),
    )
    return notificaciones


def _rechazar_sin_pago(notificaciones: list) -> None:
    try:
        servicio.cambiar_estado_paquete(
            "paquete-1", PaqueteEstadoBody(estado="aceptado"),
            {"google_id": "conductor-1"},
        )
        raise AssertionError("No debe aceptar un envío sin seña pagada.")
    except servicio.ErrorPaquete as error:
        assert error.codigo == 409
    assert notificaciones == []


def _pagar_paquete(con) -> None:
    con.execute("UPDATE paquetes SET estado_pago_sena = 'pagada' WHERE id = 'paquete-1'")
    con.commit()


def _aceptar_paquete(notificaciones: list) -> list[dict]:
    recibidos = servicio.cambiar_estado_paquete(
        "paquete-1", PaqueteEstadoBody(estado="aceptado"),
        {"google_id": "conductor-1"},
    )
    assert len(notificaciones) == 1
    return recibidos


def test_transicion_invalida_y_cancelacion_solo_del_propietario(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    _insertar_paquete(con, estado="pendiente", pago="pagada")
    _registrar_pago_principal_valido(con, "paquete-1", "pago-cancelacion")
    _rechazar_entrega_sin_aceptacion()
    assert repositorio.cancelar_paquete("otro-usuario", "paquete-1") is False
    resultado = servicio.cancelar_mi_paquete("paquete-1", {"google_id": "pasajero-1"})
    assert resultado[0]["estado"] == "cancelado"
    reintegro = con.execute(
        """SELECT pago_id, paquete_id, importe_centavos, moneda_codigo,
                  motivo, estado FROM pagos_sena_reintegros"""
    ).fetchone()
    assert tuple(reintegro) == (
        "pago-cancelacion", "paquete-1", 100000, "ARS",
        "paquete_cancelado", "pendiente",
    )
    aviso = con.execute(
        """SELECT usuario_id, tipo, referencia_tipo, referencia_id
           FROM notificaciones"""
    ).fetchone()
    assert tuple(aviso) == (
        "pasajero-1", "sena_paquete_reintegro_pendiente", "paquete", "paquete-1",
    )
    assert con.execute("SELECT COUNT(*) FROM notificaciones_outbox").fetchone()[0] == 1
    con.close()


def _rechazar_entrega_sin_aceptacion() -> None:
    try:
        servicio.cambiar_estado_paquete(
            "paquete-1", PaqueteEstadoBody(estado="entregado"),
            {"google_id": "conductor-1"},
        )
        raise AssertionError("No debe permitir entregar antes de aceptar.")
    except servicio.ErrorPaquete as error:
        assert error.codigo == 409


def test_router_conserva_paths_metodos_y_nombres_operativos() -> None:
    router = crear_router(incluir_webhook=False)
    contratos = {
        (ruta.path, metodo, ruta.name)
        for ruta in router.routes
        for metodo in getattr(ruta, "methods", set())
    }
    assert ("/paquetes/configuracion", "GET", "configuracion_paquetes") in contratos
    assert ("/paquetes", "POST", "solicitar_paquete") in contratos
    assert ("/paquetes", "GET", "mis_paquetes") in contratos
    assert ("/paquetes/recibidos", "GET", "paquetes_recibidos") in contratos
    assert ("/paquetes/pagina", "GET", "mis_paquetes_pagina") in contratos
    assert (
        "/paquetes/recibidos/pagina", "GET", "paquetes_recibidos_pagina"
    ) in contratos
    assert ("/paquetes/{paquete_id}/estado", "POST", "cambiar_estado_paquete_recibido") in contratos
    assert ("/paquetes/{paquete_id}/cancelar", "POST", "cancelar_mi_paquete") in contratos



def test_politicas_paquetes_son_puras_y_no_dependen_de_servicios():
    import inspect
    from modulos.pagos import politicas_paquetes

    codigo = inspect.getsource(politicas_paquetes)
    assert "fastapi" not in codigo.lower()
    assert "repositorio" not in codigo.lower()
    assert "conexion(" not in codigo


def test_politica_rechaza_viaje_vencido_y_acepta_viaje_futuro():
    from datetime import datetime, timezone
    from modulos.pagos import politicas_paquetes

    ahora = datetime(2026, 11, 9, tzinfo=timezone.utc)
    viaje = {
        "conductor_id": "conductor-1", "acepta_paquetes": 1,
        "fecha_salida": "2026-11-10T10:00:00+00:00", "estado": "publicado",
    }
    assert politicas_paquetes.motivo_viaje_no_apto(
        viaje, "pasajero-1", ahora
    ) is None
    viaje["fecha_salida"] = "2026-11-08T10:00:00+00:00"
    assert politicas_paquetes.motivo_viaje_no_apto(
        viaje, "pasajero-1", ahora
    ) == (409, "El viaje ya no acepta nuevos envíos.")


def test_politica_de_transiciones_de_paquete_es_independiente_del_servicio():
    from modulos.pagos import politicas_paquetes

    assert politicas_paquetes.motivo_transicion_invalida("pendiente", "aceptado") is None
    assert politicas_paquetes.motivo_transicion_invalida("aceptado", "entregado") is None
    assert politicas_paquetes.motivo_transicion_invalida("pendiente", "entregado")

def test_solicitar_paquete_bloquea_el_viaje_antes_de_validar_e_insertar(monkeypatch):
    con = _conexion(monkeypatch)
    bloqueos = []
    monkeypatch.setattr(
        servicio, "bloquear_recurso",
        lambda _con, recurso: bloqueos.append(recurso),
    )

    servicio.solicitar_paquete(_body(), {"google_id": "pasajero-1"})

    assert bloqueos == ["viaje:viaje-1"]
    con.close()

def test_transicion_de_paquete_bloquea_primero_el_viaje_y_despues_el_paquete(monkeypatch):
    con = _conexion(monkeypatch)
    _insertar_paquete(con, estado="pendiente", pago="pagada")
    bloqueos = []
    monkeypatch.setattr(
        servicio, "bloquear_recurso",
        lambda _con, recurso: bloqueos.append(recurso),
    )

    servicio.cambiar_estado_paquete(
        "paquete-1", PaqueteEstadoBody(estado="aceptado"),
        {"google_id": "conductor-1"},
    )

    assert bloqueos == ["viaje:viaje-1", "paquete:paquete-1"]
    con.close()


def test_no_permite_transicionar_paquete_si_el_viaje_ya_esta_cancelado(monkeypatch):
    con = _conexion(monkeypatch)
    _insertar_paquete(con, estado="pendiente", pago="pagada")
    con.execute("UPDATE viajes SET estado = 'cancelado' WHERE id = 'viaje-1'")
    con.commit()

    try:
        servicio.cambiar_estado_paquete(
            "paquete-1", PaqueteEstadoBody(estado="aceptado"),
            {"google_id": "conductor-1"},
        )
        raise AssertionError("No se debe aceptar un paquete de un viaje cancelado.")
    except servicio.ErrorPaquete as error:
        assert error.codigo == 409
        assert "viaje fue cancelado" in str(error)

    con.close()


def test_solicitar_paquete_consulta_bloqueo_entre_pasajero_y_conductor(monkeypatch):
    con = _conexion(monkeypatch)
    consultas = []
    monkeypatch.setattr(
        servicio, "exigir_sin_bloqueo",
        lambda _con, pasajero, conductor: consultas.append((pasajero, conductor)),
        raising=False,
    )

    servicio.solicitar_paquete(_body(), {"google_id": "pasajero-1"})

    assert consultas == [("pasajero-1", "conductor-1")]
    con.close()


def test_solicitar_paquete_rechaza_bloqueo_mutuo(monkeypatch):
    from modulos.viajes.errores import ErrorReglaViaje

    con = _conexion(monkeypatch)

    def exigir(*_args):
        raise ErrorReglaViaje("sin_permiso", "Existe un bloqueo entre las cuentas.")

    monkeypatch.setattr(servicio, "exigir_sin_bloqueo", exigir, raising=False)

    try:
        servicio.solicitar_paquete(_body(), {"google_id": "pasajero-1"})
        raise AssertionError("Un paquete con bloqueo mutuo debe rechazarse.")
    except servicio.ErrorPaquete as error:
        assert error.codigo == 403
        assert "bloqueo" in error.mensaje.lower()
    assert con.execute("SELECT COUNT(*) FROM paquetes").fetchone()[0] == 0
    con.close()
