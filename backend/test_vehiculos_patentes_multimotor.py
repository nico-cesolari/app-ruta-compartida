# Archivo: backend/test_vehiculos_patentes_multimotor.py
"""El registro de patentes en revisión funciona igual en SQLite y PostgreSQL."""
from __future__ import annotations

from contextlib import contextmanager

from modulos.identidad.persistencia import vehiculos
from modulos.identidad.persistencia import cuentas


def _datos(patente: str, marca_modelo: str) -> dict:
    return {
        "marca_modelo": marca_modelo,
        "marca": None,
        "modelo": None,
        "version": None,
        "tipo_vehiculo": "auto",
        "anio": 2024,
        "patente": patente,
        "color": "Blanco",
        "foto_vehiculo": "vehiculos/foto.jpg",
    }


def test_dos_reclamos_no_bloquean_al_registro_verificado_en_ambos_motores(
    conexion_integracion, monkeypatch,
):
    con = conexion_integracion
    usuarios = [
        ("titular-multimotor", "titular-multimotor@example.test"),
        ("reclamante-a-multimotor", "reclamante-a-multimotor@example.test"),
        ("reclamante-b-multimotor", "reclamante-b-multimotor@example.test"),
    ]
    for usuario_id, correo in usuarios:
        con.execute(
            """INSERT INTO usuarios (google_id, email, nombre)
               VALUES (?, ?, ?) ON CONFLICT (google_id) DO NOTHING""",
            (usuario_id, correo, usuario_id),
        )
    con.execute(
        """CREATE TEMP TABLE vehiculos_conductor (
            id TEXT PRIMARY KEY,
            usuario_id TEXT NOT NULL,
            marca_modelo TEXT NOT NULL,
            marca TEXT,
            modelo TEXT,
            version TEXT,
            tipo_vehiculo TEXT NOT NULL,
            asientos_pasajeros INTEGER NOT NULL DEFAULT 4,
            anio INTEGER NOT NULL,
            patente TEXT NOT NULL,
            color TEXT NOT NULL,
            foto_vehiculo TEXT NOT NULL,
            estado TEXT NOT NULL DEFAULT 'activo',
            estado_patente TEXT NOT NULL DEFAULT 'verificada',
            es_principal INTEGER NOT NULL DEFAULT 0,
            creado TEXT NOT NULL,
            actualizado TEXT NOT NULL,
            revision INTEGER NOT NULL DEFAULT 1
        )"""
    )
    con.execute(
        """CREATE UNIQUE INDEX idx_vehiculos_conductor_patente_verificada
           ON vehiculos_conductor (patente)
           WHERE estado = 'activo' AND estado_patente = 'verificada'"""
    )

    @contextmanager
    def abrir():
        yield con

    monkeypatch.setattr(vehiculos, "conexion", abrir)
    monkeypatch.setattr(vehiculos, "bloquear_recurso", lambda *_args: None)
    monkeypatch.setattr(vehiculos, "bloquear_recursos", lambda *_args: None)
    monkeypatch.setattr(cuentas, "bloquear_recurso", lambda *_args: None)

    titular = vehiculos.crear_vehiculo(
        "titular-multimotor", _datos("AA123BB", "Toyota Corolla"),
    )
    disputa_a = vehiculos.crear_vehiculo(
        "reclamante-a-multimotor", _datos("AA123BB", "Honda Civic"),
    )
    disputa_b = vehiculos.crear_vehiculo(
        "reclamante-b-multimotor", _datos("AA123BB", "Ford Focus"),
    )

    assert titular["estado_patente"] == "verificada"
    assert titular["es_principal"] == 1
    assert disputa_a["estado_patente"] == "pendiente_verificacion"
    assert disputa_b["estado_patente"] == "pendiente_verificacion"
    assert disputa_a["es_principal"] == 0
    assert disputa_b["es_principal"] == 0

    filas = con.execute(
        """SELECT estado_patente, COUNT(*) AS cantidad
           FROM vehiculos_conductor WHERE patente = ?
           GROUP BY estado_patente ORDER BY estado_patente""",
        ("AA123BB",),
    ).fetchall()
    totales = {fila["estado_patente"]: fila["cantidad"] for fila in filas}
    assert totales == {
        "pendiente_verificacion": 2,
        "verificada": 1,
    }

    publicable = vehiculos.obtener_vehiculo_activo_para_publicacion(
        con, "titular-multimotor", titular["id"],
    )
    assert publicable["patente"] == "AA123BB"
    for usuario_id, _correo in usuarios:
        con.execute("DELETE FROM usuarios WHERE google_id = ?", (usuario_id,))
