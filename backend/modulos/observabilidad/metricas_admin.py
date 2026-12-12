# Archivo: backend/modulos/observabilidad/metricas_admin.py
"""Métricas administrativas durables y agregadas, sin datos personales."""
from __future__ import annotations

import math
import os
from datetime import datetime, timedelta, timezone
from typing import Any

from compartido.persistencia import conexion

_PERIODOS = {
    "1h": timedelta(hours=1),
    "24h": timedelta(hours=24),
    "7d": timedelta(days=7),
}
_INTERVALOS_SEGUNDOS = {"1h": 60, "24h": 300, "7d": 3600}
_CAMPOS_HISTOGRAMA = (
    "latencia_le_10", "latencia_le_25", "latencia_le_50",
    "latencia_le_100", "latencia_le_250", "latencia_le_500",
    "latencia_le_1000", "latencia_le_2500", "latencia_le_5000",
    "latencia_le_10000", "latencia_mayor_10000",
)
_LIMITES_HISTOGRAMA = (10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000)


def _iso(fecha: datetime) -> str:
    return fecha.astimezone(timezone.utc).isoformat(timespec="minutes")


def _porcentaje(actual: float, anterior: float) -> float | None:
    if anterior == 0:
        return None
    return round(((actual - anterior) / anterior) * 100, 2)


def _sumar_histograma(filas: list[Any]) -> list[int]:
    return [
        sum(int(fila[campo] or 0) for fila in filas)
        for campo in _CAMPOS_HISTOGRAMA
    ]


def _percentil(histograma: list[int], maximo: float, percentil: float) -> float | None:
    total = sum(histograma)
    if total <= 0:
        return None
    objetivo = max(1, math.ceil(total * percentil))
    acumulado = 0
    for indice, cantidad in enumerate(histograma):
        acumulado += cantidad
        if acumulado >= objetivo:
            if indice < len(_LIMITES_HISTOGRAMA):
                return float(_LIMITES_HISTOGRAMA[indice])
            return round(maximo, 2)
    return round(maximo, 2)


def _leer_filas_http(con, inicio: datetime, fin: datetime) -> list[Any]:
    columnas = ", ".join(_CAMPOS_HISTOGRAMA)
    return con.execute(
        f"""SELECT bucket_minuto, ruta, solicitudes, errores_4xx, errores_5xx,
                   suma_duracion_ms, maxima_duracion_ms, {columnas}
            FROM solicitudes_http_metricas_minuto
            WHERE bucket_minuto >= ? AND bucket_minuto < ?
            ORDER BY bucket_minuto ASC""",
        (_iso(inicio), _iso(fin)),
    ).fetchall()


def _resumir_filas(filas: list[Any]) -> dict[str, Any]:
    total = sum(int(fila["solicitudes"] or 0) for fila in filas)
    errores_4xx = sum(int(fila["errores_4xx"] or 0) for fila in filas)
    errores_5xx = sum(int(fila["errores_5xx"] or 0) for fila in filas)
    suma = sum(float(fila["suma_duracion_ms"] or 0) for fila in filas)
    maxima = max((float(fila["maxima_duracion_ms"] or 0) for fila in filas), default=0.0)
    histograma = _sumar_histograma(filas)
    return {
        "solicitudes": total,
        "errores_4xx": errores_4xx,
        "errores_5xx": errores_5xx,
        "exitosas": max(0, total - errores_4xx - errores_5xx),
        "tasa_errores_5xx": round(errores_5xx / total * 100, 2) if total else 0.0,
        "duracion_promedio_ms": round(suma / total, 2) if total else None,
        "p50_ms_aproximado": _percentil(histograma, maxima, 0.50),
        "p95_ms_aproximado": _percentil(histograma, maxima, 0.95),
        "maxima_ms": round(maxima, 2) if total else None,
        "histograma": histograma,
    }


