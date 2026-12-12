# Archivo: backend/modulos/observabilidad/eventos_seguridad.py
"""Detección acotada de señales de abuso y alertas persistentes.

Solo conserva metadatos técnicos y una huella HMAC del origen. Nunca registra
IP en claro, credenciales, tokens, cookies, cuerpos ni query strings.
"""
from __future__ import annotations

import hashlib
import hmac
import logging
import re
import threading
import time
import uuid
from datetime import datetime, timedelta, timezone
from urllib.parse import unquote

from fastapi import Request

from compartido.persistencia import bloquear_recurso, conexion
from compartido.secretos import obtener_secreto
from compartido.sql import buscar_patron_like
from .origen_http import obtener_ip_origen

SECURITY_EVENT_HASH_KEY_K1 = obtener_secreto(
    "SECURITY_EVENT_HASH_KEY_K1", fallback="JWT_SECRET",
)

_LOG = logging.getLogger("ruta.seguridad")
_RETENCION_EVENTOS_SEGUNDOS = 90 * 24 * 60 * 60
_RETENCION_CONTADORES_SEGUNDOS = 24 * 60 * 60
_ENFRIAMIENTO_ALERTA_SEGUNDOS = 15 * 60
# La retención es mantenimiento best-effort: no debe ejecutarse en cada señal.
_INTERVALO_LIMPIEZA_RETENCION_SEGUNDOS = 15 * 60
_LOCK_LIMPIEZA_RETENCION = threading.Lock()
_ULTIMA_LIMPIEZA_RETENCION: float | None = None


def _debe_ejecutar_limpieza_retencion() -> bool:
    """Limita la limpieza de retención a una vez cada 15 min por proceso."""
    global _ULTIMA_LIMPIEZA_RETENCION
    ahora = time.monotonic()
    with _LOCK_LIMPIEZA_RETENCION:
        if (
            _ULTIMA_LIMPIEZA_RETENCION is not None
            and ahora - _ULTIMA_LIMPIEZA_RETENCION
            < _INTERVALO_LIMPIEZA_RETENCION_SEGUNDOS
        ):
            return False
        _ULTIMA_LIMPIEZA_RETENCION = ahora
        return True

_REGLAS = {
    "fallos_autenticacion": {
        "titulo": "Múltiples accesos rechazados",
        "severidad": "alta",
        "umbral": 8,
        "ventana": 5 * 60,
        "descripcion": "Se detectaron {cantidad} respuestas HTTP 401/403 desde un mismo origen en cinco minutos.",
    },
    "sondeo_endpoints": {
        "titulo": "Sondeo de rutas inexistentes",
        "severidad": "media",
        "umbral": 15,
        "ventana": 2 * 60,
        "descripcion": "Se detectaron {cantidad} solicitudes a rutas inexistentes desde un mismo origen en dos minutos.",
    },
    "limite_excedido": {
        "titulo": "Límites de solicitudes excedidos",
        "severidad": "alta",
        "umbral": 3,
        "ventana": 15 * 60,
        "descripcion": "Se alcanzaron límites de uso repetidamente desde un mismo origen.",
    },
    "errores_servidor": {
        "titulo": "Errores repetidos del servidor",
        "severidad": "media",
        "umbral": 8,
        "ventana": 5 * 60,
        "descripcion": "Se detectaron {cantidad} respuestas HTTP 5xx desde un mismo origen en cinco minutos.",
    },
    "login_admin_fallido": {
        "titulo": "Intentos de acceso al panel fallidos",
        "severidad": "alta",
        "umbral": 5,
        "ventana": 15 * 60,
        "descripcion": "Se detectaron {cantidad} intentos fallidos de acceso al panel desde un mismo origen en quince minutos.",
    },
    "limite_admin_login": {
        "titulo": "Bloqueo temporal del acceso administrativo",
        "severidad": "alta",
        "umbral": 1,
        "ventana": 15 * 60,
        "descripcion": "El límite de intentos de acceso administrativo se activó para este origen.",
    },
    "ruta_sospechosa": {
        "titulo": "Sondeo de una ruta potencialmente maliciosa",
        "severidad": "alta",
        "umbral": 1,
        "ventana": 60,
        "descripcion": "Una solicitud coincidió con patrones habituales de exploración de archivos o rutas sensibles.",
    },
}


