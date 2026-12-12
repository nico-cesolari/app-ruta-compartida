# Archivo: backend/modulos/soporte/rutas/consultas.py
"""Búsqueda transversal y fachada de compatibilidad del panel."""
from __future__ import annotations

from fastapi import Header, Query

from compartido.persistencia import conexion
from modulos.identidad.api import indice_correo
from modulos.soporte.base import router
from modulos.soporte.seguridad import _autorizar_admin
from modulos.soporte.utilidades import buscar_patron
from modulos.soporte.rutas import (
    resumen as router_resumen,
    usuarios as router_usuarios,
    viajes as router_viajes,
    reservas as router_reservas,
)

admin_overview = router_resumen.admin_overview
admin_usuarios = router_usuarios.admin_usuarios
admin_viajes = router_viajes.admin_viajes
admin_reservas = router_reservas.admin_reservas


@router.get(
    "/mobile/soporte/admin/buscar",
    summary="Búsqueda global de usuarios, viajes, reservas y tickets",
)
def admin_busqueda_global(
    q: str = Query(min_length=2, max_length=120),
    limit: int = Query(default=5, ge=1, le=10),
    x_support_admin_token: str | None = Header(default=None),
) -> dict:
    """Busca referencias administrativas y omite datos personales sensibles."""
    _autorizar_admin(x_support_admin_token)
    termino = q.strip()
    patron = buscar_patron(termino)
    email_hash = indice_correo(termino) if "@" in termino else ""
    resultados = []

    with conexion() as con:
        usuarios = con.execute(
            """SELECT google_id AS id, nombre, ciudad
               FROM usuarios
               WHERE LOWER(COALESCE(google_id,'')) LIKE ? ESCAPE '\\'
                  OR LOWER(COALESCE(nombre,'')) LIKE ? ESCAPE '\\'
                  OR email_hash = ?
               ORDER BY LOWER(COALESCE(nombre,'')) LIMIT ?""",
            (patron, patron, email_hash, limit),
        ).fetchall()
        for fila in usuarios:
            resultados.append({
                "tipo": "usuario",
                "id": str(fila["id"]),
                "titulo": str(fila["nombre"] or "Usuario sin nombre"),
                "detalle": str(fila["ciudad"] or "Cuenta de Ruta Compartida"),
                "estado": "",
                "seccion": "usuarios",
            })

        viajes = con.execute(
            """SELECT v.id, v.origen, v.destino, v.estado, u.nombre AS conductor
               FROM viajes v LEFT JOIN usuarios u ON u.google_id = v.conductor_id
               WHERE LOWER(COALESCE(v.id,'')) LIKE ? ESCAPE '\\'
                  OR LOWER(COALESCE(v.origen,'')) LIKE ? ESCAPE '\\'
                  OR LOWER(COALESCE(v.destino,'')) LIKE ? ESCAPE '\\'
                  OR LOWER(COALESCE(u.nombre,'')) LIKE ? ESCAPE '\\'
               ORDER BY v.creado DESC LIMIT ?""",
            (patron, patron, patron, patron, limit),
        ).fetchall()
        for fila in viajes:
            ruta = f"{fila['origen'] or 'Origen'} → {fila['destino'] or 'Destino'}"
            resultados.append({
                "tipo": "viaje",
                "id": str(fila["id"]),
                "titulo": ruta,
                "detalle": f"Conductor: {fila['conductor'] or 'No disponible'}",
                "estado": str(fila["estado"] or ""),
                "seccion": "viajes",
            })

        reservas = con.execute(
            """SELECT r.id, r.viaje_id, r.estado, p.nombre AS pasajero,
                      v.origen, v.destino
               FROM solicitudes_reserva r
               LEFT JOIN usuarios p ON p.google_id = r.pasajero_id
               LEFT JOIN viajes v ON v.id = r.viaje_id
               WHERE LOWER(COALESCE(r.id,'')) LIKE ? ESCAPE '\\'
                  OR LOWER(COALESCE(r.viaje_id,'')) LIKE ? ESCAPE '\\'
                  OR LOWER(COALESCE(p.nombre,'')) LIKE ? ESCAPE '\\'
               ORDER BY r.actualizado DESC LIMIT ?""",
            (patron, patron, patron, limit),
        ).fetchall()
        for fila in reservas:
            ruta = f"{fila['origen'] or 'Origen'} → {fila['destino'] or 'Destino'}"
            resultados.append({
                "tipo": "reserva",
                "id": str(fila["id"]),
                "titulo": f"Reserva {fila['id']}",
                "detalle": f"{fila['pasajero'] or 'Pasajero'} · {ruta}",
                "estado": str(fila["estado"] or ""),
                "seccion": "reservas",
            })

        tickets = con.execute(
            """SELECT id, asunto, tipo, estado
               FROM tickets_soporte
               WHERE LOWER(COALESCE(id,'')) LIKE ? ESCAPE '\\'
                  OR LOWER(COALESCE(asunto,'')) LIKE ? ESCAPE '\\'
                  OR LOWER(COALESCE(tipo,'')) LIKE ? ESCAPE '\\'
               ORDER BY creado DESC LIMIT ?""",
            (patron, patron, patron, limit),
        ).fetchall()
        for fila in tickets:
            resultados.append({
                "tipo": "ticket",
                "id": str(fila["id"]),
                "titulo": str(fila["asunto"] or "Ticket sin asunto"),
                "detalle": f"{fila['tipo'] or 'Soporte'} · {fila['id']}",
                "estado": str(fila["estado"] or ""),
                "seccion": "reclamos",
            })

    return {"items": resultados, "total": len(resultados)}


__all__ = [
    "router", "admin_overview", "admin_usuarios", "admin_viajes",
    "admin_reservas", "admin_busqueda_global",
]
