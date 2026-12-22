# Archivo: backend/test_notificaciones_outbox.py
"""Pruebas unitarias del ciclo de vida de la cola transaccional."""
from __future__ import annotations

import sqlite3
from datetime import datetime, timedelta, timezone

from modulos.notificaciones.persistencia import outbox as repositorio_outbox


def _conexion():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute(
        """CREATE TABLE notificaciones_outbox (
            id TEXT PRIMARY KEY, usuario_id TEXT NOT NULL, titulo TEXT NOT NULL,
            cuerpo TEXT NOT NULL, datos TEXT NOT NULL, estado TEXT NOT NULL,
            intentos INTEGER NOT NULL, disponible_en TEXT NOT NULL,
            reclamo_id TEXT, creada_en TEXT NOT NULL, procesada_en TEXT, ultimo_error TEXT
        )"""
    )
    con.execute(
        """CREATE TABLE notificaciones_outbox_destinos (
            evento_id TEXT PRIMARY KEY,
            preparado_en TEXT NOT NULL
        )"""
    )
    con.execute(
        """CREATE TABLE notificaciones_outbox_dispositivos (
            evento_id TEXT NOT NULL,
            token_hash TEXT NOT NULL,
            estado TEXT NOT NULL DEFAULT 'pendiente',
            actualizado_en TEXT NOT NULL,
            procesado_en TEXT,
            ultimo_error TEXT,
            PRIMARY KEY (evento_id, token_hash)
        )"""
    )
    return con


def _encolar(con, evento_id="evento-1", creada="2026-01-01T00:00:00+00:00"):
    repositorio_outbox.encolar(
        con, evento_id=evento_id, usuario_id="usuario-1",
        titulo="Nuevo mensaje", cuerpo="Tenés un mensaje.",
        datos={"tipo": "mensaje"}, creada_en=creada,
    )


def test_encolar_es_idempotente_por_id_de_evento():
    con = _conexion()
    _encolar(con)
    _encolar(con)
    assert con.execute("SELECT count(*) FROM notificaciones_outbox").fetchone()[0] == 1


def test_reclamar_solo_toma_eventos_vencidos_y_incrementa_intentos(monkeypatch):
    monkeypatch.setattr(repositorio_outbox, "bloquear_recurso", lambda *_: None)
    con = _conexion()
    _encolar(con, creada="2026-11-07T09:00:00+00:00")
    _encolar(con, "evento-futuro", "2026-11-07T12:00:00+00:00")

    evento = repositorio_outbox.reclamar_siguiente(
        con, datetime(2026, 11, 7, 10, 0, tzinfo=timezone.utc),
    )

    assert evento["id"] == "evento-1"
    assert evento["intentos"] == 1
    assert evento["reclamo_id"]
    assert evento["datos"] == {"tipo": "mensaje"}
    assert con.execute(
        "SELECT estado FROM notificaciones_outbox WHERE id = 'evento-1'"
    ).fetchone()[0] == "procesando"


def test_fallo_programa_reintento_exponencial_y_agota_intentos(monkeypatch):
    monkeypatch.setattr(repositorio_outbox, "bloquear_recurso", lambda *_: None)
    monkeypatch.setattr(repositorio_outbox.random, "uniform", lambda _minimo, maximo: maximo)
    con = _conexion()
    _encolar(con)
    ahora = datetime(2026, 11, 7, 10, 0, tzinfo=timezone.utc)
    evento = repositorio_outbox.reclamar_siguiente(con, ahora)
    repositorio_outbox.registrar_fallo(
        con, evento["id"], evento["intentos"], "Expo no disponible", ahora,
    )
    fila = con.execute(
        "SELECT estado, disponible_en, ultimo_error FROM notificaciones_outbox"
    ).fetchone()
    assert fila["estado"] == "pendiente"
    assert fila["disponible_en"] == "2026-11-07T10:01:00+00:00"
    assert fila["ultimo_error"] == "Expo no disponible"

    con.execute("UPDATE notificaciones_outbox SET estado = 'procesando'")
    repositorio_outbox.registrar_fallo(con, evento["id"], 8, "fallo final", ahora)
    assert con.execute(
        "SELECT estado FROM notificaciones_outbox"
    ).fetchone()[0] == "fallida"



