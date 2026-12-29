# Archivo: backend/test_perfiles_publicos_modular.py
"""Pruebas de privacidad y relaciones del repositorio de perfiles públicos."""
from __future__ import annotations

import sqlite3

from modulos.social.persistencia import perfiles_publicos as repositorio
from modulos.social.casos_uso import perfiles_publicos as caso_uso_perfiles_publicos

ESQUEMA_PERFIL = """
CREATE TABLE usuarios (google_id TEXT, nombre TEXT, foto TEXT, ciudad TEXT, bio TEXT, creado TEXT, email TEXT);
CREATE TABLE usuarios_bloqueados (bloqueador_id TEXT, bloqueado_id TEXT);
CREATE TABLE viajes (id TEXT, conductor_id TEXT, estado TEXT, fecha_salida TEXT, creado TEXT);
CREATE TABLE conversaciones (pasajero_id TEXT, conductor_id TEXT);
CREATE TABLE conversaciones_amigos (usuario_1_id TEXT, usuario_2_id TEXT);
CREATE TABLE solicitudes_reserva (id TEXT, pasajero_id TEXT, viaje_id TEXT, estado TEXT);
CREATE TABLE roles_usuario (usuario_id TEXT, rol TEXT, habilitado_en TEXT);
CREATE TABLE licencias_conducir (usuario_id TEXT, estado TEXT, vencimiento TEXT);
CREATE TABLE calificaciones (destinatario_id TEXT, rol_destinatario TEXT, puntaje REAL, autor_id TEXT, comentario TEXT, creado TEXT);
CREATE TABLE perfiles_conductor (usuario_id TEXT, marca_modelo TEXT, marca TEXT, modelo TEXT, version TEXT, anio INTEGER, color TEXT, foto_vehiculo TEXT);
CREATE TABLE vehiculos_conductor (
    id TEXT, usuario_id TEXT, marca_modelo TEXT, marca TEXT, modelo TEXT,
    version TEXT, anio INTEGER, patente TEXT, color TEXT, foto_vehiculo TEXT,
    estado TEXT, es_principal INTEGER, creado TEXT, actualizado TEXT
);
INSERT INTO usuarios VALUES ('u1', 'Ana', NULL, 'Bell Ville', 'Bio', '2024-01-01', 'privado@test.com');
INSERT INTO usuarios VALUES ('u2', 'Luis', NULL, 'Villa María', '', '2024-01-01', 'otro@test.com');
INSERT INTO roles_usuario (usuario_id, rol, habilitado_en) VALUES ('u2', 'conductor', NULL);
INSERT INTO viajes VALUES ('v1', 'u2', 'publicado', '2099-01-01', '2026-05-01T09:00:00+00:00');
INSERT INTO conversaciones VALUES ('u1', 'u2');
"""


def _conexion() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(ESQUEMA_PERFIL)
    return con


def test_persona_publica_no_devuelve_campos_privados() -> None:
    con = _conexion()
    persona = repositorio.obtener_persona(con, "u2")
    assert persona["google_id"] == "u2"
    assert "email" not in persona.keys()
    con.close()


def test_bloqueos_y_actividad_compartida_controlan_acceso() -> None:
    con = _conexion()
    assert repositorio.comparte_actividad(con, "u1", "u2")
    assert repositorio.tiene_viajes_publicados(con, "u2", "2026-11-01")
    con.execute("INSERT INTO usuarios_bloqueados VALUES ('u2', 'u1')")
    assert repositorio.tiene_bloqueo(con, "u1", "u2")
    con.close()


def test_perfil_publico_compone_datos_de_conductor() -> None:
    con = _conexion()
    _insertar_datos_conductor(con)
    _verificar_datos_conductor(con)
    con.close()


def _insertar_datos_conductor(con: sqlite3.Connection) -> None:
    con.execute(
        "INSERT INTO licencias_conducir VALUES ('u2', 'validada', 'Luis Pérez', '2099-01-01')"
    )
    con.execute(
        "INSERT INTO calificaciones VALUES ('u2', 'conductor', 5, 'u1', 'Buen viaje', '2026-10-01')"
    )
    con.execute(
        """INSERT INTO vehiculos_conductor
           (id, usuario_id, marca_modelo, marca, modelo, version, anio, patente,
            color, foto_vehiculo, estado, es_principal, creado, actualizado)
           VALUES ('vehiculo-u2', 'u2', 'Toyota Corolla', 'Toyota', 'Corolla',
                   'XEI', 2023, 'AA123BB', 'Blanco',
                   'vehiculos/u2/principal/auto.jpg', 'activo', 1,
                   '2026-01-01', '2026-01-01')"""
    )


