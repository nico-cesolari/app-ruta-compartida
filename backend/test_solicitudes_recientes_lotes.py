# Archivo: backend/test_solicitudes_recientes_lotes.py
"""Pruebas del registro HTTP por lotes y su cola acotada."""

from __future__ import annotations

import queue
import threading
from contextlib import contextmanager

from modulos.observabilidad import solicitudes_recientes as telemetria


def _registro(request_id: str = "request-1") -> dict:
    return {
        "request_id": request_id,
        "method": "POST",
        "path": "/mobile/viajes/{viaje_id}",
        "status_code": 201,
        "duration_ms": 12.345,
        "created_at": "2026-11-23T20:00:00+00:00",
        "authorization": "no-debe-persistirse",
        "body": {"dato": "sensible"},
    }


def test_normalizador_conserva_solo_metadatos_permitidos():
    normalizado = telemetria._normalizar_solicitud(_registro())

    assert normalizado == {
        "request_id": "request-1",
        "metodo": "POST",
        "ruta": "/mobile/viajes/{viaje_id}",
        "estado_http": 201,
        "duracion_ms": 12.35,
        "creado": "2026-11-23T20:00:00+00:00",
        "origen_hmac": None,
        "app_version": None,
        "plataforma": None,
    }
    assert "authorization" not in normalizado
    assert "body" not in normalizado


def test_persistencia_de_lote_usa_una_conexion_y_una_poda(monkeypatch):
    llamadas = []
    conexiones = []

    class ConexionFalsa:
        def executemany(self, consulta, parametros):
            filas = list(parametros)
            llamadas.append(("executemany", consulta, filas))

        def execute(self, consulta, parametros=()):
            llamadas.append(("execute", consulta, parametros))

    @contextmanager
    def conexion_falsa():
        conexiones.append(True)
        yield ConexionFalsa()

    monkeypatch.setattr(telemetria, "conexion", conexion_falsa)
    elementos = [
        telemetria._normalizar_solicitud(_registro("request-1")),
        telemetria._normalizar_solicitud(_registro("request-2")),
        telemetria._normalizar_solicitud(_registro("request-3")),
    ]

    telemetria._persistir_lote(elementos)

    inserciones = [
        llamada for llamada in llamadas
        if llamada[0] == "executemany"
        and "INSERT INTO solicitudes_http_recientes" in llamada[1]
    ]
    podas = [
        llamada for llamada in llamadas
        if llamada[0] == "execute"
        and "DELETE FROM solicitudes_http_recientes" in llamada[1]
    ]
    assert len(conexiones) == 1
    assert len(inserciones) == 1
    assert len(inserciones[0][2]) == 3
    assert len(podas) == 1


def test_cola_llena_descarta_el_mas_antiguo_y_conserva_el_reciente(monkeypatch):
    cola = queue.Queue(maxsize=1)
    monkeypatch.setattr(telemetria, "_COLA", cola)
    monkeypatch.setattr(telemetria, "_DESCARTADAS", 0)

    assert telemetria.encolar_solicitud(_registro("anterior")) is True
    assert telemetria.encolar_solicitud(_registro("reciente")) is True

    assert cola.qsize() == 1
    assert cola.get_nowait()["request_id"] == "reciente"
    cola.task_done()
    assert telemetria.cantidad_solicitudes_descartadas() == 1


def test_apagado_descarta_cola_restante_despues_de_lotes_acotados(monkeypatch):
    cola = queue.Queue()
    for indice in range(125):
        cola.put({"request_id": str(indice)})

    detener = threading.Event()
    detener.set()
    procesados = []
    monkeypatch.setattr(telemetria, "_COLA", cola)
    monkeypatch.setattr(telemetria, "_DETENER", detener)
    monkeypatch.setattr(telemetria, "_MAXIMO_LOTE", 25)
    monkeypatch.setattr(telemetria, "_MAXIMO_LOTES_APAGADO", 1)
    monkeypatch.setattr(telemetria, "_DESCARTADAS", 0)
    monkeypatch.setattr(
        telemetria, "_persistir_con_reintentos",
        lambda lote: procesados.extend(lote) or True,
    )

    telemetria._ejecutar_worker()

    assert len(procesados) == 25
    assert cola.empty()
    assert telemetria.cantidad_solicitudes_descartadas() == 100