def test_espera_reintento_aplica_jitter_acotado(monkeypatch):
    muestras = []

    def elegir_minimo(minimo, maximo):
        muestras.append((minimo, maximo))
        return minimo

    monkeypatch.setattr(repositorio_outbox.random, "uniform", elegir_minimo)
    casos = (
        (1, 0.5, 1),
        (2, 1, 2),
        (7, 30, 60),
        (8, 30, 60),
    )
    for intentos, minimo, maximo in casos:
        assert repositorio_outbox._espera_reintento(intentos) == timedelta(
            minutes=minimo,
        )
        assert muestras[-1] == (minimo, maximo)

    monkeypatch.setattr(
        repositorio_outbox.random,
        "uniform",
        lambda _minimo, maximo: maximo,
    )
    assert repositorio_outbox._espera_reintento(8) == timedelta(minutes=60)


def test_marcar_enviada_cierra_el_evento():
    con = _conexion()
    _encolar(con)
    con.execute("UPDATE notificaciones_outbox SET estado = 'procesando'")
    repositorio_outbox.marcar_enviada(
        con, "evento-1", "2026-11-07T10:00:00+00:00",
    )
    fila = con.execute(
        "SELECT estado, procesada_en, ultimo_error FROM notificaciones_outbox"
    ).fetchone()
    assert tuple(fila) == ("enviada", "2026-11-07T10:00:00+00:00", None)

def test_rollback_revierte_bandeja_y_outbox_en_conjunto():
    from modulos.notificaciones.persistencia.esquema import crear_tablas_notificaciones
    from modulos.notificaciones.casos_uso.notificar import notificar

    con = _conexion()
    con.execute("CREATE TABLE usuarios (google_id TEXT PRIMARY KEY)")
    con.execute("INSERT INTO usuarios VALUES ('usuario-1')")
    con.commit()
    crear_tablas_notificaciones(con)
    con.execute("BEGIN")
    notificar(
        con, "usuario-1", "mensaje", "Nuevo mensaje", "Tenés un mensaje.",
        "chat", "chat-1",
    )
    con.rollback()
    assert con.execute("SELECT count(*) FROM notificaciones").fetchone()[0] == 0
    assert con.execute("SELECT count(*) FROM notificaciones_outbox").fetchone()[0] == 0


def test_worker_marca_entrega_exitosa(monkeypatch, caplog):
    import logging
    from contextlib import contextmanager
    from modulos.notificaciones import trabajador_outbox

    caplog.set_level(logging.INFO, logger="ruta.notificaciones.outbox")
    monkeypatch.setattr(repositorio_outbox, "bloquear_recurso", lambda *_: None)
    con = _conexion()
    _encolar(con)

    @contextmanager
    def conexion_prueba():
        yield con

    enviados = []
    monkeypatch.setattr(trabajador_outbox, "conexion", conexion_prueba)
    monkeypatch.setattr(
        trabajador_outbox.push, "obtener_tokens_usuario",
        lambda _usuario: ["expo-token-1"],
    )

    def iterar(tokens, titulo, cuerpo, datos, *, antes_de_enviar=None):
        if antes_de_enviar:
            antes_de_enviar()
        enviados.append((list(tokens), titulo, cuerpo, datos))
        yield {"enviados": ["expo-token-1"], "invalidos": [], "fallos": []}

    monkeypatch.setattr(
        trabajador_outbox.push, "iterar_resultados_lotes", iterar,
    )
    assert trabajador_outbox.procesar_uno() is True
    assert enviados[0][0:3] == (
        ["expo-token-1"], "Nuevo mensaje", "Tenés un mensaje.",
    )
    assert con.execute(
        "SELECT estado FROM notificaciones_outbox"
    ).fetchone()[0] == "enviada"
    assert con.execute(
        "SELECT estado FROM notificaciones_outbox_dispositivos"
    ).fetchone()[0] == "enviada"
    assert any(
        '"event":"outbox_delivery"' in registro.message
        and '"status":"enviada"' in registro.message
        for registro in caplog.records
    )