def inicializar_tabla_eventos_seguridad() -> None:
    """Crea el registro de alertas y sus contadores sin alterar tablas existentes."""
    with conexion() as con:
        con.execute(
            """CREATE TABLE IF NOT EXISTS eventos_seguridad (
                id TEXT PRIMARY KEY,
                tipo TEXT NOT NULL,
                severidad TEXT NOT NULL,
                titulo TEXT NOT NULL,
                descripcion TEXT NOT NULL,
                origen_hmac TEXT NOT NULL,
                ruta TEXT NOT NULL,
                metodo TEXT NOT NULL,
                estado_http INTEGER,
                request_id TEXT,
                cantidad INTEGER NOT NULL DEFAULT 1,
                estado TEXT NOT NULL DEFAULT 'abierta',
                creado TEXT NOT NULL,
                revisado_en TEXT,
                revisado_por TEXT
            )"""
        )
        con.execute(
            """CREATE INDEX IF NOT EXISTS idx_eventos_seguridad_fecha
               ON eventos_seguridad (creado DESC)"""
        )
        con.execute(
            """CREATE INDEX IF NOT EXISTS idx_eventos_seguridad_estado
               ON eventos_seguridad (estado, severidad, creado DESC)"""
        )
        con.execute(
            """CREATE TABLE IF NOT EXISTS gestion_eventos_seguridad (
                alerta_id TEXT PRIMARY KEY,
                estado TEXT NOT NULL DEFAULT 'nueva',
                responsable TEXT,
                nota TEXT NOT NULL DEFAULT '',
                actualizado_en TEXT NOT NULL,
                actualizado_por TEXT NOT NULL
            )"""
        )
        con.execute(
            """CREATE TABLE IF NOT EXISTS auditoria_alertas_seguridad (
                id TEXT PRIMARY KEY,
                actor TEXT NOT NULL,
                accion TEXT NOT NULL,
                recurso_tipo TEXT NOT NULL,
                recurso_id TEXT NOT NULL,
                detalle TEXT NOT NULL DEFAULT '',
                creado TEXT NOT NULL
            )"""
        )
        con.execute(
            """CREATE INDEX IF NOT EXISTS idx_auditoria_alertas_fecha
               ON auditoria_alertas_seguridad (creado DESC)"""
        )
        con.execute(
            """CREATE TABLE IF NOT EXISTS silencios_alertas_seguridad (
                tipo TEXT PRIMARY KEY,
                silenciado_hasta TEXT NOT NULL,
                usuario TEXT NOT NULL,
                nota TEXT NOT NULL DEFAULT '',
                actualizado_en TEXT NOT NULL
            )"""
        )
        con.execute(
            """CREATE TABLE IF NOT EXISTS origenes_bloqueados_seguridad (
                origen_hmac TEXT PRIMARY KEY,
                bloqueado_hasta TEXT,
                usuario TEXT NOT NULL,
                nota TEXT NOT NULL DEFAULT '',
                creado TEXT NOT NULL,
                revocado_en TEXT
            )"""
        )
        con.execute(
            """CREATE INDEX IF NOT EXISTS idx_origenes_bloqueados_expira
               ON origenes_bloqueados_seguridad (bloqueado_hasta, revocado_en)"""
        )
        con.execute(
            """CREATE TABLE IF NOT EXISTS contadores_seguridad (
                clave TEXT PRIMARY KEY,
                tipo TEXT NOT NULL,
                origen_hmac TEXT NOT NULL,
                cantidad INTEGER NOT NULL,
                ventana_inicio INTEGER NOT NULL,
                ultima_ocurrencia INTEGER NOT NULL,
                ultima_alerta INTEGER NOT NULL DEFAULT 0,
                ruta TEXT NOT NULL,
                metodo TEXT NOT NULL,
                estado_http INTEGER,
                request_id TEXT
            )"""
        )
        con.execute(
            """CREATE INDEX IF NOT EXISTS idx_contadores_seguridad_fecha
               ON contadores_seguridad (ultima_ocurrencia)"""
        )


def clasificar_solicitud_sospechosa(
    ruta_recibida: str,
    ruta_registrada: str | None,
    estado_http: int,
) -> str | None:
    """Clasifica señales sin conservar la ruta sin validar ni los parámetros."""
    ruta = unquote(str(ruta_recibida or "")).casefold()
    segmentos = [segmento for segmento in ruta.split("/") if segmento]
    patrones = (
        "/.env",
        "/.git",
        "/wp-admin",
        "/wp-login",
        "/phpmyadmin",
        "/xmlrpc.php",
        "/.aws",
        "/actuator/env",
        "/etc/passwd",
        "/server-status",
    )
    if any(patron in ruta for patron in patrones) or any(
        segmento == ".." for segmento in segmentos
    ):
        return "ruta_sospechosa"

    if estado_http in {401, 403}:
        return "fallos_autenticacion"
    if estado_http == 429:
        return "limite_excedido"
    if estado_http == 404 and not ruta_registrada:
        return "sondeo_endpoints"
    if estado_http >= 500:
        return "errores_servidor"
    return None


