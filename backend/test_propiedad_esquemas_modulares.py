# Archivo: backend/test_propiedad_esquemas_modulares.py
"""Contratos de propiedad para los esquemas de persistencia modulares."""
from __future__ import annotations

import ast
from pathlib import Path

RAIZ = Path(__file__).parent

ESQUEMAS_PROPIETARIOS = {
    "identidad": ("crear_tablas_base", "crear_tablas_conductor"),
    "pagos": ("crear_tablas_pagos",),
    "viajes": ("crear_tablas_viajes", "crear_tablas_calificaciones", "crear_tablas_solicitudes_viaje", "crear_tablas_pasajeros_guardados"),
    "mensajeria": ("crear_tablas_mensajeria", "crear_tablas_reportes_mensajes"),
    "notificaciones": ("crear_tablas_notificaciones", "crear_tablas_push"),
    "social": ("crear_tablas_social",),
}

def _nombres_definidos(codigo: str) -> set[str]:
    arbol = ast.parse(codigo)
    return {
        nodo.name for nodo in arbol.body
        if isinstance(nodo, (ast.FunctionDef, ast.AsyncFunctionDef))
    }

def _modulos_importados(codigo: str) -> list[str]:
    arbol = ast.parse(codigo)
    nombres = []
    for nodo in ast.walk(arbol):
        if isinstance(nodo, ast.ImportFrom) and nodo.module:
            nombres.append(nodo.module)
        elif isinstance(nodo, ast.Import):
            nombres.extend(alias.name for alias in nodo.names)
    return nombres

def test_cada_dominio_define_sus_migraciones_en_su_persistencia() -> None:
    for dominio, funciones in ESQUEMAS_PROPIETARIOS.items():
        archivo = RAIZ / "modulos" / dominio / "persistencia" / "esquema.py"
        assert archivo.is_file(), f"Falta el esquema propietario de {dominio}"
        codigo = archivo.read_text(encoding="utf-8")
        definidas = _nombres_definidos(codigo)
        assert set(funciones) <= definidas, (
            f"{dominio} no define sus migraciones: {sorted(set(funciones) - definidas)}"
        )
        assert "CREATE TABLE" in codigo.upper(), f"{dominio} no contiene DDL propio"

def test_compartido_esquemas_solo_conserva_fachadas_compatibles() -> None:
    carpeta = RAIZ / "compartido" / "esquemas"
    for archivo in sorted(carpeta.glob("*.py")):
        codigo = archivo.read_text(encoding="utf-8").upper()
        for sentencia in ("CREATE TABLE", "ALTER TABLE", "CREATE INDEX", "DROP TABLE"):
            assert sentencia not in codigo, (
                f"{archivo.relative_to(RAIZ)} todavía contiene DDL: {sentencia}"
            )

def test_raiz_de_bootstrap_invoca_esquemas_propietarios() -> None:
    codigo = (RAIZ / "compartido" / "esquema.py").read_text(encoding="utf-8")
    for dominio in ESQUEMAS_PROPIETARIOS:
        assert f"modulos.{dominio}.persistencia.esquema" in codigo
    assert "from .esquemas." not in codigo

def test_los_dominios_no_dependen_de_la_composicion_del_esquema() -> None:
    prohibidos = ("compartido.esquema", "compartido.esquemas")
    incumplimientos = []
    for archivo in sorted((RAIZ / "modulos").rglob("*.py")):
        for nombre in _modulos_importados(archivo.read_text(encoding="utf-8")):
            if any(nombre == prefijo or nombre.startswith(prefijo + ".") for prefijo in prohibidos):
                incumplimientos.append(f"{archivo.relative_to(RAIZ)} -> {nombre}")
    assert not incumplimientos, (
        "Los dominios no pueden depender del bootstrap ni de sus fachadas: "
        + ", ".join(incumplimientos)
    )



def test_las_tablas_se_definen_en_el_modulo_que_administra_su_ciclo_de_vida() -> None:
    viajes = (RAIZ / "modulos/viajes/persistencia/esquema.py").read_text(encoding="utf-8")
    social = (RAIZ / "modulos/social/persistencia/esquema.py").read_text(encoding="utf-8")
    mensajeria = (RAIZ / "modulos/mensajeria/persistencia/esquema.py").read_text(encoding="utf-8")

    assert "CREATE TABLE IF NOT EXISTS pasajeros_guardados" in viajes
    assert "CREATE TABLE IF NOT EXISTS pasajeros_guardados" not in social
    assert "CREATE TABLE IF NOT EXISTS reportes_mensajes" in mensajeria
    assert "CREATE TABLE IF NOT EXISTS reportes_mensajes" not in social
    assert "CREATE TABLE IF NOT EXISTS mensajes_amigos" in mensajeria
    assert "CREATE TABLE IF NOT EXISTS mensajes_amigos" not in social
    assert "crear_tablas_reportes_mensajes(con)" in mensajeria
    bootstrap = (RAIZ / "compartido/esquema.py").read_text(encoding="utf-8")
    assert "crear_tablas_pasajeros_guardados(con)" in bootstrap
    assert bootstrap.index("crear_tablas_social(con)") < bootstrap.index("crear_tablas_mensajeria(con)")


def test_soporte_delega_la_limpieza_de_reportes_a_mensajeria() -> None:
    codigo = (RAIZ / "modulos/soporte/limpieza_cuenta.py").read_text(encoding="utf-8")
    assert "modulos.mensajeria.api" in codigo
    assert "DELETE FROM reportes_mensajes" not in codigo



def test_soporte_delega_la_limpieza_con_la_misma_conexion(monkeypatch) -> None:
    from modulos.mensajeria import api as api_mensajeria
    from modulos.soporte import limpieza_cuenta as limpieza_soporte

    conexion = object()
    llamadas = []
    monkeypatch.setattr(
        api_mensajeria, "eliminar_reportes_de_cuenta",
        lambda con, usuario_id: llamadas.append((con, usuario_id)),
    )

    limpieza_soporte.eliminar_reportes_de_cuenta(conexion, "usuario-1")

    assert llamadas == [(conexion, "usuario-1")]



def test_esquema_administrativo_pertenece_a_persistencia_de_soporte() -> None:
    esquema = (
        RAIZ / "modulos/soporte/persistencia/esquema.py"
    ).read_text(encoding="utf-8")
    base = (RAIZ / "modulos/soporte/base.py").read_text(encoding="utf-8").upper()

    for tabla in (
        "tickets_soporte", "actividad_sistema",
        "revisiones_reportes", "historial_tickets_soporte",
    ):
        assert f"CREATE TABLE IF NOT EXISTS {tabla}" in esquema
    assert "CREATE TABLE" not in base
