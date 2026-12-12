# Archivo: backend/test_viajes_estrategias.py
"""Pruebas unitarias de las políticas polimórficas de Viajes."""
from __future__ import annotations
import sqlite3
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from modulos.identidad.errores import ErrorAccesoIdentidad
from modulos.viajes.errores import ErrorReglaViaje
from modulos.viajes.manejadores_http import registrar_manejadores_dominio
from modulos.viajes.modelos import PasajeroBody
from modulos.viajes.normalizacion_pasajeros import normalizar_pasajero
from modulos.viajes.politicas_roles import exigir_rol
from modulos.viajes.estrategias_extremos import validar_extremo

def _conexion() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    return con

def test_estrategia_extremo_resuelve_evento_y_localidad() -> None:
    con = _conexion()
    con.execute("CREATE TABLE eventos (id TEXT PRIMARY KEY, nombre TEXT NOT NULL)")
    con.execute("INSERT INTO eventos VALUES ('evento-1', 'Festival')")
    assert validar_extremo(con, "evento", None, "evento-1", "origen") == ("Festival", "evento-1")
    assert validar_extremo(con, "lugar", "Córdoba", None, "destino") == ("Córdoba", None)

def test_estrategia_extremo_rechaza_evento_inexistente() -> None:
    con = _conexion()
    con.execute("CREATE TABLE eventos (id TEXT PRIMARY KEY, nombre TEXT NOT NULL)")
    with pytest.raises(ErrorReglaViaje) as error:
        validar_extremo(con, "evento", None, "no-existe", "origen")
    assert error.value.codigo == "no_encontrado"

def test_pasajero_invitado_se_normaliza_con_validaciones() -> None:
    con = _conexion()
    pasajero = PasajeroBody(nombre="Ana", apellido="Pérez", fecha_nacimiento="1990-04-12",
                           nacionalidad="Argentina", genero="femenino")
    resultado = normalizar_pasajero(con, "propietario", pasajero)
    assert resultado["nombre_completo"] == "Ana Pérez"
    assert resultado["genero"] == "Femenino"
    assert resultado["tiene_cuenta"] is False

def test_pasajero_registrado_se_resuelve_desde_repositorio() -> None:
    con = _conexion()
    con.execute("CREATE TABLE usuarios (google_id TEXT, nombre TEXT, fecha_nacimiento TEXT)")
    con.execute("INSERT INTO usuarios VALUES ('user-1', 'Ana Pérez', '1990-04-12')")
    pasajero = PasajeroBody(usuario_id="user-1", nombre="Ana", apellido="Pérez")
    resultado = normalizar_pasajero(con, "user-1", pasajero)
    assert resultado["nombre_completo"] == "Ana Pérez"
    assert resultado["tiene_cuenta"] is True

def test_politica_general_exige_rol_habilitado() -> None:
    con = _conexion()
    con.executescript("""
        CREATE TABLE roles_usuario (usuario_id TEXT, rol TEXT);
        CREATE TABLE licencias_conducir (usuario_id TEXT, estado TEXT, motivo TEXT, vencimiento TEXT);
        CREATE TABLE perfiles_conductor (usuario_id TEXT);
        INSERT INTO roles_usuario VALUES ('user-1', 'pasajero');
    """)
    exigir_rol(con, "user-1", "pasajero")
    with pytest.raises(ErrorAccesoIdentidad) as error:
        exigir_rol(con, "user-1", "conductor")
    assert error.value.mensaje

def test_politica_conductor_exige_licencia_y_perfil() -> None:
    con = _conexion()
    con.executescript("""
        CREATE TABLE roles_usuario (usuario_id TEXT, rol TEXT);
        CREATE TABLE licencias_conducir (usuario_id TEXT, estado TEXT, motivo TEXT, vencimiento TEXT);
        CREATE TABLE perfiles_conductor (usuario_id TEXT);
        INSERT INTO roles_usuario VALUES ('user-1', 'conductor');
        INSERT INTO licencias_conducir VALUES ('user-1', 'validada', '', '2099-01-01');
        INSERT INTO perfiles_conductor VALUES ('user-1');
    """)
    exigir_rol(con, "user-1", "conductor")



def test_politica_conductor_revoca_rol_si_falta_perfil_vehiculo() -> None:
    con = _conexion()
    con.executescript("""
        CREATE TABLE roles_usuario (usuario_id TEXT, rol TEXT);
        CREATE TABLE licencias_conducir (usuario_id TEXT, estado TEXT, motivo TEXT, vencimiento TEXT);
        CREATE TABLE perfiles_conductor (usuario_id TEXT);
        INSERT INTO roles_usuario VALUES ('user-1', 'conductor');
        INSERT INTO licencias_conducir VALUES ('user-1', 'validada', '', '2099-01-01');
    """)
    with pytest.raises(ErrorAccesoIdentidad):
        exigir_rol(con, "user-1", "conductor")
    assert con.execute(
        "SELECT 1 FROM roles_usuario WHERE usuario_id = 'user-1' AND rol = 'conductor'"
    ).fetchone() is None


