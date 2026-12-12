# Archivo: backend/test_identidad_repositorios_modulares.py
"""Pruebas de persistencia separada por agregado en Identidad."""
from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager

from modulos.identidad import (
    repositorio_credenciales, repositorio_licencias,
    repositorio_perfiles, repositorio_registros,
)
from modulos.identidad import repositorio as fachada
from modulos.identidad.persistencia import (
    credenciales as persistencia_credenciales,
    licencias as persistencia_licencias,
    perfiles as persistencia_perfiles,
    registros as persistencia_registros,
    roles as repositorio_roles,
)
from modulos.identidad.persistencia.esquema import crear_tablas_conductor
from modulos.identidad.cifrado_correo import indice_correo, preparar_correo, migrar_tabla_correos

ESQUEMA_IDENTIDAD = """
CREATE TABLE usuarios (
    google_id TEXT PRIMARY KEY, email TEXT, email_hash TEXT, nombre TEXT, foto TEXT, creado TEXT,
    token_version INTEGER NOT NULL DEFAULT 0,
    nombre_confirmado INTEGER DEFAULT 0, telefono TEXT, ciudad TEXT, bio TEXT,
    fecha_nacimiento TEXT
);
CREATE TABLE roles_usuario (usuario_id TEXT, rol TEXT, PRIMARY KEY(usuario_id, rol));
CREATE TABLE licencias_conducir (
    usuario_id TEXT PRIMARY KEY, imagen TEXT, estado TEXT, vencimiento TEXT,
    motivo TEXT, validada_en TEXT, nombre_completo TEXT
);
CREATE TABLE perfiles_conductor (
    usuario_id TEXT PRIMARY KEY, marca_modelo TEXT, marca TEXT, modelo TEXT,
    version TEXT, anio INTEGER, patente TEXT, color TEXT, foto_vehiculo TEXT,
    creado TEXT, actualizado TEXT, revision INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE registros_pendientes (
    email TEXT PRIMARY KEY, email_hash TEXT, google_id TEXT, nombre TEXT, foto TEXT, salt BLOB,
    hash BLOB, codigo_hash TEXT, expira INTEGER, intentos INTEGER, reenvios INTEGER, creado TEXT
);
CREATE TABLE credenciales (email TEXT PRIMARY KEY, email_hash TEXT, salt BLOB, hash BLOB, usuario_id TEXT);
CREATE TABLE tokens_recuperacion_contrasena (
    email TEXT PRIMARY KEY, email_hash TEXT, token_hash TEXT, expira INTEGER, creado INTEGER
);
CREATE TABLE sesiones_refresh (
    id TEXT PRIMARY KEY, usuario_id TEXT, revocado_en INTEGER
);
"""


def _conexion(monkeypatch) -> sqlite3.Connection:
    monkeypatch.setenv(
        "JWT_SECRET",
        os.environ.get("JWT_SECRET") or "test-only-jwt-secret-not-for-production-0123456789-abcdef",
    )
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(ESQUEMA_IDENTIDAD)

    @contextmanager
    def abrir():
        yield con

    for modulo in (
        persistencia_credenciales, persistencia_licencias,
        persistencia_perfiles, persistencia_registros,
    ):
        monkeypatch.setattr(modulo, "conexion", abrir)
    return con


