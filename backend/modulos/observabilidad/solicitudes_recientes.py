# Archivo: backend/modulos/observabilidad/solicitudes_recientes.py
"""Registro persistente y acotado de solicitudes HTTP para diagnóstico."""
from __future__ import annotations

import logging
import math
import os
import queue
import re
import threading
import time
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

from compartido.persistencia import conexion

_LOG = logging.getLogger("ruta.http.telemetria")
_CAPACIDAD = 300
_CAPACIDAD_COLA = 2_000
_MAXIMO_LOTE = 50
_MAXIMO_LOTES_APAGADO = 4
_ESPERA_LOTE_SEGUNDOS = 0.25
_METODOS_PERMITIDOS = {"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"}
_COLA: queue.Queue[dict[str, Any]] = queue.Queue(maxsize=_CAPACIDAD_COLA)
_DETENER = threading.Event()
_HILO: threading.Thread | None = None
_HILO_LOCK = threading.Lock()
_ESTADO_LOCK = threading.Lock()
_DESCARTADAS = 0
_ULTIMA_LIMPIEZA_METRICAS: float | None = None
_LOCK_LIMPIEZA_METRICAS = threading.Lock()
_RETENCION_METRICAS_DIAS = 16
_HISTOGRAMA_METRICAS = (
    "latencia_le_10", "latencia_le_25", "latencia_le_50",
    "latencia_le_100", "latencia_le_250", "latencia_le_500",
    "latencia_le_1000", "latencia_le_2500", "latencia_le_5000",
    "latencia_le_10000", "latencia_mayor_10000",
)
_LIMITE_HISTOGRAMA_METRICAS = (10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000)


def _normalizar_solicitud(registro: dict[str, Any]) -> dict[str, Any] | None:
    """Valida y reduce un registro HTTP a los únicos campos persistibles."""
    campos_permitidos = {
        "request_id", "method", "path", "status_code", "duration_ms", "created_at",
        "origen_hmac", "app_version", "plataforma",
    }
    elemento = {clave: registro.get(clave) for clave in campos_permitidos}
    metodo = str(elemento.get("method") or "").upper()
    if metodo not in _METODOS_PERMITIDOS:
        metodo = "GET"

    ruta = str(elemento.get("path") or "")
    if not ruta.startswith("/") or "?" in ruta or "#" in ruta:
        ruta = "<unmatched>"

    try:
        estado = int(elemento.get("status_code") or 0)
    except (TypeError, ValueError, OverflowError):
        estado = 0
    estado = max(0, min(estado, 599))

    try:
        duracion = float(elemento.get("duration_ms") or 0)
        if not math.isfinite(duracion):
            duracion = 0.0
    except (TypeError, ValueError, OverflowError):
        duracion = 0.0

    request_id = str(elemento.get("request_id") or "")[:128]
    creado = str(elemento.get("created_at") or "")[:40]
    origen_hmac = str(elemento.get("origen_hmac") or "").lower()
    app_version = str(elemento.get("app_version") or "").strip()[:40]
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9.+_-]{0,39}", app_version):
        app_version = ""
    plataforma = str(elemento.get("plataforma") or "").strip().lower()
    if plataforma not in {"ios", "android", "web"}:
        plataforma = ""
    if not creado:
        return None
    if not re.fullmatch(r"[a-f0-9]{16}", origen_hmac):
        origen_hmac = ""

    return {
        "request_id": request_id,
        "metodo": metodo,
        "ruta": ruta[:300],
        "estado_http": estado,
        "duracion_ms": max(0.0, round(duracion, 2)),
        "creado": creado,
        "origen_hmac": origen_hmac or None,
        "app_version": app_version or None,
        "plataforma": plataforma or None,
    }


def _bucket_minuto(creado: str) -> str | None:
    """Normaliza la fecha del request al minuto UTC."""
    try:
        fecha = datetime.fromisoformat(str(creado).replace("Z", "+00:00"))
        if fecha.tzinfo is None:
            fecha = fecha.replace(tzinfo=timezone.utc)
        return fecha.astimezone(timezone.utc).replace(
            second=0, microsecond=0,
        ).isoformat(timespec="minutes")
    except (TypeError, ValueError, OverflowError):
        return None