def test_worker_reintenta_solo_dispositivos_que_no_acepto_expo(monkeypatch):
    from contextlib import contextmanager
    from modulos.notificaciones import trabajador_outbox

    monkeypatch.setattr(repositorio_outbox, "bloquear_recurso", lambda *_: None)
    con = _conexion()
    _encolar(con)

    @contextmanager
    def conexion_prueba():
        yield con

    llamadas = []
    tokens = ["expo-token-a", "expo-token-b"]
    monkeypatch.setattr(trabajador_outbox, "conexion", conexion_prueba)
    monkeypatch.setattr(
        trabajador_outbox.push, "obtener_tokens_usuario",
        lambda _usuario: tokens,
    )

    def iterar(tokens_lote, *_args, antes_de_enviar=None):
        if antes_de_enviar:
            antes_de_enviar()
        lote = list(tokens_lote)
        llamadas.append(lote)
        if "expo-token-a" in lote:
            yield {
                "enviados": ["expo-token-a"],
                "invalidos": [],
                "fallos": [{"token": "expo-token-b", "mensaje": "MessageRateExceeded"}],
            }
        else:
            yield {
                "enviados": ["expo-token-b"],
                "invalidos": [],
                "fallos": [],
            }

    monkeypatch.setattr(
        trabajador_outbox.push, "iterar_resultados_lotes", iterar,
    )

    assert trabajador_outbox.procesar_uno() is True
    estados = {
        fila["token_hash"]: fila["estado"]
        for fila in con.execute(
            "SELECT token_hash, estado FROM notificaciones_outbox_dispositivos"
        ).fetchall()
    }
    from modulos.notificaciones.trabajador_outbox import _hash_token
    assert estados[_hash_token("expo-token-a")] == "enviada"
    assert estados[_hash_token("expo-token-b")] == "pendiente"
    error_guardado = con.execute(
        """SELECT ultimo_error FROM notificaciones_outbox_dispositivos
           WHERE token_hash = ?""",
        (_hash_token("expo-token-b"),),
    ).fetchone()[0]
    assert error_guardado == "MessageRateExceeded"
    procesado_pendiente = con.execute(
        """SELECT procesado_en FROM notificaciones_outbox_dispositivos
           WHERE token_hash = ?""",
        (_hash_token("expo-token-b"),),
    ).fetchone()[0]
    assert procesado_pendiente is None
    # Un dispositivo registrado después del primer intento no se incorpora
    # retroactivamente al snapshot de destinatarios.
    tokens.append("expo-token-c")

    # Adelanta la disponibilidad del reintento sin esperar al backoff real.
    con.execute(
        "UPDATE notificaciones_outbox SET disponible_en = '2020-01-01T00:00:00+00:00'"
    )
    assert trabajador_outbox.procesar_uno() is True
    assert llamadas == [
        ["expo-token-a", "expo-token-b"],
        ["expo-token-b"],
    ]
    assert con.execute(
        "SELECT estado FROM notificaciones_outbox"
    ).fetchone()[0] == "enviada"


def test_worker_sin_dispositivos_activos_completa_sin_llamar_expo(monkeypatch):
    from contextlib import contextmanager
    from modulos.notificaciones import trabajador_outbox

    monkeypatch.setattr(repositorio_outbox, "bloquear_recurso", lambda *_: None)
    con = _conexion()
    _encolar(con)

    @contextmanager
    def conexion_prueba():
        yield con

    llamadas = []
    monkeypatch.setattr(trabajador_outbox, "conexion", conexion_prueba)
    monkeypatch.setattr(
        trabajador_outbox.push, "obtener_tokens_usuario", lambda _usuario: [],
    )
    monkeypatch.setattr(
        trabajador_outbox.push, "iterar_resultados_lotes",
        lambda *_args, **_kwargs: iter(()),
    )
    assert trabajador_outbox.procesar_uno() is True
    assert llamadas == []
    assert con.execute(
        "SELECT estado FROM notificaciones_outbox"
    ).fetchone()[0] == "enviada"



def test_reclamo_vencido_invalida_al_worker_anterior(monkeypatch):
    monkeypatch.setattr(repositorio_outbox, "bloquear_recurso", lambda *_: None)
    con = _conexion()
    _encolar(con)
    primer_instante = datetime(2026, 11, 23, 10, 0, tzinfo=timezone.utc)
    primer_worker = repositorio_outbox.reclamar_siguiente(con, primer_instante)
    segundo_worker = repositorio_outbox.reclamar_siguiente(
        con, datetime(2026, 11, 23, 10, 6, tzinfo=timezone.utc),
    )

    assert segundo_worker is not None
    assert segundo_worker["reclamo_id"] != primer_worker["reclamo_id"]
    assert not repositorio_outbox.renovar_reclamo(
        con, "evento-1", primer_worker["reclamo_id"],
        datetime(2026, 11, 23, 10, 7, tzinfo=timezone.utc),
    )

    repositorio_outbox.registrar_fallo(
        con, "evento-1", primer_worker["intentos"], "fallo worker viejo",
        datetime(2026, 11, 23, 10, 7, tzinfo=timezone.utc),
        reclamo_id=primer_worker["reclamo_id"],
    )
    repositorio_outbox.registrar_dispositivos(
        con, "evento-1", ["hash-token"], "2026-11-23T10:00:00+00:00",
    )
    repositorio_outbox.actualizar_dispositivos(
        con, "evento-1", [("hash-token", "enviada", None)],
        "2026-11-23T10:07:00+00:00", reclamo_id=primer_worker["reclamo_id"],
    )
    estado_dispositivo = con.execute(
        "SELECT estado FROM notificaciones_outbox_dispositivos"
    ).fetchone()[0]
    assert estado_dispositivo == "pendiente"

    fila = con.execute(
        "SELECT estado, reclamo_id FROM notificaciones_outbox WHERE id = 'evento-1'"
    ).fetchone()
    assert fila["estado"] == "procesando"
    assert fila["reclamo_id"] == segundo_worker["reclamo_id"]

    repositorio_outbox.marcar_enviada(
        con, "evento-1", "2026-11-23T10:08:00+00:00",
        reclamo_id=primer_worker["reclamo_id"],
    )
    assert con.execute(
        "SELECT estado FROM notificaciones_outbox"
    ).fetchone()[0] == "procesando"

    repositorio_outbox.marcar_enviada(
        con, "evento-1", "2026-11-23T10:08:00+00:00",
        reclamo_id=segundo_worker["reclamo_id"],
    )
    assert con.execute(
        "SELECT estado FROM notificaciones_outbox"
    ).fetchone()[0] == "enviada"



