# Archivo: backend/modulos/pagos/persistencia/metodos_pago.py
"""Persistencia de los métodos de pago y cobro de cada cuenta."""
from __future__ import annotations

from compartido.fechas import normalizar_iso_utc
from compartido.persistencia import bloquear_recurso, conexion


def listar_metodos_pago(usuario_id: str, finalidad: str = "pago") -> list[dict]:
    with conexion() as con:
        filas = con.execute(
            """SELECT * FROM metodos_pago WHERE usuario_id = ? AND finalidad = ?
               ORDER BY principal DESC, creado_iso DESC, creado DESC""",
            (usuario_id, finalidad),
        ).fetchall()
    return [dict(fila) for fila in filas]


def agregar_metodo_pago(metodo: dict) -> None:
    with conexion() as con:
        finalidad = metodo.get("finalidad", "pago")
        metodo["finalidad"] = finalidad
        bloquear_recurso(con, _recurso_metodos(metodo["usuario_id"], finalidad))
        metodo["principal"] = int(not _hay_metodo_principal(con, metodo))
        _insertar_metodo(con, metodo)


def _recurso_metodos(usuario_id: str, finalidad: str) -> str:
    return f"metodos_pago:{usuario_id}:{finalidad}"


def _hay_metodo_principal(con, metodo: dict) -> bool:
    return con.execute(
        """SELECT 1 FROM metodos_pago
           WHERE usuario_id = ? AND finalidad = ? AND principal = 1 LIMIT 1""",
        (metodo["usuario_id"], metodo.get("finalidad", "pago")),
    ).fetchone() is not None


def _insertar_metodo(con, metodo: dict) -> None:
    con.execute(
        """INSERT INTO metodos_pago
           (id, usuario_id, tipo, titular, ultimos4, marca, principal, creado,
            creado_iso, finalidad, referencia)
           VALUES (:id, :usuario_id, :tipo, :titular, :ultimos4, :marca,
                   :principal, :creado, :creado_iso, :finalidad, :referencia)""",
        {
            **metodo,
            "creado_iso": metodo.get("creado_iso") or normalizar_iso_utc(metodo["creado"]),
            "referencia": metodo.get("referencia"),
        },
    )


def marcar_metodo_principal(usuario_id: str, metodo_id: str, finalidad: str = "pago") -> bool:
    with conexion() as con:
        bloquear_recurso(con, _recurso_metodos(usuario_id, finalidad))
        if not _pertenece_al_usuario(con, usuario_id, metodo_id, finalidad):
            return False
        con.execute(
            "UPDATE metodos_pago SET principal = 0 WHERE usuario_id = ? AND finalidad = ?",
            (usuario_id, finalidad),
        )
        cursor = con.execute(
            """UPDATE metodos_pago SET principal = 1
               WHERE id = ? AND usuario_id = ? AND finalidad = ?""",
            (metodo_id, usuario_id, finalidad),
        )
        return cursor.rowcount == 1


def _pertenece_al_usuario(con, usuario_id: str, metodo_id: str, finalidad: str) -> bool:
    return con.execute(
        "SELECT 1 FROM metodos_pago WHERE id = ? AND usuario_id = ? AND finalidad = ?",
        (metodo_id, usuario_id, finalidad),
    ).fetchone() is not None


def eliminar_metodo_pago(usuario_id: str, metodo_id: str, finalidad: str = "pago") -> bool:
    with conexion() as con:
        bloquear_recurso(con, _recurso_metodos(usuario_id, finalidad))
        if not _eliminar_metodo(con, usuario_id, metodo_id, finalidad):
            return False
        _promover_metodo_reciente(con, usuario_id, finalidad)
    return True


def _eliminar_metodo(con, usuario_id: str, metodo_id: str, finalidad: str) -> bool:
    cursor = con.execute(
        "DELETE FROM metodos_pago WHERE id = ? AND usuario_id = ? AND finalidad = ?",
        (metodo_id, usuario_id, finalidad),
    )
    return cursor.rowcount > 0


def _promover_metodo_reciente(con, usuario_id: str, finalidad: str) -> None:
    principal = con.execute(
        "SELECT 1 FROM metodos_pago WHERE usuario_id = ? AND finalidad = ? AND principal = 1",
        (usuario_id, finalidad),
    ).fetchone()
    if principal:
        return
    con.execute(
        """UPDATE metodos_pago SET principal = 1 WHERE id = (
           SELECT id FROM metodos_pago WHERE usuario_id = ? AND finalidad = ?
           ORDER BY creado_iso DESC, creado DESC LIMIT 1)""",
        (usuario_id, finalidad),
    )