def _verificar_datos_conductor(con: sqlite3.Connection) -> None:
    assert "conductor" in repositorio.obtener_roles(con, "u2")
    assert repositorio.conductor_verificado(con, "u2", "2026-11-01")
    assert repositorio.contar_viajes_finalizados(con, "u2") == 0
    assert repositorio.obtener_valoracion(con, "u2")["promedio"] == 5
    assert repositorio.listar_resenas(con, "u2")[0]["autor_nombre"] == "Ana"
    assert repositorio.obtener_vehiculo(con, "u2")["marca_modelo"] == "Toyota Corolla"



def test_inicio_conductor_usa_actividad_historica_y_fecha_de_habilitacion_si_existe():
    con = _conexion()
    _insertar_datos_conductor(con)
    # El primer vehículo registrado aporta una fecha histórica verificable para perfiles legados.
    assert repositorio.obtener_inicio_conductor(con, "u2") == "2026-01-01"
    assert repositorio.inicio_conductor_es_referencial(con, "u2") is True
    fecha_habilitacion = "2026-06-18T11:45:00+00:00"
    con.execute(
        "UPDATE roles_usuario SET habilitado_en = ? WHERE usuario_id = 'u2' AND rol = 'conductor'",
        (fecha_habilitacion,),
    )
    assert repositorio.obtener_inicio_conductor(con, "u2") == fecha_habilitacion
    assert repositorio.inicio_conductor_es_referencial(con, "u2") is False
    assert repositorio.obtener_inicio_conductor(con, "u1") is None
    con.close()


def test_foto_de_vehiculo_se_firma_al_presentar_perfil_autorizado():
    from modulos.social.casos_uso.perfiles_publicos import _presentar_vehiculo

    clave = "vehiculos/u2/principal/auto.jpg"
    vehiculo = {
        "marca_modelo": "Toyota Corolla",
        "marca": "Toyota",
        "modelo": "Corolla",
        "version": "XEI",
        "anio": 2023,
        "color": "Blanco",
        "foto_vehiculo": clave,
    }

    presentado = _presentar_vehiculo(
        vehiculo,
        presentar_foto=lambda ruta: f"https://storage.example/signed/{ruta}",
    )

    assert presentado["foto_vehiculo"] == (
        f"https://storage.example/signed/{clave}"
    )
    assert presentado["marca_modelo"] == "Toyota Corolla"
    assert presentado["version"] == "XEI"
    assert "patente" not in presentado



def test_perfil_publico_muestra_el_vehiculo_principal_de_la_flota():
    con = _conexion()
    con.executemany(
        """INSERT INTO vehiculos_conductor
           (id, usuario_id, marca_modelo, marca, modelo, version, anio,
            patente, color, foto_vehiculo, estado, es_principal, creado, actualizado)
           VALUES (?, 'u2', ?, ?, ?, ?, ?, ?, ?, ?, 'activo', ?, ?, ?)""",
        [
            ("v-auto", "Toyota Corolla", "Toyota", "Corolla", "XEI",
             2022, "AA123BB", "Blanco", "vehiculos/u2/toyota.jpg", 0,
             "2026-01-01", "2026-01-01"),
            ("v-principal", "Ford Focus", "Ford", "Focus", "SE",
             2024, "AB123CD", "Gris", "vehiculos/u2/ford.jpg", 1,
             "2026-02-01", "2026-02-01"),
        ],
    )
    elegido = repositorio.obtener_vehiculo(con, "u2")
    assert elegido["marca_modelo"] == "Ford Focus"
    assert elegido["version"] == "SE"
    assert elegido["foto_vehiculo"] == "vehiculos/u2/ford.jpg"
    assert "patente" not in elegido.keys()
    con.close()


def test_datos_mochilero_tolera_tabla_ausente() -> None:
    con = _conexion()
    try:
        assert caso_uso_perfiles_publicos._datos_mochilero(con, "u1", "u2") is None
    finally:
        con.close()