def test_renovar_reclamo_extiende_lease_sin_permitir_reclamo_prematuro(monkeypatch):
    monkeypatch.setattr(repositorio_outbox, "bloquear_recurso", lambda *_: None)
    con = _conexion()
    _encolar(con)
    inicio = datetime(2026, 11, 23, 10, 0, tzinfo=timezone.utc)
    evento = repositorio_outbox.reclamar_siguiente(con, inicio)

    assert repositorio_outbox.renovar_reclamo(
        con, evento["id"], evento["reclamo_id"],
        datetime(2026, 11, 23, 10, 4, tzinfo=timezone.utc),
    )
    assert repositorio_outbox.reclamar_siguiente(
        con, datetime(2026, 11, 23, 10, 6, tzinfo=timezone.utc),
    ) is None
    assert repositorio_outbox.reclamar_siguiente(
        con, datetime(2026, 11, 23, 10, 10, tzinfo=timezone.utc),
    ) is not None


def test_esquema_migra_outbox_existente_sin_reclamo_id():
    from modulos.notificaciones.persistencia.esquema import crear_tablas_notificaciones

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute("CREATE TABLE usuarios (google_id TEXT PRIMARY KEY)")
    con.execute(
        """CREATE TABLE notificaciones_outbox (
            id TEXT PRIMARY KEY, usuario_id TEXT NOT NULL, titulo TEXT NOT NULL,
            cuerpo TEXT NOT NULL, datos TEXT NOT NULL DEFAULT '{}',
            estado TEXT NOT NULL DEFAULT 'pendiente',
            intentos INTEGER NOT NULL DEFAULT 0, disponible_en TEXT NOT NULL,
            creada_en TEXT NOT NULL, procesada_en TEXT, ultimo_error TEXT
        )"""
    )
    con.execute(
        """CREATE INDEX idx_notificaciones_outbox_pendientes
           ON notificaciones_outbox (estado, disponible_en, creada_en)"""
    )

    crear_tablas_notificaciones(con)
    crear_tablas_notificaciones(con)

    columnas = {
        fila["name"]
        for fila in con.execute("PRAGMA table_info(notificaciones_outbox)")
    }
    assert "reclamo_id" in columnas
    indices = {
        fila["name"] for fila in con.execute(
            "PRAGMA index_list(notificaciones_outbox)"
        )
    }
    assert "idx_notificaciones_outbox_reclamables" in indices
    assert "idx_notificaciones_outbox_pendientes" not in indices
    con.close()



def test_worker_outbox_inicia_concurrencia_configurada(monkeypatch):
    from modulos.notificaciones import trabajador_outbox

    monkeypatch.setattr(trabajador_outbox, "_hilos", [])
    monkeypatch.setattr(
        trabajador_outbox, "_ejecutar",
        lambda: trabajador_outbox._detener.wait(),
    )
    monkeypatch.setenv("NOTIFICACIONES_OUTBOX_CONCURRENCIA", "3")

    trabajador_outbox.iniciar_worker_outbox()
    assert len(trabajador_outbox._hilos) == 3
    assert all(hilo.is_alive() for hilo in trabajador_outbox._hilos)

    trabajador_outbox.detener_worker_outbox()
    assert trabajador_outbox._hilos == []