def _serie_http(
    filas: list[Any], inicio: datetime, fin: datetime, intervalo_segundos: int,
) -> list[dict[str, Any]]:
    acumulados: dict[int, dict[str, int]] = {}
    for fila in filas:
        try:
            fecha = datetime.fromisoformat(str(fila["bucket_minuto"]))
            instante = int(fecha.timestamp())
        except (TypeError, ValueError, OverflowError):
            continue
        clave = (instante // intervalo_segundos) * intervalo_segundos
        acumulado = acumulados.setdefault(
            clave, {"solicitudes": 0, "errores_4xx": 0, "errores_5xx": 0},
        )
        acumulado["solicitudes"] += int(fila["solicitudes"] or 0)
        acumulado["errores_4xx"] += int(fila["errores_4xx"] or 0)
        acumulado["errores_5xx"] += int(fila["errores_5xx"] or 0)

    desde = int(inicio.timestamp())
    hasta = int(fin.timestamp())
    primer_bucket = (desde // intervalo_segundos) * intervalo_segundos
    ultimo_bucket = ((hasta - 1) // intervalo_segundos) * intervalo_segundos
    puntos = []
    for instante in range(primer_bucket, ultimo_bucket + 1, intervalo_segundos):
        valores = acumulados.get(
            instante, {"solicitudes": 0, "errores_4xx": 0, "errores_5xx": 0},
        )
        puntos.append({
            "fecha": datetime.fromtimestamp(instante, timezone.utc).isoformat(timespec="seconds"),
            "solicitudes": valores["solicitudes"],
            "solicitudes_por_minuto": round(
                valores["solicitudes"] / (intervalo_segundos / 60), 2,
            ),
            "errores_4xx": valores["errores_4xx"],
            "errores_5xx": valores["errores_5xx"],
        })
    return puntos


def _top_endpoints(filas: list[Any]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    rutas: dict[str, list[Any]] = {}
    for fila in filas:
        rutas.setdefault(str(fila["ruta"]), []).append(fila)

    errores = []
    latencia = []
    for ruta, elementos in rutas.items():
        resumen = _resumir_filas(elementos)
        item = {
            "ruta": ruta,
            "solicitudes": resumen["solicitudes"],
            "errores_4xx": resumen["errores_4xx"],
            "errores_5xx": resumen["errores_5xx"],
            "tasa_errores": round(
                (resumen["errores_4xx"] + resumen["errores_5xx"])
                / resumen["solicitudes"] * 100, 2,
            ) if resumen["solicitudes"] else 0.0,
            "promedio_ms": resumen["duracion_promedio_ms"],
            "p95_ms_aproximado": resumen["p95_ms_aproximado"],
            "maxima_ms": resumen["maxima_ms"],
        }
        if resumen["errores_4xx"] + resumen["errores_5xx"]:
            errores.append(item)
        if resumen["p95_ms_aproximado"] is not None:
            latencia.append(item)

    errores.sort(
        key=lambda item: (item["errores_5xx"], item["errores_4xx"], item["solicitudes"]),
        reverse=True,
    )
    latencia.sort(
        key=lambda item: (
            item["p95_ms_aproximado"] or 0,
            item["maxima_ms"] or 0,
            item["solicitudes"],
        ),
        reverse=True,
    )
    return errores[:8], latencia[:8]


def _metricas_negocio(con, inicio: datetime, fin: datetime) -> dict[str, Any]:
    desde, hasta = _iso(inicio), _iso(fin)

    usuarios_activos = con.execute(
        """SELECT COUNT(DISTINCT usuario_id) AS total
           FROM actividad_sistema
           WHERE usuario_id IS NOT NULL AND creado >= ? AND creado < ?
             AND COALESCE(actor_tipo, 'usuario') = 'usuario'""",
        (desde, hasta),
    ).fetchone()["total"]

    nuevos_usuarios = con.execute(
        """SELECT COUNT(*) AS total FROM usuarios
           WHERE creado >= ? AND creado < ? AND eliminada_en IS NULL""",
        (desde, hasta),
    ).fetchone()["total"]

    viajes_publicados = con.execute(
        """SELECT COUNT(*) AS total FROM viajes
           WHERE creado >= ? AND creado < ? AND COALESCE(es_demo, 0) = 0""",
        (desde, hasta),
    ).fetchone()["total"]

    estados_reservas = con.execute(
        """SELECT s.estado, COUNT(*) AS total
           FROM solicitudes_reserva s
           JOIN viajes v ON v.id = s.viaje_id
           WHERE s.creado >= ? AND s.creado < ?
             AND COALESCE(v.es_demo, 0) = 0
           GROUP BY s.estado""",
        (desde, hasta),
    ).fetchall()
    reservas_por_estado = {str(fila["estado"]): int(fila["total"] or 0) for fila in estados_reservas}
    reservas_creadas = sum(reservas_por_estado.values())
    aceptadas = reservas_por_estado.get("aceptada", 0)
    rechazadas = reservas_por_estado.get("rechazada", 0)
    canceladas = reservas_por_estado.get("cancelada", 0)
    decisiones = aceptadas + rechazadas
    tasa_aceptacion = round(aceptadas / decisiones * 100, 2) if decisiones else None

    viajes_finalizados = con.execute(
        """SELECT COUNT(*) AS total FROM viajes
           WHERE estado = 'finalizado' AND fecha_salida >= ? AND fecha_salida < ?
             AND COALESCE(es_demo, 0) = 0""",
        (desde, hasta),
    ).fetchone()["total"]

    cancelaciones_actualizadas = con.execute(
        """SELECT COUNT(*) AS total FROM solicitudes_reserva s
           JOIN viajes v ON v.id = s.viaje_id
           WHERE s.estado = 'cancelada' AND s.actualizado >= ? AND s.actualizado < ?
             AND COALESCE(v.es_demo, 0) = 0""",
        (desde, hasta),
    ).fetchone()["total"]

    cobros = con.execute(
        """SELECT moneda_codigo, SUM(importe_centavos) AS importe_centavos,
                  COUNT(*) AS operaciones
           FROM (
               SELECT c.moneda_codigo, c.importe_centavos
               FROM confirmaciones_cobro c
               JOIN viajes v ON v.id = c.viaje_id
               WHERE c.estado_pago = 'pagado'
                 AND c.confirmado_en >= ? AND c.confirmado_en < ?
                 AND COALESCE(v.es_demo, 0) = 0
               UNION ALL
               SELECT m.moneda_codigo, m.importe_centavos
               FROM pagos_sena_movimientos m
               JOIN paquetes p ON p.id = m.paquete_id
               JOIN viajes v ON v.id = p.viaje_id
               WHERE m.registrado_en >= ? AND m.registrado_en < ?
                 AND m.conflicto_integridad = 0 AND m.importe_centavos > 0
                 AND COALESCE(v.es_demo, 0) = 0
           ) movimientos
           GROUP BY moneda_codigo ORDER BY moneda_codigo""",
        (desde, hasta, desde, hasta),
    ).fetchall()
    reintegros = con.execute(
        """SELECT r.moneda_codigo, SUM(r.importe_centavos) AS importe_centavos,
                  COUNT(*) AS operaciones
           FROM pagos_sena_reintegros r
           JOIN paquetes p ON p.id = r.paquete_id
           JOIN viajes v ON v.id = p.viaje_id
           WHERE r.estado = 'reintegrado'
             AND r.resuelto_en >= ? AND r.resuelto_en < ?
             AND COALESCE(v.es_demo, 0) = 0
           GROUP BY r.moneda_codigo ORDER BY r.moneda_codigo""",
        (desde, hasta),
    ).fetchall()

    return {
        "usuarios_con_actividad_auditada": int(usuarios_activos or 0),
        "cobertura_usuarios": "Solo cuentas con escrituras funcionales auditadas; no incluye lecturas ni sesiones sin actividad.",
        "usuarios_nuevos": int(nuevos_usuarios or 0),
        "viajes_publicados": int(viajes_publicados or 0),
        "reservas_creadas": reservas_creadas,
        "reservas_aceptadas": aceptadas,
        "reservas_rechazadas": rechazadas,
        "reservas_canceladas_creadas_en_periodo": canceladas,
        "cancelaciones_actualizadas_en_periodo": int(cancelaciones_actualizadas or 0),
        "tasa_aceptacion_pct": tasa_aceptacion,
        "viajes_finalizados_por_fecha_salida": int(viajes_finalizados or 0),
        "cobros": [
            {
                "moneda": str(fila["moneda_codigo"] or "ARS"),
                "importe_centavos": int(fila["importe_centavos"] or 0),
                "operaciones": int(fila["operaciones"] or 0),
            }
            for fila in cobros
        ],
        "reintegros": [
            {
                "moneda": str(fila["moneda_codigo"] or "ARS"),
                "importe_centavos": int(fila["importe_centavos"] or 0),
                "operaciones": int(fila["operaciones"] or 0),
            }
            for fila in reintegros
        ],
    }


def _variaciones_negocio(actual: dict[str, Any], anterior: dict[str, Any]) -> dict[str, Any]:
    campos = (
        "usuarios_con_actividad_auditada", "usuarios_nuevos",
        "viajes_publicados", "reservas_creadas",
        "cancelaciones_actualizadas_en_periodo", "viajes_finalizados_por_fecha_salida",
    )
    variaciones = {
        campo: _porcentaje(float(actual[campo]), float(anterior[campo]))
        for campo in campos
    }
    actual_aceptacion = actual["tasa_aceptacion_pct"]
    anterior_aceptacion = anterior["tasa_aceptacion_pct"]
    variaciones["tasa_aceptacion_puntos"] = (
        round(actual_aceptacion - anterior_aceptacion, 2)
        if actual_aceptacion is not None and anterior_aceptacion is not None
        else None
    )
    return variaciones


def _errores_recientes(con) -> list[dict[str, Any]]:
    filas = con.execute(
        """SELECT request_id, metodo, ruta, estado_http, duracion_ms, creado
           FROM solicitudes_http_recientes
           WHERE estado_http >= 500
           ORDER BY creado DESC, id DESC LIMIT 20"""
    ).fetchall()
    return [
        {
            "request_id": str(fila["request_id"] or ""),
            "metodo": str(fila["metodo"] or ""),
            "ruta": str(fila["ruta"] or "<unmatched>"),
            "estado_http": int(fila["estado_http"] or 0),
            "duracion_ms": round(float(fila["duracion_ms"] or 0), 2),
            "creado": str(fila["creado"] or ""),
            "stacktrace": None,
            "usuario_mascara": None,
            "detalle": "La telemetría no conserva stacktraces ni correlaciona usuarios; usá el Request ID en los logs protegidos.",
        }
        for fila in filas
    ]


def _versiones_observadas(con, inicio: datetime, fin: datetime) -> list[dict[str, Any]]:
    filas = con.execute(
        """SELECT plataforma, version, SUM(solicitudes) AS solicitudes
           FROM versiones_app_metricas_minuto
           WHERE bucket_minuto >= ? AND bucket_minuto < ?
           GROUP BY plataforma, version
           ORDER BY solicitudes DESC, plataforma, version LIMIT 30""",
        (_iso(inicio), _iso(fin)),
    ).fetchall()
    return [
        {
            "plataforma": str(fila["plataforma"]),
            "version": str(fila["version"]),
            "solicitudes": int(fila["solicitudes"] or 0),
        }
        for fila in filas
    ]


def _servicios_configurados() -> dict[str, Any]:
    proveedores = {
        "pagos": bool(
            os.getenv("MERCADOPAGO_ACCESS_TOKEN", "").strip()
            or os.getenv("MERCADOPAGO_CLIENT_SECRET", "").strip()
        ),
        "push": bool(os.getenv("EXPO_ACCESS_TOKEN", "").strip()),
        "mapas": bool(
            os.getenv("GOOGLE_DIRECTIONS_API_KEY", "").strip()
            or os.getenv("GOOGLE_MAPS_API_KEY", "").strip()
        ),
    }
    return {
        nombre: {
            "estado": "configurado_sin_chequeo" if configurado else "no_configurado",
            "comprobacion_real": False,
            "detalle": (
                "Hay credenciales configuradas; el proveedor no se contacta desde este panel."
                if configurado else "No hay credenciales configuradas en el backend."
            ),
        }
        for nombre, configurado in proveedores.items()
    }


def resumen_metricas_admin(periodo: str = "24h", ahora: datetime | None = None) -> dict[str, Any]:
    """Devuelve telemetría, negocio, versiones y cobertura para el período solicitado."""
    if periodo not in _PERIODOS:
        raise ValueError("El período debe ser 1h, 24h o 7d.")

    referencia = (ahora or datetime.now(timezone.utc)).astimezone(timezone.utc)
    referencia = referencia.replace(second=0, microsecond=0)
    duracion = _PERIODOS[periodo]
    inicio = referencia - duracion
    inicio_anterior = inicio - duracion

    with conexion() as con:
        filas = _leer_filas_http(con, inicio, referencia)
        filas_anteriores = _leer_filas_http(con, inicio_anterior, inicio)
        actual_http = _resumir_filas(filas)
        anterior_http = _resumir_filas(filas_anteriores)
        serie = _serie_http(
            filas, inicio, referencia, _INTERVALOS_SEGUNDOS[periodo],
        )
        endpoints_error, endpoints_lentos = _top_endpoints(filas)
        negocio = _metricas_negocio(con, inicio, referencia)
        negocio_anterior = _metricas_negocio(con, inicio_anterior, inicio)
        versiones = _versiones_observadas(con, inicio, referencia)
        errores_recientes = _errores_recientes(con)

    minutos = duracion.total_seconds() / 60
    variaciones_http = {
        "solicitudes_pct": _porcentaje(
            actual_http["solicitudes"], anterior_http["solicitudes"],
        ),
        "errores_4xx_pct": _porcentaje(
            actual_http["errores_4xx"], anterior_http["errores_4xx"],
        ),
        "errores_5xx_pct": _porcentaje(
            actual_http["errores_5xx"], anterior_http["errores_5xx"],
        ),
        "p95_ms_pct": _porcentaje(
            float(actual_http["p95_ms_aproximado"] or 0),
            float(anterior_http["p95_ms_aproximado"] or 0),
        ),
    }

    reservas = negocio["reservas_creadas"]
    embudo = {
        "etapas": [
            {
                "clave": "busquedas",
                "etiqueta": "Búsquedas",
                "cantidad": None,
                "estado": "sin_datos",
                "nota": "La app todavía no registra un evento analítico de búsqueda.",
            },
            {
                "clave": "solicitudes_reserva",
                "etiqueta": "Solicitudes de reserva",
                "cantidad": reservas,
                "estado": "disponible",
                "nota": "Solicitudes_reserva creadas en el período, sin datos demo.",
            },
            {
                "clave": "reservas_aceptadas",
                "etiqueta": "Reservas aceptadas",
                "cantidad": negocio["reservas_aceptadas"],
                "estado": "disponible",
                "nota": "Estado actual aceptada para solicitudes creadas en el período.",
            },
            {
                "clave": "viajes_finalizados",
                "etiqueta": "Viajes finalizados",
                "cantidad": negocio["viajes_finalizados_por_fecha_salida"],
                "estado": "disponible",
                "nota": "Viajes finalizados cuya fecha de salida cae en el período.",
            },
        ],
        "conversiones": None,
        "nota": "No se calculan conversiones desde búsquedas porque ese evento aún no está instrumentado.",
    }

    return {
        "periodo": periodo,
        "generado_en": referencia.isoformat(timespec="seconds"),
        "salud_http": {
            **{k: v for k, v in actual_http.items() if k != "histograma"},
            "solicitudes_por_minuto_promedio": round(
                actual_http["solicitudes"] / minutos, 2,
            ),
            "variacion_vs_periodo_anterior": variaciones_http,
            "serie": serie,
            "endpoints_con_mas_errores": endpoints_error,
            "endpoints_mas_lentos": endpoints_lentos,
            "errores_recientes": errores_recientes,
            "sentry_url": os.getenv("SENTRY_PROJECT_URL", "").strip() or None,
            "percentiles": "Aproximados usando un histograma de latencia por rangos; no son percentiles exactos por solicitud.",
            "retencion_dias": 16,
            "fuente": "Agregados persistentes por minuto y endpoint.",
        },
        "negocio": {
            **negocio,
            "variacion_vs_periodo_anterior": _variaciones_negocio(
                negocio, negocio_anterior,
            ),
            "cobertura": {
                "usuarios_con_actividad_auditada": negocio["cobertura_usuarios"],
                "reservas": "Solicitudes de reserva vinculadas a viajes no demo.",
                "cobros": "Confirmaciones de cobro de viajes con estado pagado.",
                "reintegros": "Reintegros de señas con estado reintegrado.",
            },
        },
        "embudo": embudo,
        "versiones_app": {
            "items": versiones,
            "unidad": "solicitudes observadas por versión y plataforma; no son usuarios únicos.",
            "usuarios_bloqueados_por_version_minima": {
                "cantidad": None,
                "estado": "sin_datos",
                "nota": "No se registra una identidad de instalación/usuario ligada a la versión. No es posible contar cuentas bloqueadas sin instrumentar un evento confiable.",
            },
        },
        "servicios_externos": _servicios_configurados(),
    }
