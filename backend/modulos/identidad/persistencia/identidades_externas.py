
# Archivo: backend/modulos/identidad/persistencia/identidades_externas.py
"""Resuelve identidades de proveedores externos a cuentas internas."""
from __future__ import annotations

from datetime import datetime, timezone
from hashlib import sha256
from uuid import uuid4

from compartido.persistencia import bloquear_recurso, conexion

_PROVEEDORES = {"apple", "google"}


def resolver_usuario_id(proveedor: str, subject: str) -> str:
    """Obtiene o reserva el ID interno correspondiente a una identidad externa."""
    proveedor = str(proveedor or "").strip().lower()
    subject = str(subject or "").strip()

    if proveedor not in _PROVEEDORES or not subject:
        raise ValueError("La identidad externa no es válida.")

    subject_hash = sha256(subject.encode("utf-8")).hexdigest()
    usuario_legado = f"apple-{subject}" if proveedor == "apple" else subject

    with conexion() as con:
        bloquear_recurso(con, f"identidad-externa:{proveedor}:{subject_hash}")
        identidad = _obtener_identidad(con, proveedor, subject_hash)

        if identidad:
            usuario_id = identidad["usuario_id"]
            cuenta = _obtener_estado_cuenta(con, usuario_id)

            # Reserva la identidad mientras el usuario completa la edad.
            if cuenta is None:
                return usuario_id

            bloquear_recurso(con, f"cuenta:{usuario_id}")
            identidad = _obtener_identidad(con, proveedor, subject_hash)

            if identidad:
                usuario_id = identidad["usuario_id"]
                cuenta = _obtener_estado_cuenta(con, usuario_id)

                if cuenta is None or cuenta["eliminada_en"] is None:
                    return usuario_id

                nuevo_id = uuid4().hex
                _actualizar_identidad(
                    con, proveedor, subject_hash, nuevo_id,
                )
                return nuevo_id

        bloquear_recurso(con, f"cuenta:{usuario_legado}")
        cuenta = _obtener_estado_cuenta(con, usuario_legado)

        usuario_id = (
            usuario_legado
            if cuenta is not None and cuenta["eliminada_en"] is None
            else uuid4().hex
        )

        _guardar_identidad(con, proveedor, subject_hash, usuario_id)
        return usuario_id


def _obtener_identidad(con, proveedor: str, subject_hash: str):
    """Busca la asociación previamente registrada."""
    return con.execute(
        """SELECT usuario_id FROM identidades_externas
           WHERE proveedor = ? AND subject_hash = ?""",
        (proveedor, subject_hash),
    ).fetchone()


def _obtener_estado_cuenta(con, usuario_id: str):
    """Consulta si la cuenta existe y continúa activa."""
    return con.execute(
        """SELECT eliminada_en FROM usuarios
           WHERE google_id = ?""",
        (usuario_id,),
    ).fetchone()


def _guardar_identidad(
    con, proveedor: str, subject_hash: str, usuario_id: str,
) -> None:
    """Registra una identidad externa para su cuenta interna."""
    con.execute(
        """INSERT INTO identidades_externas
           (proveedor, subject_hash, usuario_id, creado)
           VALUES (?, ?, ?, ?)""",
        (
            proveedor,
            subject_hash,
            usuario_id,
            datetime.now(timezone.utc).isoformat(),
        ),
    )


def _actualizar_identidad(
    con, proveedor: str, subject_hash: str, usuario_id: str,
) -> None:
    """Desvincula el registro eliminado y reserva un ID interno nuevo."""
    con.execute(
        """UPDATE identidades_externas
           SET usuario_id = ?, creado = ?
           WHERE proveedor = ? AND subject_hash = ?""",
        (
            usuario_id,
            datetime.now(timezone.utc).isoformat(),
            proveedor,
            subject_hash,
        ),
    )