def test_worker_outbox_no_duplica_consumidores_con_inicios_concurrentes(monkeypatch):
    import threading
    from modulos.notificaciones import trabajador_outbox

    monkeypatch.setattr(trabajador_outbox, "_hilos", [])
    monkeypatch.setenv("NOTIFICACIONES_OUTBOX_CONCURRENCIA", "2")
    permitir_cierre = threading.Event()
    barrera = threading.Barrier(6)
    monkeypatch.setattr(
        trabajador_outbox, "_ejecutar",
        lambda: permitir_cierre.wait(timeout=2),
    )

    def iniciar():
        barrera.wait()
        trabajador_outbox.iniciar_worker_outbox()

    iniciadores = [
        threading.Thread(target=iniciar) for _ in range(6)
    ]
    for hilo in iniciadores:
        hilo.start()
    for hilo in iniciadores:
        hilo.join(timeout=3)

    assert all(not hilo.is_alive() for hilo in iniciadores)
    assert len(trabajador_outbox._hilos) == 2
    assert all(hilo.is_alive() for hilo in trabajador_outbox._hilos)

    permitir_cierre.set()
    trabajador_outbox.detener_worker_outbox()
    assert trabajador_outbox._hilos == []


def test_worker_outbox_rechaza_concurrencia_fuera_de_rango(monkeypatch):
    from modulos.notificaciones import trabajador_outbox

    monkeypatch.setenv("NOTIFICACIONES_OUTBOX_CONCURRENCIA", "9")
    try:
        trabajador_outbox._cantidad_workers_outbox()
    except RuntimeError as error:
        assert "entre 1 y 8" in str(error)
    else:
        raise AssertionError("Se aceptó una concurrencia fuera del límite.")



def test_limpieza_outbox_borra_solo_entregas_exitosas_antiguas_en_lotes(monkeypatch):
    monkeypatch.setattr(repositorio_outbox, "bloquear_recurso", lambda *_: None)
    con = _conexion()
    for evento_id, estado, procesada_en in (
        ("enviada-antigua-1", "enviada", "2026-01-01T00:00:00+00:00"),
        ("enviada-antigua-2", "enviada", "2026-01-02T00:00:00+00:00"),
        ("enviada-antigua-3", "enviada", "2026-01-03T00:00:00+00:00"),
        ("enviada-reciente", "enviada", "2026-11-20T00:00:00+00:00"),
        ("pendiente-antigua", "pendiente", None),
        ("fallida-antigua", "fallida", "2026-01-01T00:00:00+00:00"),
    ):
        _encolar(con, evento_id)
        con.execute(
            """UPDATE notificaciones_outbox
               SET estado = ?, procesada_en = ? WHERE id = ?""",
            (estado, procesada_en, evento_id),
        )
        con.execute(
            """INSERT INTO notificaciones_outbox_destinos (evento_id, preparado_en)
               VALUES (?, '2026-01-01T00:00:00+00:00')""",
            (evento_id,),
        )
        con.execute(
            """INSERT INTO notificaciones_outbox_dispositivos
               (evento_id, token_hash, actualizado_en)
               VALUES (?, ?, '2026-01-01T00:00:00+00:00')""",
            (evento_id, "hash-" + evento_id),
        )

    consultas = []
    con.set_trace_callback(consultas.append)
    eliminadas = repositorio_outbox.limpiar_entregas_completadas(
        con, "2026-02-01T00:00:00+00:00", limite=2,
    )

    assert len([
        consulta for consulta in consultas
        if consulta.lstrip().upper().startswith("DELETE FROM")
    ]) == 3
    assert eliminadas == 2
    restantes = {
        fila["id"] for fila in con.execute(
            "SELECT id FROM notificaciones_outbox"
        ).fetchall()
    }
    assert restantes == {
        "enviada-antigua-3", "enviada-reciente",
        "pendiente-antigua", "fallida-antigua",
    }
    dispositivos = {
        fila["evento_id"] for fila in con.execute(
            "SELECT evento_id FROM notificaciones_outbox_dispositivos"
        ).fetchall()
    }
    assert "enviada-antigua-1" not in dispositivos
    assert "enviada-antigua-2" not in dispositivos
    con.close()


def test_limpieza_outbox_rechaza_limites_no_seguros():
    con = _conexion()
    try:
        repositorio_outbox.limpiar_entregas_completadas(
            con, "2026-01-01T00:00:00+00:00", limite=0,
        )
    except ValueError as error:
        assert "entre 1 y 10000" in str(error)
    else:
        raise AssertionError("Se aceptó un límite de limpieza inválido.")
    con.close()