def registrar_evento_http(
    scope: dict,
    estado_http: int,
    request_id: str | None,
) -> None:
    """Registra únicamente señales seleccionadas del tráfico HTTP."""
    ruta_recibida = str(scope.get("path") or "")
    ruta_registrada = getattr(scope.get("route"), "path", None)
    ruta_registrada = ruta_registrada if isinstance(ruta_registrada, str) else None

    rutas_internas = {
        "/health",
        "/health/live",
        "/health/ready",
        "/mobile/health",
        "/mobile/app-version",
    }
    if ruta_recibida in rutas_internas:
        return
    # El login administrativo tiene instrumentación explícita para distinguir
    # credenciales incorrectas de un límite de intentos activado.
    if ruta_recibida.rstrip("/") == "/mobile/soporte/admin/login":
        return

    tipo = clasificar_solicitud_sospechosa(
        ruta_recibida, ruta_registrada, int(estado_http)
    )
    if not tipo:
        return

    try:
        ip_cliente = obtener_ip_origen(scope)
        registrar_senal(
            tipo=tipo,
            ip_cliente=ip_cliente,
            ruta=ruta_registrada or "<no-encontrada>",
            metodo=str(scope.get("method") or "GET").upper(),
            estado_http=int(estado_http),
            request_id=request_id,
        )
    except Exception:
        _LOG.exception("No se pudo procesar una señal de seguridad HTTP")


def registrar_intento_login_admin(request: Request, limitado: bool = False) -> None:
    """Registra un fallo administrativo sin almacenar el usuario ni la contraseña."""
    try:
        ip_cliente = obtener_ip_origen(request.scope)
        ruta = getattr(request.scope.get("route"), "path", "/mobile/soporte/admin/login")
        registrar_senal(
            tipo="limite_admin_login" if limitado else "login_admin_fallido",
            ip_cliente=ip_cliente,
            ruta=str(ruta),
            metodo="POST",
            estado_http=429 if limitado else 401,
            request_id=request.headers.get("x-request-id"),
        )
    except Exception:
        _LOG.exception("No se pudo registrar un intento de acceso administrativo")