def test_licencia_vencida_revoca_solo_el_rol_conductor(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    con.execute("INSERT INTO roles_usuario VALUES ('u1', 'pasajero')")
    con.execute("INSERT INTO roles_usuario VALUES ('u1', 'conductor')")
    con.execute(
        """INSERT INTO licencias_conducir
           (usuario_id, estado, vencimiento) VALUES ('u1', 'validada', '2000-01-01')"""
    )

    roles = repositorio_licencias.obtener_roles("u1")
    licencia = repositorio_licencias.obtener_licencia_conducir("u1")

    assert roles == ["pasajero"]
    assert licencia["estado"] == "vencida"
    con.close()


def test_perfil_y_usuario_se_persisten_en_su_repositorio(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    repositorio_perfiles.guardar_usuario({
        "google_id": "u1", "email": "ana@example.com", "nombre": "Ana", "foto": None,
    })
    perfil = repositorio_perfiles.guardar_perfil_conductor({
        "usuario_id": "u1", "marca_modelo": "Toyota Corolla", "marca": "Toyota",
        "modelo": "Corolla", "version": "XEI", "anio": 2023,
        "patente": "AA123BB", "color": "Blanco", "foto_vehiculo": None,
        "creado": "2026-11-01", "actualizado": "2026-11-01",
    })
    usuario = repositorio_perfiles.actualizar_perfil("u1", {"ciudad": "Bell Ville", "email": "no-cambiar"})

    assert perfil["marca_modelo"] == "Toyota Corolla"
    assert (perfil["marca"], perfil["modelo"], perfil["version"]) == ("Toyota", "Corolla", "XEI")
    assert perfil["revision"] == 1
    consultado = repositorio_perfiles.obtener_perfil_conductor("u1")
    assert (consultado["marca"], consultado["modelo"], consultado["version"]) == (
        "Toyota", "Corolla", "XEI",
    )
    assert consultado["revision"] == 1
    assert usuario["ciudad"] == "Bell Ville"
    assert usuario["email"] == "ana@example.com"
    assert repositorio_perfiles.obtener_usuario("u1")["nombre"] == "Ana"
    con.close()


def test_confirmar_registro_crea_usuario_credencial_y_rol_pasajero(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    repositorio_registros.crear_registro_pendiente({
        "email": "ana@example.com", "google_id": "u1", "nombre": "Ana",
        "foto": None, "salt": b"salt", "hash": b"hash",
        "codigo_hash": "codigo-hash", "expira": 9999999999,
        "intentos": 0, "reenvios": 0, "creado": "2026-11-01",
    })

    usuario = repositorio_registros.finalizar_registro_pendiente("ana@example.com")

    assert usuario["google_id"] == "u1"
    assert con.execute("SELECT usuario_id FROM credenciales").fetchone()["usuario_id"] == "u1"
    assert usuario["email"] == "ana@example.com"
    assert con.execute("SELECT rol FROM roles_usuario").fetchone()["rol"] == "pasajero"
    assert repositorio_registros.obtener_registro_pendiente("ana@example.com") is None
    con.close()


def test_token_de_recuperacion_se_consume_al_cambiar_clave(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    email_cifrado, email_hash = preparar_correo("ana@example.com")
    con.execute(
        "INSERT INTO usuarios (google_id, email, email_hash) VALUES (?, ?, ?)",
        ("u1", email_cifrado, email_hash),
    )
    con.execute(
        "INSERT INTO credenciales (email, email_hash, salt, hash, usuario_id) VALUES (?, ?, ?, ?, ?)",
        (email_cifrado, email_hash, b"viejo", b"viejo", "u1"),
    )
    con.execute(
        "INSERT INTO sesiones_refresh (id, usuario_id, revocado_en) VALUES ('sesion-1', 'u1', NULL)"
    )
    assert repositorio_credenciales.guardar_token_recuperacion(
        "ana@example.com", "token-hash", 500, 100
    )

    actualizado = repositorio_credenciales.restablecer_contrasena_con_token(
        "token-hash", b"nuevo-salt", b"nuevo-hash", 200
    )

    credencial = repositorio_credenciales.obtener_credencial("ana@example.com")
    assert actualizado is True
    assert credencial["salt"] == b"nuevo-salt" and credencial["hash"] == b"nuevo-hash"
    assert con.execute("SELECT 1 FROM tokens_recuperacion_contrasena").fetchone() is None
    assert con.execute("SELECT token_version FROM usuarios WHERE google_id = 'u1'").fetchone()["token_version"] == 1
    assert con.execute("SELECT revocado_en FROM sesiones_refresh WHERE id = 'sesion-1'").fetchone()["revocado_en"] == 200
    con.close()


def test_repositorio_historico_reexporta_los_agregados(monkeypatch) -> None:
    assert fachada.obtener_roles is repositorio_licencias.obtener_roles
    assert fachada.guardar_usuario is repositorio_perfiles.guardar_usuario
    assert fachada.finalizar_registro_pendiente is repositorio_registros.finalizar_registro_pendiente
    assert fachada.restablecer_contrasena_con_token is repositorio_credenciales.restablecer_contrasena_con_token



def test_guardar_usuario_asegura_pasajero_sin_quitar_rol_conductor(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    con.execute("INSERT INTO usuarios (google_id, email) VALUES ('u1', 'ana@example.com')")
    con.execute("INSERT INTO roles_usuario VALUES ('u1', 'conductor')")

    repositorio_perfiles.guardar_usuario({
        "google_id": "u1", "email": "ana@example.com", "nombre": "Ana", "foto": None,
    })

    assert repositorio_roles.listar_roles(con, "u1") == ["conductor", "pasajero"]
    con.close()


def test_guardar_usuario_nuevo_crea_rol_pasajero(monkeypatch) -> None:
    con = _conexion(monkeypatch)

    repositorio_perfiles.guardar_usuario({
        "google_id": "apple-u1", "email": "ana@example.com", "nombre": "Ana", "foto": None,
    })

    assert repositorio_roles.listar_roles(con, "apple-u1") == ["pasajero"]
    con.close()



def test_correo_usado_por_otra_cuenta_ignora_el_mismo_usuario_y_cuentas_borradas(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    con.execute("ALTER TABLE usuarios ADD COLUMN eliminada_en TEXT")
    email_cifrado, email_hash = preparar_correo("ana@example.com")
    eliminado_cifrado, eliminado_hash = preparar_correo("baja@example.com")
    con.executemany(
        """INSERT INTO usuarios (google_id, email, email_hash, eliminada_en)
           VALUES (?, ?, ?, ?)""",
        [
            ("u1", email_cifrado, email_hash, None),
            ("u2", email_cifrado, email_hash, None),
            ("u3", eliminado_cifrado, eliminado_hash, "2026-11-01T00:00:00Z"),
        ],
    )

    assert persistencia_perfiles.correo_usado_por_otra_cuenta(
        " ANA@EXAMPLE.COM ", "u1",
    ) is True
    assert persistencia_perfiles.correo_usado_por_otra_cuenta(
        "ana@example.com", "u2",
    ) is True
    assert persistencia_perfiles.correo_usado_por_otra_cuenta(
        "baja@example.com", "u1",
    ) is False
    assert persistencia_perfiles.correo_usado_por_otra_cuenta("", "u1") is False
    con.close()


def test_correos_cifrados_en_base_y_legibles_desde_repositorio(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    email = "ana@example.com"
    repositorio_perfiles.guardar_usuario({
        "google_id": "u-cifrado", "email": email, "nombre": "Ana", "foto": None,
    })
    repositorio_registros.crear_registro_pendiente({
        "email": "pendiente@example.com", "google_id": "u-pendiente",
        "nombre": "Pendiente", "foto": None, "salt": b"salt", "hash": b"hash",
        "codigo_hash": "codigo", "expira": 9999999999, "intentos": 0,
        "reenvios": 0, "creado": "2026-11-01",
    })
    assert repositorio_credenciales.guardar_token_recuperacion(
        email, "token-hash-cifrado", 500, 100
    )
    repositorio_registros.crear_cuenta_local(
        {"google_id": "u-credencial", "email": "cuenta@example.com", "nombre": "Cuenta",
         "foto": None, "creado": "2026-11-01"},
        b"salt", b"hash",
    )

    correo_usuario = con.execute(
        "SELECT email FROM usuarios WHERE google_id = 'u-cifrado'"
    ).fetchone()["email"]
    correo_pendiente = con.execute(
        "SELECT email FROM registros_pendientes WHERE google_id = 'u-pendiente'"
    ).fetchone()["email"]
    correo_token = con.execute(
        "SELECT email FROM tokens_recuperacion_contrasena WHERE token_hash = 'token-hash-cifrado'"
    ).fetchone()["email"]

    assert all(valor.startswith("enc:v1:") for valor in (
        correo_usuario, correo_pendiente, correo_token,
    ))
    correo_credencial = con.execute(
        "SELECT email FROM credenciales WHERE email_hash = ?",
        (indice_correo("cuenta@example.com"),),
    ).fetchone()["email"]
    assert email not in (correo_usuario, correo_token)
    assert "cuenta@example.com" not in correo_credencial
    assert correo_credencial.startswith("enc:v1:")
    assert repositorio_perfiles.obtener_usuario("u-cifrado")["email"] == email
    assert repositorio_registros.obtener_registro_pendiente("pendiente@example.com")["email"] == "pendiente@example.com"
    assert repositorio_credenciales.obtener_credencial("cuenta@example.com") is not None

    con.close()


def test_migracion_de_correo_legacy_es_idempotente(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    con.execute(
        "INSERT INTO usuarios (google_id, email, nombre) VALUES (?, ?, ?)",
        ("legacy", "Persona@Example.com", "Persona"),
    )

    migrar_tabla_correos(con, "usuarios", unica=False)
    primer_valor = con.execute(
        "SELECT email, email_hash FROM usuarios WHERE google_id = 'legacy'"
    ).fetchone()
    migrar_tabla_correos(con, "usuarios", unica=False)
    segundo_valor = con.execute(
        "SELECT email, email_hash FROM usuarios WHERE google_id = 'legacy'"
    ).fetchone()

    assert primer_valor["email"].startswith("enc:v1:")
    assert primer_valor["email"] == segundo_valor["email"]
    assert primer_valor["email_hash"] == segundo_valor["email_hash"]
    assert repositorio_perfiles.obtener_usuario("legacy")["email"] == "persona@example.com"

    con.close()


def test_fachadas_de_identidad_reexportan_la_persistencia_canonica() -> None:
    assert repositorio_licencias.obtener_roles is persistencia_licencias.obtener_roles
    assert repositorio_perfiles.guardar_usuario is persistencia_perfiles.guardar_usuario
    assert repositorio_registros.finalizar_registro_pendiente is persistencia_registros.finalizar_registro_pendiente
    assert repositorio_credenciales.restablecer_contrasena_con_token is persistencia_credenciales.restablecer_contrasena_con_token



def test_esquema_legacy_agrega_marca_modelo_y_version_sin_perder_el_vehiculo():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute(
        "CREATE TABLE usuarios (google_id TEXT PRIMARY KEY, eliminada_en TEXT)"
    )
    con.execute(
        """CREATE TABLE perfiles_conductor (
            usuario_id TEXT PRIMARY KEY,
            marca_modelo TEXT NOT NULL,
            anio INTEGER NOT NULL,
            patente TEXT NOT NULL,
            color TEXT NOT NULL DEFAULT '',
            foto_vehiculo TEXT NOT NULL,
            creado TEXT NOT NULL,
            actualizado TEXT NOT NULL
        )"""
    )
    con.execute(
        """INSERT INTO perfiles_conductor
           VALUES ('u1', 'Toyota Corolla', 2023, 'AA123BB', 'Blanco',
                   'identidad/u1/vehiculo/auto.jpg', '2026-01-01', '2026-01-01')"""
    )

    crear_tablas_conductor(con)

    columnas = {
        fila["name"] for fila in con.execute("PRAGMA table_info(perfiles_conductor)")
    }
    vehiculo = con.execute(
        "SELECT marca_modelo, marca, modelo, version FROM perfiles_conductor WHERE usuario_id = 'u1'"
    ).fetchone()

    assert {"marca", "modelo", "version", "revision"}.issubset(columnas)
    assert tuple(vehiculo) == ("Toyota Corolla", None, None, None)
    assert con.execute(
        "SELECT revision FROM perfiles_conductor WHERE usuario_id = 'u1'"
    ).fetchone()["revision"] == 1
    con.close()


def test_usuario_para_autenticacion_devuelve_principal_minimo_sin_foto(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    columnas = {
        fila["name"] for fila in con.execute("PRAGMA table_info(usuarios)").fetchall()
    }
    if "eliminada_en" not in columnas:
        con.execute("ALTER TABLE usuarios ADD COLUMN eliminada_en TEXT")
    con.execute(
        """INSERT INTO usuarios
           (google_id, email, nombre, foto, token_version, fecha_nacimiento)
           VALUES (?, ?, ?, ?, ?, ?)""",
        ("u-auth", "ana@example.com", "Ana", "perfiles/u-auth/avatar.jpg", 7, "1990-01-01"),
    )

    usuario = persistencia_perfiles.obtener_usuario_para_autenticacion("u-auth")

    assert usuario == {
        "google_id": "u-auth", "nombre": "Ana", "token_version": 7,
    }
    con.close()


def test_usuario_para_autenticacion_ignora_cuentas_eliminadas(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    columnas = {
        fila["name"] for fila in con.execute("PRAGMA table_info(usuarios)").fetchall()
    }
    if "eliminada_en" not in columnas:
        con.execute("ALTER TABLE usuarios ADD COLUMN eliminada_en TEXT")
    con.execute(
        """INSERT INTO usuarios
           (google_id, email, nombre, token_version, eliminada_en)
           VALUES (?, ?, ?, ?, ?)""",
        ("u-borrado", "borrado@example.com", "Borrado", 0, "2026-11-29T10:00:00Z"),
    )

    assert persistencia_perfiles.obtener_usuario_para_autenticacion("u-borrado") is None
    con.close()