def test_limpieza_outbox_usa_bloqueo_compartido_entre_replicas(monkeypatch):
    llamadas = []
    monkeypatch.setattr(
        repositorio_outbox, "bloquear_recurso",
        lambda _con, recurso: llamadas.append(recurso),
    )
    con = _conexion()
    _encolar(con)
    con.execute(
        """UPDATE notificaciones_outbox
           SET estado = 'enviada', procesada_en = '2026-01-01T00:00:00+00:00'
           WHERE id = 'evento-1'"""
    )

    assert repositorio_outbox.limpiar_entregas_completadas(
        con, "2026-02-01T00:00:00+00:00",
    ) == 1
    assert llamadas == ["notificaciones-outbox-limpieza"]
    con.close()

def test_normalizar_tokens_descarta_vacios_y_deduplica_espacios():
    from modulos.notificaciones.trabajador_outbox import (
        _hash_token, _normalizar_tokens,
    )

    destinos = _normalizar_tokens([
        " expo-token-1 ", "expo-token-1", "", "   ", None, 123,
        "expo-token-2",
    ])

    assert destinos == {
        _hash_token("expo-token-1"): "expo-token-1",
        _hash_token("expo-token-2"): "expo-token-2",
    }


def test_normalizar_tokens_admite_respuesta_nula_y_token_unico():
    from modulos.notificaciones.trabajador_outbox import (
        _hash_token, _normalizar_tokens,
    )

    assert _normalizar_tokens(None) == {}
    assert _normalizar_tokens(" expo-token ") == {
        _hash_token("expo-token"): "expo-token",
    }