def test_resumen_http_identifica_rutas_lentas_y_con_errores(monkeypatch):
    registros = [
        {
            "request_id": "r1", "method": "GET",
            "path": "/mobile/viajes", "status_code": 200,
            "duration_ms": 20, "created_at": "2026-11-23T20:00:00+00:00",
        },
        {
            "request_id": "r2", "method": "GET",
            "path": "/mobile/viajes", "status_code": 200,
            "duration_ms": 30, "created_at": "2026-11-23T20:00:01+00:00",
        },
        {
            "request_id": "r3", "method": "POST",
            "path": "/mobile/pagos", "status_code": 500,
            "duration_ms": 900, "created_at": "2026-11-23T20:00:02+00:00",
        },
        {
            "request_id": "r4", "method": "POST",
            "path": "/mobile/pagos", "status_code": 422,
            "duration_ms": 700, "created_at": "2026-11-23T20:00:03+00:00",
        },
    ]
    monkeypatch.setattr(telemetria, "_obtener_registros", lambda: registros)

    resumen = telemetria.resumen_solicitudes()

    assert resumen["rutas_mas_lentas"][0]["ruta"] == "/mobile/pagos"
    assert resumen["rutas_mas_lentas"][0]["p95_ms"] == 900
    assert resumen["rutas_con_mas_errores"][0]["ruta"] == "/mobile/pagos"
    assert resumen["rutas_con_mas_errores"][0]["errores_servidor"] == 1
    assert resumen["rutas_con_mas_errores"][0]["errores_cliente"] == 1



def test_detener_worker_solicitudes_senala_cierre_bajo_lock(monkeypatch):
    """El apagado debe serializar la señal con el arranque del worker."""
    import threading

    class CandadoObservado:
        def __init__(self):
            self._candado = threading.Lock()
            self.adquirido = False

        def __enter__(self):
            self._candado.acquire()
            self.adquirido = True

        def __exit__(self, *_args):
            self.adquirido = False
            self._candado.release()

    class EventoObservado:
        def __init__(self, candado):
            self.candado = candado
            self.activado = False

        def set(self):
            assert self.candado.adquirido
            self.activado = True

    candado = CandadoObservado()
    evento = EventoObservado(candado)
    monkeypatch.setattr(telemetria, "_HILO_LOCK", candado)
    monkeypatch.setattr(telemetria, "_DETENER", evento)
    monkeypatch.setattr(telemetria, "_HILO", None)

    telemetria.detener_worker_solicitudes()

    assert evento.activado is True



def test_detener_worker_solicitudes_espera_al_hilo_bajo_lock(monkeypatch):
    """El arranque no debe intercalarse entre la señal y el join."""
    import threading

    class CandadoObservado:
        def __init__(self):
            self._candado = threading.Lock()
            self.adquirido = False

        def __enter__(self):
            self._candado.acquire()
            self.adquirido = True

        def __exit__(self, *_args):
            self.adquirido = False
            self._candado.release()

    class EventoObservado:
        def __init__(self):
            self.activado = False

        def set(self):
            self.activado = True

    class HiloObservado:
        def __init__(self, candado, evento):
            self.candado = candado
            self.evento = evento
            self.vivo = True
            self.timeout_recibido = None

        def join(self, timeout):
            assert self.candado.adquirido
            assert self.evento.activado
            self.timeout_recibido = timeout
            self.vivo = False

        def is_alive(self):
            return self.vivo

    candado = CandadoObservado()
    evento = EventoObservado()
    hilo = HiloObservado(candado, evento)
    monkeypatch.setattr(telemetria, "_HILO_LOCK", candado)
    monkeypatch.setattr(telemetria, "_DETENER", evento)
    monkeypatch.setattr(telemetria, "_HILO", hilo)

    telemetria.detener_worker_solicitudes()

    assert hilo.timeout_recibido == 15
    assert telemetria._HILO is None