def _huella_origen(ip_cliente: str) -> str:
    """Anonimiza el origen con una clave exclusiva de eventos de seguridad."""
    return hmac.new(
        SECURITY_EVENT_HASH_KEY_K1.encode("utf-8"),
        ("ruta-compartida:origen:" + ip_cliente).encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def huella_origen_para_correlacion(ip_cliente: str | None) -> str | None:
    """Devuelve la misma huella HMAC truncada para enlazar telemetría técnica."""
    if not ip_cliente or not SECURITY_EVENT_HASH_KEY_K1:
        return None
    return _huella_origen(str(ip_cliente))[-16:]


def registrar_senal(
    *,
    tipo: str,
    ip_cliente: str | None,
    ruta: str,
    metodo: str,
    estado_http: int | None,
    request_id: str | None,
) -> None:
    """Incrementa un contador por origen y crea una alerta al superar el umbral."""
    regla = _REGLAS.get(tipo)
    if regla is None:
        return

    secreto = SECURITY_EVENT_HASH_KEY_K1
    if not secreto or not ip_cliente:
        return

    origen = _huella_origen(ip_cliente)
    clave = hashlib.sha256((tipo + ":" + origen).encode("ascii")).hexdigest()
    ahora = int(time.time())
    ruta_segura = str(ruta or "<no-disponible>")[:200]
    metodo_seguro = str(metodo or "GET").upper()[:10]
    candidato_request_id = str(request_id or "")
    request_id_seguro = (
        candidato_request_id
        if re.fullmatch(r"[A-Za-z0-9._-]{1,128}", candidato_request_id)
        else None
    )

    with conexion() as con:
        bloquear_recurso(con, "seguridad-evento:" + clave)
        fila = con.execute(
            """SELECT cantidad, ventana_inicio, ultima_alerta
               FROM contadores_seguridad WHERE clave = ?""",
            (clave,),
        ).fetchone()

        if fila is None or ahora - int(fila["ventana_inicio"]) >= int(regla["ventana"]):
            cantidad = 1
            ultima_alerta = int(fila["ultima_alerta"]) if fila is not None else 0
            con.execute(
                """INSERT INTO contadores_seguridad
                   (clave, tipo, origen_hmac, cantidad, ventana_inicio,
                    ultima_ocurrencia, ultima_alerta, ruta, metodo,
                    estado_http, request_id)
                   VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?)
                   ON CONFLICT(clave) DO UPDATE SET
                     cantidad = 1, ventana_inicio = excluded.ventana_inicio,
                     ultima_ocurrencia = excluded.ultima_ocurrencia,
                     ruta = excluded.ruta, metodo = excluded.metodo,
                     estado_http = excluded.estado_http,
                     request_id = excluded.request_id""",
                (clave, tipo, origen, ahora, ahora, ultima_alerta,
                 ruta_segura, metodo_seguro, estado_http, request_id_seguro),
            )
        else:
            cantidad = int(fila["cantidad"]) + 1
            ultima_alerta = int(fila["ultima_alerta"])
            con.execute(
                """UPDATE contadores_seguridad
                   SET cantidad = ?, ultima_ocurrencia = ?, ruta = ?,
                       metodo = ?, estado_http = ?, request_id = ?
                   WHERE clave = ?""",
                (cantidad, ahora, ruta_segura, metodo_seguro,
                 estado_http, request_id_seguro, clave),
            )

        fecha_actual = datetime.fromtimestamp(ahora, timezone.utc).isoformat(timespec="seconds")
        if (
            cantidad >= int(regla["umbral"])
            and ahora - ultima_alerta >= _ENFRIAMIENTO_ALERTA_SEGUNDOS
            and not _tipo_silenciado_en_con(con, tipo, fecha_actual)
        ):
            descripcion = str(regla["descripcion"]).format(cantidad=cantidad)
            con.execute(
                """INSERT INTO eventos_seguridad
                   (id, tipo, severidad, titulo, descripcion, origen_hmac,
                    ruta, metodo, estado_http, request_id, cantidad, estado, creado)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'abierta', ?)""",
                (
                    uuid.uuid4().hex,
                    tipo,
                    str(regla["severidad"]),
                    str(regla["titulo"]),
                    descripcion,
                    origen[-16:],
                    ruta_segura,
                    metodo_seguro,
                    estado_http,
                    request_id_seguro,
                    cantidad,
                    datetime.now(timezone.utc).isoformat(timespec="seconds"),
                ),
            )
            con.execute(
                "UPDATE contadores_seguridad SET ultima_alerta = ? WHERE clave = ?",
                (ahora, clave),
            )

        # La retención sigue aplicándose, pero su trabajo pesado no se repite
        # en cada request sospechoso. Cada worker realiza mantenimiento periódico.
        if _debe_ejecutar_limpieza_retencion():
            con.execute(
                "DELETE FROM contadores_seguridad WHERE ultima_ocurrencia < ?",
                (ahora - _RETENCION_CONTADORES_SEGUNDOS,),
            )
            fecha_limite = datetime.fromtimestamp(
                ahora - _RETENCION_EVENTOS_SEGUNDOS, timezone.utc
            ).isoformat(timespec="seconds")
            con.execute(
                "DELETE FROM eventos_seguridad WHERE creado < ?",
                (fecha_limite,),
            )


def resumen_alertas_seguridad() -> dict[str, int]:
    """Devuelve contadores de alertas según el flujo de revisión nuevo."""
    fecha_limite = datetime.fromtimestamp(
        time.time() - 86400, timezone.utc
    ).isoformat(timespec="seconds")
    with conexion() as con:
        fila = con.execute(
            """SELECT
                 COUNT(*) AS total,
                 SUM(CASE WHEN COALESCE(g.estado,
                     CASE WHEN e.estado = 'abierta' THEN 'nueva' ELSE 'resuelta' END
                 ) IN ('nueva', 'en_revision') THEN 1 ELSE 0 END) AS abiertas,
                 SUM(CASE WHEN e.severidad = 'alta' AND COALESCE(g.estado,
                     CASE WHEN e.estado = 'abierta' THEN 'nueva' ELSE 'resuelta' END
                 ) IN ('nueva', 'en_revision') THEN 1 ELSE 0 END) AS altas,
                 SUM(CASE WHEN e.severidad = 'media' AND COALESCE(g.estado,
                     CASE WHEN e.estado = 'abierta' THEN 'nueva' ELSE 'resuelta' END
                 ) IN ('nueva', 'en_revision') THEN 1 ELSE 0 END) AS medias,
                 SUM(CASE WHEN e.severidad = 'baja' AND COALESCE(g.estado,
                     CASE WHEN e.estado = 'abierta' THEN 'nueva' ELSE 'resuelta' END
                 ) IN ('nueva', 'en_revision') THEN 1 ELSE 0 END) AS bajas,
                 SUM(CASE WHEN e.creado >= ? THEN 1 ELSE 0 END) AS ultimas_24h
               FROM eventos_seguridad e
               LEFT JOIN gestion_eventos_seguridad g ON g.alerta_id = e.id""",
            (fecha_limite,),
        ).fetchone()
    return {
        "total": int(fila["total"] or 0),
        "abiertas": int(fila["abiertas"] or 0),
        "altas": int(fila["altas"] or 0),
        "medias": int(fila["medias"] or 0),
        "bajas": int(fila["bajas"] or 0),
        "ultimas_24h": int(fila["ultimas_24h"] or 0),
    }


def listar_alertas_seguridad(
    consulta: str = "",
    limite: int = 50,
    offset: int = 0,
) -> tuple[list[dict], int]:
    """Lista alertas recientes con búsqueda y paginación ejecutadas en SQL."""
    limite_seguro = max(1, min(int(limite), 100))
    offset_seguro = max(0, int(offset))
    termino = str(consulta or "").strip().casefold()
    parametros: tuple = ()
    condicion = ""
    if termino:
        # La misma rutina protege las búsquedas de los demás módulos contra
        # comodines introducidos por el usuario.
        condicion = """
            WHERE lower(
                tipo || ' ' || severidad || ' ' || titulo || ' ' ||
                descripcion || ' ' || ruta || ' ' || estado
            ) LIKE ? ESCAPE '\\'
        """
        parametros = (buscar_patron_like(termino),)

    columnas = """
        id, tipo, severidad, titulo, descripcion, origen_hmac,
        ruta, metodo, estado_http, request_id, cantidad, estado,
        creado, revisado_en, revisado_por
    """
    with conexion() as con:
        total_fila = con.execute(
            f"SELECT COUNT(*) AS total FROM eventos_seguridad {condicion}",
            parametros,
        ).fetchone()
        filas = con.execute(
            f"""SELECT {columnas}
                FROM eventos_seguridad
                {condicion}
                ORDER BY creado DESC, id DESC
                LIMIT ? OFFSET ?""",
            (*parametros, limite_seguro, offset_seguro),
        ).fetchall()

    return [dict(fila) for fila in filas], int(total_fila["total"] or 0)

def marcar_alerta_revisada(evento_id: str, administrador: str) -> bool:
    """Marca una alerta como revisada y conserva quién la atendió."""
    with conexion() as con:
        resultado = con.execute(
            """UPDATE eventos_seguridad
               SET estado = 'revisada', revisado_en = ?, revisado_por = ?
               WHERE id = ? AND estado = 'abierta'""",
            (
                datetime.now(timezone.utc).isoformat(timespec="seconds"),
                str(administrador or "admin")[:80],
                str(evento_id)[:64],
            ),
        )
    return bool(getattr(resultado, "rowcount", 0))


def obtener_alerta_seguridad(evento_id: str) -> dict | None:
    """Comprueba si la alerta existe sin exponer su origen de red."""
    with conexion() as con:
        fila = con.execute(
            "SELECT id, estado FROM eventos_seguridad WHERE id = ?",
            (str(evento_id)[:64],),
        ).fetchone()
    return dict(fila) if fila is not None else None


def _tipo_silenciado_en_con(con, tipo: str, ahora_iso: str) -> bool:
    fila = con.execute(
        """SELECT 1 FROM silencios_alertas_seguridad
           WHERE tipo = ? AND silenciado_hasta > ?""",
        (tipo, ahora_iso),
    ).fetchone()
    return fila is not None


def listar_alertas_agrupadas(
    consulta: str = "",
    severidad: str = "todas",
    estado: str = "todos",
    fecha_desde: str | None = None,
    fecha_hasta: str | None = None,
    orden: str = "reciente",
    limite: int = 50,
    offset: int = 0,
) -> tuple[list[dict], int]:
    """Agrupa por tipo, origen HMAC y día UTC; conserva las ocurrencias."""
    limite_seguro = max(1, min(int(limite), 100))
    offset_seguro = max(0, int(offset))
    severidad = severidad if severidad in {"alta", "media", "baja"} else "todas"
    estado = estado if estado in {"nueva", "en_revision", "resuelta", "falso_positivo", "mixta"} else "todos"
    orden = orden if orden in {"reciente", "gravedad"} else "reciente"

    condiciones: list[str] = []
    parametros: list[str] = []
    if severidad != "todas":
        condiciones.append("e.severidad = ?")
        parametros.append(severidad)
    if fecha_desde:
        condiciones.append("substr(e.creado, 1, 10) >= ?")
        parametros.append(fecha_desde)
    if fecha_hasta:
        condiciones.append("substr(e.creado, 1, 10) <= ?")
        parametros.append(fecha_hasta)
    if consulta.strip():
        condiciones.append(
            """lower(e.tipo || ' ' || e.titulo || ' ' || e.descripcion ||
               ' ' || e.ruta || ' ' || e.origen_hmac) LIKE ? ESCAPE '\\\\'"""
        )
        parametros.append(buscar_patron_like(consulta.strip().casefold()))

    where = " WHERE " + " AND ".join(condiciones) if condiciones else ""
    estado_extra = " WHERE estado = ?" if estado != "todos" else ""
    parametros_grupos = [*parametros]
    if estado != "todos":
        parametros_grupos.append(estado)

    sql_base = f"""
        WITH base AS (
            SELECT e.tipo, e.severidad, e.titulo, e.descripcion,
                   e.origen_hmac, e.ruta, e.metodo, e.estado_http,
                   e.request_id, e.cantidad, e.creado,
                   substr(e.creado, 1, 10) AS ventana_utc,
                   COALESCE(g.estado,
                       CASE WHEN e.estado = 'abierta' THEN 'nueva' ELSE 'resuelta' END
                   ) AS estado_gestion,
                   g.responsable
            FROM eventos_seguridad e
            LEFT JOIN gestion_eventos_seguridad g ON g.alerta_id = e.id
            {where}
        ),
        grupos AS (
            SELECT tipo, origen_hmac, ventana_utc,
                   MAX(severidad) AS severidad,
                   MAX(titulo) AS titulo,
                   MAX(descripcion) AS descripcion,
                   MAX(ruta) AS ruta,
                   MAX(metodo) AS metodo,
                   MAX(estado_http) AS estado_http,
                   MAX(request_id) AS request_id,
                   SUM(cantidad) AS cantidad,
                   COUNT(*) AS ocurrencias,
                   MIN(creado) AS primera_aparicion,
                   MAX(creado) AS ultima_aparicion,
                   COUNT(DISTINCT estado_gestion) AS estados_distintos,
                   CASE WHEN COUNT(DISTINCT estado_gestion) = 1
                        THEN MIN(estado_gestion) ELSE 'mixta' END AS estado,
                   COUNT(DISTINCT COALESCE(NULLIF(responsable, ''), '__sin_asignar__'))
                       AS responsables_distintos,
                   CASE WHEN COUNT(DISTINCT COALESCE(NULLIF(responsable, ''), '__sin_asignar__')) = 1
                        THEN MAX(responsable) ELSE NULL END AS responsable,
                   COUNT(DISTINCT origen_hmac) AS origenes
            FROM base
            GROUP BY tipo, origen_hmac, ventana_utc
        )
    """
    with conexion() as con:
        cantidad_fila = con.execute(
            sql_base + f"SELECT COUNT(*) AS total FROM grupos{estado_extra}",
            tuple(parametros_grupos),
        ).fetchone()
        order_sql = (
            "ORDER BY CASE severidad WHEN 'alta' THEN 3 WHEN 'media' THEN 2 ELSE 1 END DESC, "
            "ultima_aparicion DESC"
            if orden == "gravedad"
            else "ORDER BY ultima_aparicion DESC"
        )
        filas = con.execute(
            sql_base
            + f"""SELECT * FROM grupos{estado_extra}
                {order_sql}
                LIMIT ? OFFSET ?""",
            (*parametros_grupos, limite_seguro, offset_seguro),
        ).fetchall()

    resultado = []
    for fila in filas:
        item = dict(fila)
        clave = f"{item['tipo']}:{item['origen_hmac']}:{item['ventana_utc']}"
        item["grupo_id"] = hashlib.sha256(clave.encode("utf-8")).hexdigest()[:32]
        item["origenes"] = int(item.get("origenes") or 0)
        item["cantidad"] = int(item.get("cantidad") or 0)
        item["ocurrencias"] = int(item.get("ocurrencias") or 0)
        item["responsable_varios"] = int(item.get("responsables_distintos") or 0) > 1
        resultado.append(item)
    return resultado, int(cantidad_fila["total"] or 0)


def listar_ocurrencias_grupo(
    tipo: str, origen_hmac: str, ventana_utc: str,
) -> list[dict]:
    """Devuelve cada evento individual de un grupo para expandir su detalle."""
    with conexion() as con:
        filas = con.execute(
            """SELECT e.id, e.tipo, e.severidad, e.titulo, e.descripcion,
                      e.origen_hmac, e.ruta, e.metodo, e.estado_http,
                      e.request_id, e.cantidad, e.creado, e.estado,
                      COALESCE(g.estado,
                          CASE WHEN e.estado = 'abierta' THEN 'nueva' ELSE 'resuelta' END
                      ) AS estado_gestion,
                      g.responsable, COALESCE(g.nota, '') AS nota,
                      g.actualizado_en, g.actualizado_por
               FROM eventos_seguridad e
               LEFT JOIN gestion_eventos_seguridad g ON g.alerta_id = e.id
               WHERE e.tipo = ? AND e.origen_hmac = ?
                 AND substr(e.creado, 1, 10) = ?
               ORDER BY e.creado DESC, e.id DESC
               LIMIT 100""",
            (tipo, origen_hmac, ventana_utc),
        ).fetchall()
    return [dict(fila) for fila in filas]


def _registrar_auditoria_alerta(
    con, actor: str, accion: str, recurso_tipo: str, recurso_id: str,
    detalle: str, creado: str,
) -> None:
    con.execute(
        """INSERT INTO auditoria_alertas_seguridad
           (id, actor, accion, recurso_tipo, recurso_id, detalle, creado)
           VALUES (?, ?, ?, ?, ?, ?, ?)""",
        (
            uuid.uuid4().hex, str(actor)[:80], str(accion)[:80],
            str(recurso_tipo)[:40], str(recurso_id)[:128],
            str(detalle or "")[:500], creado,
        ),
    )


def actualizar_grupo_alertas(
    tipo: str,
    origen_hmac: str,
    ventana_utc: str,
    actor: str,
    *,
    estado: str | None = None,
    responsable: str | None = None,
    nota: str = "",
) -> int:
    """Aplica una decisión de moderación a todas las ocurrencias del grupo."""
    estados = {"nueva", "en_revision", "resuelta", "falso_positivo"}
    if estado is not None and estado not in estados:
        raise ValueError("El estado de la alerta no es válido.")
    if not re.fullmatch(r"[a-f0-9]{16}", str(origen_hmac or "")):
        raise ValueError("El origen de la alerta no es válido.")
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(ventana_utc or "")):
        raise ValueError("La ventana de la alerta no es válida.")
    if tipo not in _REGLAS:
        raise ValueError("El tipo de alerta no es válido.")
    responsable_normalizado = None if responsable is None else str(responsable).strip()[:80] or None
    nota_normalizada = str(nota or "").strip()[:500]
    if estado in {"resuelta", "falso_positivo"} and not nota_normalizada:
        raise ValueError("Agregá una nota para resolver la alerta o marcarla como falso positivo.")
    ahora = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with conexion() as con:
        filas = con.execute(
            """SELECT id, estado FROM eventos_seguridad
               WHERE tipo = ? AND origen_hmac = ? AND substr(creado, 1, 10) = ?""",
            (tipo, origen_hmac, ventana_utc),
        ).fetchall()
        if not filas:
            return 0
        for fila in filas:
            anterior = con.execute(
                "SELECT estado, responsable, nota FROM gestion_eventos_seguridad WHERE alerta_id = ?",
                (fila["id"],),
            ).fetchone()
            estado_final = estado or (
                str(anterior["estado"]) if anterior else
                ("nueva" if fila["estado"] == "abierta" else "resuelta")
            )
            responsable_final = responsable_normalizado if responsable is not None else (
                str(anterior["responsable"]) if anterior and anterior["responsable"] else None
            )
            nota_final = nota_normalizada if nota else (
                str(anterior["nota"]) if anterior else ""
            )
            con.execute(
                """INSERT INTO gestion_eventos_seguridad
                   (alerta_id, estado, responsable, nota, actualizado_en, actualizado_por)
                   VALUES (?, ?, ?, ?, ?, ?)
                   ON CONFLICT(alerta_id) DO UPDATE SET
                     estado = excluded.estado,
                     responsable = excluded.responsable,
                     nota = excluded.nota,
                     actualizado_en = excluded.actualizado_en,
                     actualizado_por = excluded.actualizado_por""",
                (fila["id"], estado_final, responsable_final, nota_final, ahora, actor),
            )
        clave = hashlib.sha256(
            f"{tipo}:{origen_hmac}:{ventana_utc}".encode("utf-8")
        ).hexdigest()[:32]
        _registrar_auditoria_alerta(
            con, actor, "actualizar_alerta", "grupo_alertas", clave,
            nota_normalizada, ahora,
        )
    return len(filas)