def _normalizar_ruta_agregada(ruta: str) -> str:
    """Reduce IDs de segmentos para evitar cardinalidad y datos identificables en agregados."""
    segmentos = []
    for segmento in ruta.split("/"):
        es_numerico = bool(re.fullmatch(r"\d{3,}", segmento))
        es_uuid_o_hash = bool(
            re.fullmatch(
                r"(?:[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}|[a-f0-9]{20,})",
                segmento,
                re.IGNORECASE,
            )
        )
        segmentos.append("{id}" if es_numerico or es_uuid_o_hash else segmento[:80])
    return "/".join(segmentos)[:300]


def _agregar_metricas_lote(con, elementos: list[dict[str, Any]]) -> None:
    """Acumula una sola escritura por minuto/ruta y versión/plataforma."""
    captura = os.getenv("RUTA_COMPARTIDA_ADMIN_METRICAS_CAPTURA_ENABLED", "true").strip().lower()
    if captura in {"0", "false", "no", "off"}:
        return
    por_ruta: dict[tuple[str, str], dict[str, Any]] = {}
    por_version: dict[tuple[str, str, str], int] = {}
    for elemento in elementos:
        bucket = _bucket_minuto(elemento["creado"])
        if bucket is None:
            continue
        ruta = _normalizar_ruta_agregada(str(elemento["ruta"]))
        clave = (bucket, ruta)
        grupo = por_ruta.setdefault(
            clave,
            {
                "solicitudes": 0, "errores_4xx": 0, "errores_5xx": 0,
                "suma_duracion_ms": 0.0, "maxima_duracion_ms": 0.0,
                "histograma": [0] * len(_HISTOGRAMA_METRICAS),
            },
        )
        grupo["solicitudes"] += 1
        estado = int(elemento["estado_http"])
        if 400 <= estado < 500:
            grupo["errores_4xx"] += 1
        elif estado >= 500:
            grupo["errores_5xx"] += 1
        duracion = max(0.0, float(elemento["duracion_ms"]))
        grupo["suma_duracion_ms"] += duracion
        grupo["maxima_duracion_ms"] = max(grupo["maxima_duracion_ms"], duracion)
        indice = next(
            (i for i, limite in enumerate(_LIMITE_HISTOGRAMA_METRICAS)
             if duracion <= limite),
            len(_HISTOGRAMA_METRICAS) - 1,
        )
        grupo["histograma"][indice] += 1

        version = elemento.get("app_version")
        plataforma = elemento.get("plataforma")
        if version and plataforma:
            clave_version = (bucket, plataforma, version)
            por_version[clave_version] = por_version.get(clave_version, 0) + 1

    columnas_histograma = ", ".join(_HISTOGRAMA_METRICAS)
    placeholders_metricas = ", ".join("?" for _ in range(7 + len(_HISTOGRAMA_METRICAS)))
    actualizaciones = [
        "solicitudes = solicitudes_http_metricas_minuto.solicitudes + excluded.solicitudes",
        "errores_4xx = solicitudes_http_metricas_minuto.errores_4xx + excluded.errores_4xx",
        "errores_5xx = solicitudes_http_metricas_minuto.errores_5xx + excluded.errores_5xx",
        "suma_duracion_ms = solicitudes_http_metricas_minuto.suma_duracion_ms + excluded.suma_duracion_ms",
        "maxima_duracion_ms = CASE WHEN solicitudes_http_metricas_minuto.maxima_duracion_ms > excluded.maxima_duracion_ms THEN solicitudes_http_metricas_minuto.maxima_duracion_ms ELSE excluded.maxima_duracion_ms END",
    ]
    actualizaciones.extend(
        f"{campo} = solicitudes_http_metricas_minuto.{campo} + excluded.{campo}"
        for campo in _HISTOGRAMA_METRICAS
    )
    if por_ruta:
        con.executemany(
            f"""INSERT INTO solicitudes_http_metricas_minuto
                (bucket_minuto, ruta, solicitudes, errores_4xx, errores_5xx,
                 suma_duracion_ms, maxima_duracion_ms, {columnas_histograma})
                VALUES ({placeholders_metricas})
                ON CONFLICT (bucket_minuto, ruta) DO UPDATE SET
                {", ".join(actualizaciones)}""",
            [
                (
                    bucket, ruta, grupo["solicitudes"], grupo["errores_4xx"],
                    grupo["errores_5xx"], grupo["suma_duracion_ms"],
                    grupo["maxima_duracion_ms"], *grupo["histograma"],
                )
                for (bucket, ruta), grupo in por_ruta.items()
            ],
        )
    if por_version:
        con.executemany(
            """INSERT INTO versiones_app_metricas_minuto
               (bucket_minuto, plataforma, version, solicitudes)
               VALUES (?, ?, ?, ?)
               ON CONFLICT (bucket_minuto, plataforma, version) DO UPDATE SET
               solicitudes = versiones_app_metricas_minuto.solicitudes + excluded.solicitudes""",
            [
                (bucket, plataforma, version, cantidad)
                for (bucket, plataforma, version), cantidad in por_version.items()
            ],
        )
    global _ULTIMA_LIMPIEZA_METRICAS
    ahora_monotonic = time.monotonic()
    with _LOCK_LIMPIEZA_METRICAS:
        limpiar = (
            _ULTIMA_LIMPIEZA_METRICAS is None
            or ahora_monotonic - _ULTIMA_LIMPIEZA_METRICAS >= 6 * 60 * 60
        )
        if limpiar:
            _ULTIMA_LIMPIEZA_METRICAS = ahora_monotonic
    if limpiar:
        corte = (
            datetime.now(timezone.utc) - timedelta(days=_RETENCION_METRICAS_DIAS)
        ).isoformat(timespec="minutes")
        con.execute(
            "DELETE FROM solicitudes_http_metricas_minuto WHERE bucket_minuto < ?",
            (corte,),
        )
        con.execute(
            "DELETE FROM versiones_app_metricas_minuto WHERE bucket_minuto < ?",
            (corte,),
        )


