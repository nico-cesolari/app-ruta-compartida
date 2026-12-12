# Archivo: backend/modulos/identidad/persistencia/licencias.py
"""Persistencia y vigencia de licencias de conducir."""
from __future__ import annotations

import re
import unicodedata
from datetime import datetime
from zoneinfo import ZoneInfo

from compartido.persistencia import conexion
from modulos.identidad.persistencia.cuentas import bloquear_cuenta_activa
from . import roles


def _hoy() -> str:
    """Usa la fecha local de Córdoba para reglas de vencimiento."""
    return datetime.now(ZoneInfo("America/Argentina/Cordoba")).date().isoformat()


def _licencia_vigente(con, usuario_id: str, hoy: str) -> bool:
    """Consulta la vigencia sin modificar roles ni datos durante una lectura."""
    vigente = con.execute(
        """SELECT 1 FROM licencias_conducir
           WHERE usuario_id = ? AND estado = 'validada' AND vencimiento >= ?""",
        (usuario_id, hoy),
    ).fetchone()
    return vigente is not None


def licencia_vigente_en_transaccion(con, usuario_id: str) -> bool:
    """Evalúa la vigencia dentro de la transacción sin realizar escrituras."""
    return _licencia_vigente(con, usuario_id, _hoy())


def obtener_roles(usuario_id: str) -> list[str]:
    with conexion() as con:
        asignados = roles.listar_roles(con, usuario_id)
        if "conductor" in asignados and not _licencia_vigente(con, usuario_id, _hoy()):
            return [rol for rol in asignados if rol != "conductor"]
        return asignados


def guardar_licencia_conducir(licencia: dict) -> None:
    with conexion() as con:
        bloquear_cuenta_activa(con, licencia['usuario_id'])
        _guardar_licencia(con, licencia)
        if licencia["estado"] != "validada":
            roles.quitar_conductor(con, licencia["usuario_id"])


def _guardar_licencia(con, licencia: dict) -> None:
    con.execute(
        """INSERT INTO licencias_conducir
           (usuario_id, imagen, estado, vencimiento, motivo, validada_en,
            nombre_completo, consentimiento_analisis_ia, consentimiento_analisis_ia_en,
            consentimiento_analisis_ia_version)
           VALUES (:usuario_id, :imagen, :estado, :vencimiento, :motivo, :validada_en,
            :nombre_completo, :consentimiento_analisis_ia, :consentimiento_analisis_ia_en,
            :consentimiento_analisis_ia_version)
           ON CONFLICT(usuario_id) DO UPDATE SET
             imagen = excluded.imagen, estado = excluded.estado,
             vencimiento = excluded.vencimiento, motivo = excluded.motivo,
             validada_en = excluded.validada_en, nombre_completo = excluded.nombre_completo,
             consentimiento_analisis_ia = excluded.consentimiento_analisis_ia,
             consentimiento_analisis_ia_en = excluded.consentimiento_analisis_ia_en,
             consentimiento_analisis_ia_version = excluded.consentimiento_analisis_ia_version,
             revision_manual_por = NULL,
             revision_manual_en = NULL,
             revision_manual_motivo = NULL""",
        {**licencia, "nombre_completo": licencia.get("nombre_completo")},
    )


def obtener_licencia_conducir(usuario_id: str) -> dict | None:
    with conexion() as con:
        fila = con.execute(
            """SELECT usuario_id, estado, vencimiento, motivo, validada_en, nombre_completo
               FROM licencias_conducir WHERE usuario_id = ?""",
            (usuario_id,),
        ).fetchone()
    return dict(fila) if fila else None


def _tokens_nombre(valor: str | None) -> tuple[str, ...]:
    if not valor:
        return ()
    normal = unicodedata.normalize("NFKD", valor).encode("ascii", "ignore").decode().upper()
    return tuple(sorted(re.findall(r"[A-Z0-9]+", normal)))


def nombres_coinciden_con_licencia(nombre_usuario: str, nombre_licencia: str | None) -> bool:
    usuario, licencia = _tokens_nombre(nombre_usuario), _tokens_nombre(nombre_licencia)
    return len(usuario) >= 2 and usuario == licencia