def registrar_accion_auditoria_seguridad(
    actor: str, accion: str, recurso_tipo: str,
    recurso_id: str, detalle: str = "",
) -> None:
    """Registra una acción o acceso sensible del panel sin incluir secretos."""
    ahora = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with conexion() as con:
        _registrar_auditoria_alerta(
            con, actor, accion, recurso_tipo, recurso_id, detalle, ahora,
        )


def listar_auditoria_alertas(limite: int = 100, offset: int = 0) -> tuple[list[dict], int]:
    limite = max(1, min(int(limite), 200))
    offset = max(0, int(offset))
    with conexion() as con:
        total = con.execute(
            "SELECT COUNT(*) AS total FROM auditoria_alertas_seguridad"
        ).fetchone()
        filas = con.execute(
            """SELECT actor, accion, recurso_tipo, recurso_id, detalle, creado
               FROM auditoria_alertas_seguridad
               ORDER BY creado DESC, id DESC LIMIT ? OFFSET ?""",
            (limite, offset),
        ).fetchall()
    return [dict(fila) for fila in filas], int(total["total"] or 0)


def bloquear_origen_seguridad(
    origen_hmac: str, actor: str, horas: int | None, nota: str = "",
) -> None:
    """Bloquea una huella HMAC sin conservar ni reconstruir la IP original."""
    if not re.fullmatch(r"[a-f0-9]{16}", str(origen_hmac or "")):
        raise ValueError("La huella de origen no es válida.")
    if horas is not None and not 1 <= int(horas) <= 720:
        raise ValueError("La duración debe ser de 1 a 720 horas o indefinida.")
    ahora_dt = datetime.now(timezone.utc)
    ahora = ahora_dt.isoformat(timespec="seconds")
    expira = (
        (ahora_dt + timedelta(hours=int(horas))).isoformat(timespec="seconds")
        if horas is not None else None
    )
    with conexion() as con:
        con.execute(
            """INSERT INTO origenes_bloqueados_seguridad
               (origen_hmac, bloqueado_hasta, usuario, nota, creado, revocado_en)
               VALUES (?, ?, ?, ?, ?, NULL)
               ON CONFLICT(origen_hmac) DO UPDATE SET
                 bloqueado_hasta = excluded.bloqueado_hasta,
                 usuario = excluded.usuario,
                 nota = excluded.nota,
                 creado = excluded.creado,
                 revocado_en = NULL""",
            (origen_hmac, expira, actor, str(nota or "")[:500], ahora),
        )
        _registrar_auditoria_alerta(
            con, actor, "bloquear_origen", "origen_hmac", origen_hmac,
            str(nota or "")[:500], ahora,
        )


