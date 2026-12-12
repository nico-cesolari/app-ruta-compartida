# Archivo: backend/migrar_media_identidad.py
"""Migra imágenes Base64 antiguas de Identidad a Storage privado.

Ejecutar con un backup reciente y Supabase Storage ya configurado:
    python migrar_media_identidad.py
La operación es idempotente y actualiza cada fila con compare-and-swap.
"""
from __future__ import annotations

import logging

from compartido.persistencia import bloquear_recurso, conexion, inicializar
from modulos.identidad.almacenamiento import (
    eliminar_imagen_identidad,
    guardar_imagen_identidad,
)

_LOG = logging.getLogger("ruta.migracion_media")
_TABLAS = (
    ("usuarios", "google_id", "foto", "perfil"),
    ("perfiles_conductor", "usuario_id", "foto_vehiculo", "vehiculo"),
    ("licencias_conducir", "usuario_id", "imagen", "licencia"),
)


_TAMANO_LOTE = 20


def migrar_media_identidad() -> dict[str, int]:
    """Migra Base64 por lotes sin cargar la biblioteca completa en memoria."""
    inicializar()
    resultado = {"migradas": 0, "omitidas": 0, "fallidas": 0}
    for tabla, clave, columna, categoria in _TABLAS:
        ultimo_id = None
        while True:
            registros = _listar_imagenes_base64(
                tabla, clave, columna, despues_de=ultimo_id,
            )
            if not registros:
                break
            for registro in registros:
                _migrar_fila(tabla, clave, columna, categoria, registro, resultado)
            ultimo_id = registros[-1][0]
    return resultado


def _listar_imagenes_base64(
    tabla: str, clave: str, columna: str, despues_de: str | None = None,
):
    """Lee un lote acotado mediante paginación keyset sobre claves estables."""
    consulta = (
        f"SELECT {clave}, {columna} FROM {tabla} "
        f"WHERE {columna} LIKE 'data:image/%'"
    )
    parametros: tuple = ()
    if despues_de is not None:
        consulta += f" AND {clave} > ?"
        parametros = (despues_de,)
    consulta += f" ORDER BY {clave} LIMIT ?"
    parametros += (_TAMANO_LOTE,)
    with conexion() as con:
        filas = con.execute(consulta, parametros).fetchall()
    return [(str(fila[clave]), str(fila[columna])) for fila in filas]


def _migrar_fila(tabla, clave, columna, categoria, registro, resultado) -> None:
    usuario_id, base64_original = registro
    try:
        ruta = guardar_imagen_identidad(usuario_id, categoria, base64_original)
        with conexion() as con:
            bloquear_recurso(con, f"migrar-media:{tabla}:{usuario_id}")
            cursor = con.execute(
                f"UPDATE {tabla} SET {columna} = ? "
                f"WHERE {clave} = ? AND {columna} = ?",
                (ruta, usuario_id, base64_original),
            )
        if cursor.rowcount == 1:
            resultado["migradas"] += 1
        else:
            eliminar_imagen_identidad(ruta)
            resultado["omitidas"] += 1
    except Exception:
        resultado["fallidas"] += 1
        _LOG.exception("No se pudo migrar media de %s para %s.", tabla, usuario_id)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    print(migrar_media_identidad())