def test_manejadores_http_traducen_errores_sin_acoplar_el_dominio_a_fastapi() -> None:
    app = FastAPI()
    registrar_manejadores_dominio(app)

    @app.get("/viaje")
    def viaje_invalido():
        raise ErrorReglaViaje("dato_invalido", "El destino no es válido.")

    @app.get("/rol")
    def rol_no_habilitado():
        raise ErrorAccesoIdentidad("Necesitás habilitar el rol conductor.")

    cliente = TestClient(app)
    respuesta_viaje = cliente.get("/viaje")
    respuesta_rol = cliente.get("/rol")
    assert respuesta_viaje.status_code == 422
    assert respuesta_viaje.json() == {"detail": "El destino no es válido."}
    assert respuesta_rol.status_code == 403
    assert respuesta_rol.json() == {"detail": "Necesitás habilitar el rol conductor."}



def test_pasajero_invitado_rechaza_datos_personales_incompletos() -> None:
    con = _conexion()
    pasajero = PasajeroBody(
        nombre="Ana", apellido="Pérez", nacionalidad="Argentina", genero="femenino"
    )
    with pytest.raises(ErrorReglaViaje) as error:
        normalizar_pasajero(con, "propietario", pasajero)
    assert error.value.codigo == "dato_invalido"


def test_estrategia_extremo_rechaza_tipos_desconocidos() -> None:
    con = _conexion()
    with pytest.raises(ErrorReglaViaje) as error:
        validar_extremo(con, "desconocido", "Córdoba", None, "origen")
    assert error.value.codigo == "dato_invalido"



def test_normalizar_lote_consulta_usuarios_y_amistades_una_vez():
    from modulos.viajes.normalizacion_pasajeros import normalizar_pasajeros

    class ConexionContada:
        def __init__(self, conexion):
            self.conexion = conexion
            self.consultas = 0

        def execute(self, consulta, parametros=()):
            self.consultas += 1
            return self.conexion.execute(consulta, parametros)

    sqlite = _conexion()
    sqlite.executescript("""
        CREATE TABLE usuarios (
            google_id TEXT PRIMARY KEY, nombre TEXT, fecha_nacimiento TEXT
        );
        CREATE TABLE amistades (
            usuario_1_id TEXT NOT NULL,
            usuario_2_id TEXT NOT NULL,
            estado TEXT NOT NULL
        );
        INSERT INTO usuarios VALUES
            ('titular', 'Nicolás Cesolari', '2000-01-01'),
            ('amiga-a', 'Ana Pérez', '1995-04-12'),
            ('amigo-b', 'Juan Cruz', '1994-08-20');
        INSERT INTO amistades VALUES
            ('amiga-a', 'titular', 'aceptada'),
            ('titular', 'amigo-b', 'aceptada');
    """)
    con = ConexionContada(sqlite)
    entradas = [
        PasajeroBody(usuario_id="amiga-a", nombre="Ana", apellido="Pérez"),
        PasajeroBody(usuario_id="titular", nombre="Nicolás", apellido="Cesolari"),
        PasajeroBody(usuario_id="amigo-b", nombre="Juan", apellido="Cruz"),
        PasajeroBody(
            nombre="María", apellido="Gómez", fecha_nacimiento="1992-03-10",
            nacionalidad="Argentina", genero="femenino",
        ),
    ]

    resultado = normalizar_pasajeros(con, "titular", entradas)

    assert [item["nombre_completo"] for item in resultado] == [
        "Ana Pérez", "Nicolás Cesolari", "Juan Cruz", "María Gómez",
    ]
    assert [item["tiene_cuenta"] for item in resultado] == [
        True, True, True, False,
    ]
    assert resultado[0]["fecha_nacimiento"] == "1995-04-12"
    assert resultado[3]["genero"] == "Femenino"
    # Una consulta para todos los perfiles y otra para todas las amistades,
    # independientemente de la cantidad de personas con cuenta.
    assert con.consultas == 2
    sqlite.close()


def test_normalizar_lote_rechaza_amistad_no_aceptada():
    from modulos.viajes.normalizacion_pasajeros import normalizar_pasajeros

    con = _conexion()
    con.executescript("""
        CREATE TABLE usuarios (
            google_id TEXT PRIMARY KEY, nombre TEXT, fecha_nacimiento TEXT
        );
        CREATE TABLE amistades (
            usuario_1_id TEXT NOT NULL,
            usuario_2_id TEXT NOT NULL,
            estado TEXT NOT NULL
        );
        INSERT INTO usuarios VALUES
            ('titular', 'Titular Uno', '1990-01-01'),
            ('externo', 'Externo Dos', '1990-02-02');
        INSERT INTO amistades VALUES ('titular', 'externo', 'pendiente');
    """)
    with pytest.raises(ErrorReglaViaje) as error:
        normalizar_pasajeros(
            con, "titular",
            [PasajeroBody(usuario_id="externo", nombre="Externo")],
        )
    assert error.value.codigo == "sin_permiso"
    con.close()


def test_normalizar_lote_rechaza_usuario_registrado_inexistente():
    from modulos.viajes.normalizacion_pasajeros import normalizar_pasajeros

    con = _conexion()
    con.executescript("""
        CREATE TABLE usuarios (
            google_id TEXT PRIMARY KEY, nombre TEXT, fecha_nacimiento TEXT
        );
        CREATE TABLE amistades (
            usuario_1_id TEXT NOT NULL,
            usuario_2_id TEXT NOT NULL,
            estado TEXT NOT NULL
        );
    """)
    with pytest.raises(ErrorReglaViaje) as error:
        normalizar_pasajeros(
            con, "titular",
            [PasajeroBody(usuario_id="no-existe", nombre="Inexistente")],
        )
    assert error.value.codigo == "dato_invalido"
    con.close()
