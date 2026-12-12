# Archivo: backend/modulos/identidad/persistencia/objetos_privados.py
"""Consultas de claves privadas asociadas a una cuenta de Identidad."""

from __future__ import annotations

from compartido.medios import es_clave_imagen_privada


def listar_objetos_de_cuenta(con, usuario_id: str) -> list[str]:
    """Lista imágenes actuales e históricas que deben purgarse al eliminar la cuenta.

    La consulta se recibe con la conexión de la transacción de baja para que
    quien la invoque ya haya adquirido el bloqueo global de la cuenta.
    """
    usuario = con.execute(
        "SELECT foto FROM usuarios WHERE google_id = ? AND eliminada_en IS NULL",
        (usuario_id,),
    ).fetchone()
    perfil = con.execute(
        "SELECT foto_vehiculo FROM perfiles_conductor WHERE usuario_id = ?",
        (usuario_id,),
    ).fetchone()
    licencia = con.execute(
        "SELECT imagen FROM licencias_conducir WHERE usuario_id = ?",
        (usuario_id,),
    ).fetchone()
    fotos_vehiculos = con.execute(
        """SELECT foto_vehiculo AS foto FROM vehiculos_conductor
           WHERE usuario_id = ? AND foto_vehiculo IS NOT NULL
           UNION
           SELECT vehiculo_foto_snapshot AS foto FROM viajes
           WHERE conductor_id = ? AND vehiculo_foto_snapshot IS NOT NULL""",
        (usuario_id, usuario_id),
    ).fetchall()

    valores = [
        usuario["foto"] if usuario else None,
        perfil["foto_vehiculo"] if perfil else None,
        licencia["imagen"] if licencia else None,
        *(fila["foto"] for fila in fotos_vehiculos),
    ]
    return sorted({
        valor for valor in valores
        if es_clave_imagen_privada(valor)
    })