def test_busqueda_outbox_vencida_usa_indice_parcial_y_orden_estable():
    from modulos.notificaciones.persistencia.esquema import crear_tablas_notificaciones

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute("CREATE TABLE usuarios (google_id TEXT PRIMARY KEY)")
    crear_tablas_notificaciones(con)

    filas = []
    for indice in range(12000):
        estado = (
            "pendiente" if indice % 4 == 0
            else "procesando" if indice % 4 == 1
            else "enviada" if indice % 4 == 2
            else "fallida"
        )
        disponible = (
            "2026-11-23T00:00:00+00:00"
            if indice % 5 else "2026-11-25T00:00:00+00:00"
        )
        filas.append((
            f"evento-{indice:05d}", "usuario-1", "Título", "Cuerpo", "{}",
            estado, indice % 8, disponible, f"2026-11-{(indice % 28) + 1:02d}T00:00:00+00:00",
        ))
    con.executemany(
        """INSERT INTO notificaciones_outbox
           (id, usuario_id, titulo, cuerpo, datos, estado, intentos,
            disponible_en, creada_en)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        filas,
    )
    con.execute("ANALYZE")

    plan = con.execute(
        """EXPLAIN QUERY PLAN
           SELECT * FROM notificaciones_outbox
           WHERE estado IN ('pendiente', 'procesando')
             AND intentos < ?
             AND disponible_en <= ?
           ORDER BY disponible_en, creada_en, id
           LIMIT 1""",
        (8, "2026-11-24T00:00:00+00:00"),
    ).fetchall()
    detalle = " ".join(str(fila["detail"]) for fila in plan)

    assert "idx_notificaciones_outbox_reclamables" in detalle
    assert "TEMP B-TREE FOR ORDER BY" not in detalle.upper()

    con.close()


def test_reclamo_prioriza_evento_vencido_mas_antiguo_por_disponibilidad(monkeypatch):
    monkeypatch.setattr(repositorio_outbox, "bloquear_recurso", lambda *_: None)
    con = _conexion()
    _encolar(con, "creado-primero", "2026-11-01T00:00:00+00:00")
    _encolar(con, "disponible-primero", "2026-11-02T00:00:00+00:00")
    con.execute(
        """UPDATE notificaciones_outbox
           SET disponible_en = '2026-11-23T11:00:00+00:00'
           WHERE id = 'creado-primero'"""
    )
    con.execute(
        """UPDATE notificaciones_outbox
           SET disponible_en = '2026-11-23T09:00:00+00:00'
           WHERE id = 'disponible-primero'"""
    )

    evento = repositorio_outbox.reclamar_siguiente(
        con, datetime(2026, 11, 23, 12, 0, tzinfo=timezone.utc),
    )

    assert evento["id"] == "disponible-primero"
    con.close()


def test_baja_de_cuenta_purga_outbox_y_pushes_de_recursos_eliminados(monkeypatch):
    from modulos.notificaciones import limpieza_cuenta
    from modulos.notificaciones.persistencia.esquema import (
        crear_tablas_notificaciones,
        crear_tablas_push,
    )

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute("CREATE TABLE usuarios (google_id TEXT PRIMARY KEY)")
    con.executemany(
        "INSERT INTO usuarios (google_id) VALUES (?)",
        [("usuario-baja",), ("usuario-ajeno",)],
    )
    crear_tablas_notificaciones(con)
    crear_tablas_push(con)

    con.executescript(
        """
        CREATE TABLE viajes (id TEXT PRIMARY KEY, conductor_id TEXT);
        INSERT INTO viajes VALUES
            ('viaje-eliminado', 'usuario-baja'),
            ('viaje-preservado', 'otro-conductor');
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY, pasajero_id TEXT, viaje_id TEXT
        );
        CREATE TABLE paquetes (
            id TEXT PRIMARY KEY, usuario_id TEXT, viaje_id TEXT
        );
        CREATE TABLE eventos (id TEXT PRIMARY KEY, creador_id TEXT);
        """
    )

    eventos = (
        ("evento-pendiente-baja", "usuario-baja", "pendiente"),
        ("evento-procesando-baja", "usuario-baja", "procesando"),
        ("evento-fallido-baja", "usuario-baja", "fallida"),
        ("evento-enviado-baja", "usuario-baja", "enviada"),
        ("notificacion-baja", "usuario-baja", "pendiente"),
        ("notificacion-recurso", "usuario-ajeno", "pendiente"),
        ("notificacion-ajena", "usuario-ajeno", "pendiente"),
    )
    for evento_id, usuario_id, estado in eventos:
        repositorio_outbox.encolar(
            con,
            evento_id=evento_id,
            usuario_id=usuario_id,
            titulo="Notificación privada",
            cuerpo="Contenido asociado a la cuenta",
            datos={"referencia": evento_id},
            creada_en="2026-11-24T10:00:00+00:00",
        )
        con.execute(
            "UPDATE notificaciones_outbox SET estado = ? WHERE id = ?",
            (estado, evento_id),
        )
        con.execute(
            """INSERT INTO notificaciones_outbox_destinos (evento_id, preparado_en)
               VALUES (?, '2026-11-24T10:00:00+00:00')""",
            (evento_id,),
        )
        con.execute(
            """INSERT INTO notificaciones_outbox_dispositivos
               (evento_id, token_hash, actualizado_en)
               VALUES (?, ?, '2026-11-24T10:00:00+00:00')""",
            (evento_id, "hash-" + evento_id),
        )

    con.execute(
        """UPDATE notificaciones_outbox SET reclamo_id = 'lease-baja'
           WHERE id = 'evento-procesando-baja'"""
    )
    notificaciones = (
        ("notificacion-baja", "usuario-baja", "chat-1"),
        ("notificacion-recurso", "usuario-ajeno", "viaje-eliminado"),
        ("notificacion-ajena", "usuario-ajeno", "viaje-preservado"),
    )
    for notificacion_id, usuario_id, referencia_id in notificaciones:
        con.execute(
            """INSERT INTO notificaciones
               (id, usuario_id, tipo, titulo, cuerpo, referencia_tipo, referencia_id, creado)
               VALUES (?, ?, 'mensaje', 'Título', 'Cuerpo', 'viaje', ?, ?)""",
            (
                notificacion_id, usuario_id, referencia_id,
                "2026-11-24T10:00:00+00:00",
            ),
        )
    for usuario_id in ("usuario-baja", "usuario-ajeno"):
        con.execute(
            """INSERT INTO tokens_push (token, usuario_id, plataforma, creado, actualizado)
               VALUES (?, ?, 'ios', '2026-11-24', '2026-11-24')""",
            ("ExpoPushToken[" + usuario_id + "]", usuario_id),
        )

    # Las tablas de ubicación pertenecen a otro subdominio; la prueba se
    # concentra en la sincronización bandeja/outbox de la baja y los recursos.
    monkeypatch.setattr(
        limpieza_cuenta, "_eliminar_notificaciones_ubicacion", lambda *_: None,
    )

    limpieza_cuenta.eliminar_referencias_de_cuenta(con, "usuario-baja")

    restantes = con.execute(
        "SELECT id, usuario_id FROM notificaciones_outbox ORDER BY id"
    ).fetchall()
    assert [tuple(fila) for fila in restantes] == [
        ("notificacion-ajena", "usuario-ajeno"),
    ]
    assert {
        fila["evento_id"]
        for fila in con.execute(
            "SELECT evento_id FROM notificaciones_outbox_destinos"
        ).fetchall()
    } == {"notificacion-ajena"}
    assert {
        fila["evento_id"]
        for fila in con.execute(
            "SELECT evento_id FROM notificaciones_outbox_dispositivos"
        ).fetchall()
    } == {"notificacion-ajena"}
    assert con.execute(
        "SELECT id FROM notificaciones"
    ).fetchall()[0]["id"] == "notificacion-ajena"
    assert con.execute(
        "SELECT usuario_id FROM tokens_push"
    ).fetchall()[0]["usuario_id"] == "usuario-ajeno"

    # Un worker que conservaba un claim de la cuenta dada de baja ya no puede
    # renovar el lease ni continuar el despacho del evento eliminado.
    assert not repositorio_outbox.renovar_reclamo(
        con, "evento-procesando-baja", "lease-baja",
        datetime(2026, 11, 24, 10, 5, tzinfo=timezone.utc),
    )
    con.close()




def test_reclamar_postgres_usa_skip_locked_sin_bloqueo_global(monkeypatch):
    """Los workers PostgreSQL se coordinan por fila, no con un lock global."""
    class Resultado:
        def __init__(self, fila=None, rowcount=1):
            self._fila = fila
            self.rowcount = rowcount

        def fetchone(self):
            return self._fila

    class ConexionFalsa:
        def __init__(self):
            self.consultas = []

        def execute(self, consulta, parametros=()):
            self.consultas.append(consulta)
            if consulta.lstrip().startswith("SELECT * FROM notificaciones_outbox"):
                return Resultado({
                    "id": "evento-postgres",
                    "intentos": 0,
                    "datos": "{}",
                })
            return Resultado(rowcount=1)

    bloqueos = []
    monkeypatch.setattr(repositorio_outbox, "usa_postgres", True)
    monkeypatch.setattr(
        repositorio_outbox, "bloquear_recurso",
        lambda *args: bloqueos.append(args),
    )
    con = ConexionFalsa()

    evento = repositorio_outbox.reclamar_siguiente(
        con, datetime(2026, 11, 24, 10, 0, tzinfo=timezone.utc),
    )

    consulta_reclamable = next(
        consulta for consulta in con.consultas
        if consulta.lstrip().startswith("SELECT * FROM notificaciones_outbox")
    )
    assert "FOR UPDATE SKIP LOCKED" in consulta_reclamable
    consulta_recuperacion = next(
        consulta for consulta in con.consultas
        if "WITH agotados AS" in consulta
    )
    assert "LIMIT ?" in consulta_recuperacion
    assert "FOR UPDATE SKIP LOCKED" in consulta_recuperacion
    assert bloqueos == []
    assert evento["id"] == "evento-postgres"
    assert evento["intentos"] == 1
    assert evento["reclamo_id"]


def test_reclamar_sqlite_conserva_bloqueo_de_recurso(monkeypatch):
    bloqueos = []
    monkeypatch.setattr(repositorio_outbox, "usa_postgres", False)
    monkeypatch.setattr(
        repositorio_outbox, "bloquear_recurso",
        lambda con, recurso: bloqueos.append(recurso),
    )
    con = _conexion()
    _encolar(con)

    evento = repositorio_outbox.reclamar_siguiente(
        con, datetime(2026, 11, 24, 10, 0, tzinfo=timezone.utc),
    )

    assert evento["id"] == "evento-1"
    assert bloqueos == ["notificaciones-outbox"]
    con.close()



def test_reclamar_cierra_leases_agotados_vencidos_en_sqlite(monkeypatch):
    monkeypatch.setattr(repositorio_outbox, "usa_postgres", False)
    monkeypatch.setattr(repositorio_outbox, "bloquear_recurso", lambda *_: None)
    con = _conexion()
    _encolar(con)
    con.execute(
        """UPDATE notificaciones_outbox
           SET estado = 'procesando', intentos = 8,
               disponible_en = '2026-11-24T09:00:00+00:00',
               reclamo_id = 'lease-expirado'
           WHERE id = 'evento-1'"""
    )

    evento = repositorio_outbox.reclamar_siguiente(
        con, datetime(2026, 11, 24, 10, 0, tzinfo=timezone.utc),
    )

    fila = con.execute(
        """SELECT estado, reclamo_id, ultimo_error
           FROM notificaciones_outbox WHERE id = 'evento-1'"""
    ).fetchone()
    assert evento is None
    assert fila["estado"] == "fallida"
    assert fila["reclamo_id"] is None
    assert "Se agotaron los intentos" in fila["ultimo_error"]
    con.close()