def _persistir_lote(elementos: list[dict[str, Any]]) -> None:
    """Persiste hasta 50 registros con un solo commit y una sola poda."""
    if not elementos:
        return
    with conexion() as con:
        con.executemany(
            """INSERT INTO solicitudes_http_recientes
               (id, request_id, metodo, ruta, estado_http, duracion_ms, creado)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            [
                (
                    uuid.uuid4().hex,
                    elemento["request_id"],
                    elemento["metodo"],
                    elemento["ruta"],
                    elemento["estado_http"],
                    elemento["duracion_ms"],
                    elemento["creado"],
                )
                for elemento in elementos
            ],
        )
        enlaces_origen = [
            (elemento["request_id"], elemento["creado"], elemento["origen_hmac"])
            for elemento in elementos
            if elemento.get("origen_hmac")
        ]
        if enlaces_origen:
            con.executemany(
                """INSERT INTO solicitudes_http_origenes
                   (request_id, creado, origen_hmac)
                   VALUES (?, ?, ?)
                   ON CONFLICT(request_id, creado) DO UPDATE SET
                     origen_hmac = excluded.origen_hmac""",
                enlaces_origen,
            )
        _agregar_metricas_lote(con, elementos)

        # Una poda por lote, no una consulta DELETE por cada respuesta HTTP.
        con.execute(
            """DELETE FROM solicitudes_http_recientes
               WHERE id NOT IN (
                   SELECT id FROM solicitudes_http_recientes
                   ORDER BY creado DESC, id DESC LIMIT ?
               )""",
            (_CAPACIDAD,),
        )
        con.execute(
            """DELETE FROM solicitudes_http_origenes
               WHERE NOT EXISTS (
                   SELECT 1 FROM solicitudes_http_recientes r
                   WHERE r.request_id = solicitudes_http_origenes.request_id
                     AND r.creado = solicitudes_http_origenes.creado
               )"""
        )


def registrar_solicitud(registro: dict[str, Any]) -> None:
    """Persistencia síncrona de compatibilidad para tareas y herramientas."""
    elemento = _normalizar_solicitud(registro)
    if elemento is not None:
        _persistir_lote([elemento])


def _contabilizar_descarte(cantidad: int) -> None:
    global _DESCARTADAS
    if cantidad <= 0:
        return
    with _ESTADO_LOCK:
        _DESCARTADAS += cantidad
        total = _DESCARTADAS
    if total % 100 == 0:
        _LOG.warning("Se descartaron %s registros de telemetría por saturación o fallo.", total)


def cantidad_solicitudes_descartadas() -> int:
    """Devuelve la cantidad de registros descartados en este proceso."""
    with _ESTADO_LOCK:
        return _DESCARTADAS


def encolar_solicitud(registro: dict[str, Any]) -> bool:
    """Encola telemetría sin acceder a la base de datos en el ciclo HTTP."""
    elemento = _normalizar_solicitud(registro)
    if elemento is None:
        return True
    try:
        _COLA.put_nowait(elemento)
        return True
    except queue.Full:
        # Ante sobrecarga se conserva lo más reciente: la telemetría nunca
        # debe ejercer backpressure sobre reservas, cobros ni mensajería.
        descartadas = 0
        try:
            _COLA.get_nowait()
            _COLA.task_done()
            descartadas += 1
        except queue.Empty:
            # El worker pudo liberar el slot entre put_nowait y get_nowait.
            pass
        try:
            _COLA.put_nowait(elemento)
        except queue.Full:
            # Otra request ocupó el slot liberado; también se descarta la actual.
            descartadas += 1
            _contabilizar_descarte(descartadas)
            return False
        _contabilizar_descarte(descartadas)
        return True


def _persistir_con_reintentos(lote: list[dict[str, Any]]) -> bool:
    """Reintenta fallos transitorios sin bloquear indefinidamente el apagado."""
    for intento in range(3):
        try:
            _persistir_lote(lote)
            return True
        except Exception:
            if intento == 2:
                _LOG.exception("No se pudo persistir un lote de telemetría HTTP.")
                return False
            _LOG.warning("Falló la escritura de telemetría; se reintentará.")
            _DETENER.wait(0.5 * (intento + 1))
    return False


def _ejecutar_worker() -> None:
    """Agrupa solicitudes y limita el trabajo pendiente durante el apagado."""
    lotes_apagado = 0
    while True:
        if _DETENER.is_set():
            if _COLA.empty():
                break
            if lotes_apagado >= _MAXIMO_LOTES_APAGADO:
                # La telemetría es auxiliar. Ante un shutdown, no se retiene el
                # proceso ni la conexión SQL por una cola que no llega a drenar.
                descartadas = 0
                while True:
                    try:
                        _COLA.get_nowait()
                        _COLA.task_done()
                        descartadas += 1
                    except queue.Empty:
                        break
                _contabilizar_descarte(descartadas)
                break

        try:
            primero = _COLA.get(timeout=0.5)
        except queue.Empty:
            continue

        lote = [primero]
        limite = time.monotonic() + _ESPERA_LOTE_SEGUNDOS
        while len(lote) < _MAXIMO_LOTE:
            if _DETENER.is_set():
                try:
                    lote.append(_COLA.get_nowait())
                    continue
                except queue.Empty:
                    break
            restante = limite - time.monotonic()
            if restante <= 0:
                break
            try:
                lote.append(_COLA.get(timeout=restante))
            except queue.Empty:
                break

        try:
            if not _persistir_con_reintentos(lote):
                _contabilizar_descarte(len(lote))
        finally:
            for _ in lote:
                _COLA.task_done()
        if _DETENER.is_set():
            lotes_apagado += 1


def iniciar_worker_solicitudes() -> None:
    """Inicia el escritor por lotes una vez que la API terminó su bootstrap."""
    global _HILO
    with _HILO_LOCK:
        if _HILO is not None and _HILO.is_alive():
            return
        _DETENER.clear()
        _HILO = threading.Thread(
            target=_ejecutar_worker,
            name="telemetria-http-batch",
            daemon=True,
        )
        _HILO.start()


def detener_worker_solicitudes() -> None:
    """Drena una cantidad acotada de lotes y espera el cierre del escritor."""
    global _HILO
    with _HILO_LOCK:
        # Serializamos señal, join y liberación del hilo con el arranque.
        # El worker no adquiere este lock, por lo que puede finalizar mientras
        # el ciclo de vida impide que otro hilo lo reinicie prematuramente.
        _DETENER.set()
        hilo = _HILO
        if hilo is None:
            return

        hilo.join(timeout=15)
        if _HILO is hilo and not hilo.is_alive():
            _HILO = None
        elif hilo.is_alive():
            _LOG.error(
                "El worker de telemetría no terminó dentro del plazo de apagado."
            )

def _obtener_registros() -> list[dict[str, Any]]:
    """Lee una copia acotada de los registros compartidos entre instancias."""
    with conexion() as con:
        filas = con.execute(
            """SELECT r.request_id, r.metodo, r.ruta, r.estado_http,
                      r.duracion_ms, r.creado, o.origen_hmac
               FROM solicitudes_http_recientes r
               LEFT JOIN solicitudes_http_origenes o
                 ON o.request_id = r.request_id AND o.creado = r.creado
               ORDER BY r.creado DESC, r.id DESC LIMIT ?""",
            (_CAPACIDAD,),
        ).fetchall()

    return [
        {
            "request_id": fila["request_id"],
            "method": fila["metodo"],
            "path": fila["ruta"],
            "status_code": int(fila["estado_http"] or 0),
            "duration_ms": max(0.0, float(fila["duracion_ms"] or 0)),
            "created_at": fila["creado"],
            "origen_hmac": fila["origen_hmac"],
        }
        for fila in filas
    ]


def listar_solicitudes(
    consulta: str = "",
    limite: int = 50,
    offset: int = 0,
    metodo: str = "",
    clase_estado: str = "all",
    solo_lentas: bool = False,
    umbral_ms: float = 500,
    origen_hmac: str = "",
    fecha_desde: str = "",
    fecha_hasta: str = "",
) -> tuple[list[dict[str, Any]], int]:
    """Devuelve solicitudes compartidas con búsqueda, filtros y paginación."""
    registros = _obtener_registros()
    origen_normalizado = origen_hmac.strip().lower()
    if not re.fullmatch(r"[a-f0-9]{16}", origen_normalizado):
        origen_normalizado = ""
    if origen_normalizado:
        registros = [
            registro for registro in registros
            if registro.get("origen_hmac") == origen_normalizado
        ]
    if fecha_desde:
        registros = [
            registro for registro in registros
            if str(registro.get("created_at") or "")[:10] >= fecha_desde
        ]
    if fecha_hasta:
        registros = [
            registro for registro in registros
            if str(registro.get("created_at") or "")[:10] <= fecha_hasta
        ]
    termino = consulta.strip().casefold()
    metodo_normalizado = metodo.strip().upper()
    estado_normalizado = clase_estado.strip().lower()

    if metodo_normalizado not in _METODOS_PERMITIDOS:
        metodo_normalizado = ""
    if estado_normalizado not in {"all", "success", "client_error", "server_error"}:
        estado_normalizado = "all"

    if termino:
        registros = [
            registro
            for registro in registros
            if termino in " ".join(
                str(registro.get(campo) or "")
                for campo in ("request_id", "method", "path", "status_code")
            ).casefold()
        ]

    if metodo_normalizado:
        registros = [
            registro for registro in registros
            if registro.get("method") == metodo_normalizado
        ]

    if estado_normalizado == "success":
        registros = [
            registro for registro in registros
            if 200 <= int(registro.get("status_code") or 0) < 400
        ]
    elif estado_normalizado == "client_error":
        registros = [
            registro for registro in registros
            if 400 <= int(registro.get("status_code") or 0) < 500
        ]
    elif estado_normalizado == "server_error":
        registros = [
            registro for registro in registros
            if int(registro.get("status_code") or 0) >= 500
        ]

    if solo_lentas:
        try:
            limite_lento = max(0.0, float(umbral_ms))
        except (TypeError, ValueError, OverflowError):
            limite_lento = 500.0
        if not math.isfinite(limite_lento):
            limite_lento = 500.0
        registros = [
            registro for registro in registros
            if float(registro.get("duration_ms") or 0) >= limite_lento
        ]

    total = len(registros)
    limite_seguro = max(1, min(int(limite), _CAPACIDAD))
    offset_seguro = max(0, int(offset))
    return registros[offset_seguro:offset_seguro + limite_seguro], total


def _resumir_rutas(
    registros: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Agrupa solo la pequeña ventana de telemetría por ruta normalizada."""
    grupos: dict[str, list[dict[str, Any]]] = {}
    for registro in registros:
        ruta = str(registro.get("path") or "<unmatched>")[:300]
        grupos.setdefault(ruta, []).append(registro)

    resumenes: list[dict[str, Any]] = []
    for ruta, elementos in grupos.items():
        duraciones = sorted(
            max(0.0, float(item.get("duration_ms") or 0))
            for item in elementos
        )
        indice_p95 = max(0, math.ceil(len(duraciones) * 0.95) - 1)
        errores_cliente = sum(
            1 for item in elementos
            if 400 <= int(item.get("status_code") or 0) < 500
        )
        errores_servidor = sum(
            1 for item in elementos
            if int(item.get("status_code") or 0) >= 500
        )
        resumenes.append({
            "ruta": ruta,
            "total": len(elementos),
            "promedio_ms": round(sum(duraciones) / len(duraciones), 2),
            "p95_ms": round(duraciones[indice_p95], 2),
            "maxima_ms": round(duraciones[-1], 2),
            "errores_cliente": errores_cliente,
            "errores_servidor": errores_servidor,
        })

    mas_lentas = sorted(
        resumenes,
        key=lambda item: (item["p95_ms"], item["maxima_ms"], item["total"]),
        reverse=True,
    )[:5]
    mas_errores = sorted(
        [
            item for item in resumenes
            if item["errores_cliente"] + item["errores_servidor"] > 0
        ],
        key=lambda item: (
            item["errores_servidor"],
            item["errores_cliente"],
            item["total"],
        ),
        reverse=True,
    )[:5]
    return mas_lentas, mas_errores


def resumen_solicitudes() -> dict[str, Any]:
    """Calcula métricas de la ventana compartida de solicitudes recientes."""
    registros = _obtener_registros()
    duraciones = sorted(
        max(0.0, float(registro.get("duration_ms") or 0))
        for registro in registros
    )
    cantidad = len(registros)
    exitosas = sum(
        1 for registro in registros
        if 200 <= int(registro.get("status_code") or 0) < 400
    )
    errores_cliente = sum(
        1 for registro in registros
        if 400 <= int(registro.get("status_code") or 0) < 500
    )
    errores_servidor = sum(
        1 for registro in registros
        if int(registro.get("status_code") or 0) >= 500
    )
    cantidad_lentas = sum(1 for duracion in duraciones if duracion >= 500)
    with _ESTADO_LOCK:
        descartadas_proceso = _DESCARTADAS
    pendientes_cola = _COLA.qsize()
    rutas_mas_lentas, rutas_con_mas_errores = _resumir_rutas(registros)

    if duraciones:
        indice_p95 = max(0, math.ceil(len(duraciones) * 0.95) - 1)
        promedio = round(sum(duraciones) / len(duraciones), 2)
        p95 = round(duraciones[indice_p95], 2)
        maxima = round(duraciones[-1], 2)
    else:
        promedio = p95 = maxima = 0.0

    return {
        "total": cantidad,
        "exitosas": exitosas,
        "errores_cliente": errores_cliente,
        "errores_servidor": errores_servidor,
        "lentas_500ms": cantidad_lentas,
        "promedio_ms": promedio,
        "p95_ms": p95,
        "maxima_ms": maxima,
        "ultima_solicitud": registros[0].get("created_at") if registros else None,
        "capacidad": _CAPACIDAD,
        "cola_pendiente": pendientes_cola,
        "telemetria_descartada_proceso": descartadas_proceso,
        "rutas_mas_lentas": rutas_mas_lentas,
        "rutas_con_mas_errores": rutas_con_mas_errores,
        "alcance": "buffer persistente compartido entre instancias",
    }


def capacidad_buffer() -> int:
    """Expone la capacidad global de la ventana de telemetría."""
    return _CAPACIDAD