def conductor_habilitado(usuario_id: str) -> bool:
    with conexion() as con:
        return _licencia_vigente(con, usuario_id, _hoy())


def expirar_licencias_conducir() -> int:
    hoy = _hoy()
    with conexion() as con:
        _marcar_licencias_vencidas(con, hoy)
        return roles.revocar_conductores_sin_licencia(con, hoy)


def _marcar_licencias_vencidas(con, hoy: str) -> None:
    con.execute(
        """UPDATE licencias_conducir SET estado = 'vencida',
           motivo = 'La licencia venció. Subí una licencia renovada.'
           WHERE estado = 'validada' AND (vencimiento IS NULL OR vencimiento < ?)""",
        (hoy,),
    )


def revisar_licencia_conducir(
    usuario_id: str, aprobada: bool, motivo: str, revisor_id: str,
) -> dict:
    """Aplica una decisión humana explícita y auditable sobre una licencia pendiente."""
    estado_nuevo = "validada" if aprobada else "rechazada"
    razon = str(motivo or "").strip()[:500]
    if not aprobada and len(razon) < 5:
        raise ValueError("Indicá un motivo para rechazar la licencia.")
    if not revisor_id:
        raise ValueError("No se pudo identificar al revisor administrativo.")
    with conexion() as con:
        bloquear_cuenta_activa(con, usuario_id)
        fila = con.execute(
            """SELECT estado, vencimiento, validada_en, nombre_completo
               FROM licencias_conducir WHERE usuario_id = ?""",
            (usuario_id,),
        ).fetchone()
        if not fila:
            raise ValueError("No se encontró la licencia para revisar.")
        if fila["estado"] != "pendiente":
            raise ValueError("La licencia ya no está pendiente de revisión.")
        if aprobada and (
            not fila["vencimiento"] or fila["vencimiento"] < _hoy()
            or not fila["nombre_completo"]
        ):
            raise ValueError("No se puede aprobar una licencia vencida o sin titular reconocido.")
        ahora = datetime.now(ZoneInfo("America/Argentina/Cordoba")).isoformat(timespec="seconds")
        # PostgreSQL exige una expresión booleana en CASE WHEN; el
        # adaptador legado enviaba 1/0. Calculamos el valor en Python y
        # conservamos la fecha anterior cuando la licencia se rechaza.
        validada_en = ahora if aprobada else fila["validada_en"]
        cursor = con.execute(
            """UPDATE licencias_conducir
               SET estado = ?, motivo = ?, revision_manual_por = ?,
                   revision_manual_en = ?, revision_manual_motivo = ?,
                   validada_en = ?
               WHERE usuario_id = ? AND estado = 'pendiente'""",
            (
                estado_nuevo, razon or "Documento verificado manualmente.",
                revisor_id, ahora, razon or "Aprobación manual.",
                validada_en, usuario_id,
            ),
        )
        if cursor.rowcount != 1:
            raise ValueError("La licencia fue modificada por otra operación. Actualizá el panel.")
        if aprobada:
            con.execute(
                "INSERT OR IGNORE INTO roles_usuario (usuario_id, rol) VALUES (?, 'conductor')",
                (usuario_id,),
            )
        else:
            roles.quitar_conductor(con, usuario_id)
        resultado = con.execute(
            """SELECT usuario_id, estado, vencimiento, motivo, validada_en,
                      revision_manual_por, revision_manual_en, revision_manual_motivo
               FROM licencias_conducir WHERE usuario_id = ?""",
            (usuario_id,),
        ).fetchone()
    return dict(resultado)


def obtener_imagen_licencia(usuario_id: str) -> str | None:
    """Lee solo la clave privada necesaria para reemplazar un documento."""
    with conexion() as con:
        fila = con.execute(
            "SELECT imagen FROM licencias_conducir WHERE usuario_id = ?",
            (usuario_id,),
        ).fetchone()
    return str(fila["imagen"]) if fila and fila["imagen"] else None