def desbloquear_origen_seguridad(origen_hmac: str, actor: str, nota: str = "") -> bool:
    ahora = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with conexion() as con:
        cursor = con.execute(
            """UPDATE origenes_bloqueados_seguridad
               SET revocado_en = ?
               WHERE origen_hmac = ? AND revocado_en IS NULL""",
            (ahora, origen_hmac),
        )
        if not getattr(cursor, "rowcount", 0):
            return False
        _registrar_auditoria_alerta(
            con, actor, "desbloquear_origen", "origen_hmac", origen_hmac,
            str(nota or "")[:500], ahora,
        )
    return True


def origen_hmac_bloqueado(ip_cliente: str | None) -> bool:
    """Comprueba bloqueos vigentes usando la misma huella HMAC que las alertas."""
    if not ip_cliente:
        return False
    origen = _huella_origen(str(ip_cliente))[-16:]
    ahora = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with conexion() as con:
        fila = con.execute(
            """SELECT 1 FROM origenes_bloqueados_seguridad
               WHERE origen_hmac = ? AND revocado_en IS NULL
                 AND (bloqueado_hasta IS NULL OR bloqueado_hasta > ?)""",
            (origen, ahora),
        ).fetchone()
    return fila is not None


def silenciar_tipo_alerta(tipo: str, actor: str, horas: int, nota: str = "") -> str:
    """Silencia un tipo de alerta durante un máximo de siete días."""
    if tipo not in _REGLAS:
        raise ValueError("El tipo de alerta no es válido.")
    if not 1 <= int(horas) <= 168:
        raise ValueError("El silencio debe durar entre 1 y 168 horas.")
    ahora_dt = datetime.now(timezone.utc)
    ahora = ahora_dt.isoformat(timespec="seconds")
    hasta = (ahora_dt + timedelta(hours=int(horas))).isoformat(timespec="seconds")
    with conexion() as con:
        con.execute(
            """INSERT INTO silencios_alertas_seguridad
               (tipo, silenciado_hasta, usuario, nota, actualizado_en)
               VALUES (?, ?, ?, ?, ?)
               ON CONFLICT(tipo) DO UPDATE SET
                 silenciado_hasta = excluded.silenciado_hasta,
                 usuario = excluded.usuario,
                 nota = excluded.nota,
                 actualizado_en = excluded.actualizado_en""",
            (tipo, hasta, actor, str(nota or "")[:500], ahora),
        )
        _registrar_auditoria_alerta(
            con, actor, "silenciar_tipo", "tipo_alerta", tipo,
            str(nota or "")[:500], ahora,
        )
    return hasta
