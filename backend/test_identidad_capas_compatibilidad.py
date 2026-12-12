# Archivo: backend/test_identidad_capas_compatibilidad.py
"""Verifica que las fachadas históricas de Identidad deleguen en sus capas."""

from importlib import import_module

from modulos.identidad.casos_uso import (
    autenticacion_correo,
    eliminacion_cuenta,
    oauth,
    perfil,
    sesiones,
)
from modulos.identidad.integraciones import analisis_licencia
from modulos.identidad.politicas import licencias


def test_fachadas_historicas_de_casos_de_uso_conservan_el_mismo_modulo() -> None:
    assert import_module("modulos.identidad.servicios") is sesiones
    assert import_module("modulos.identidad.servicio_oauth") is oauth
    assert import_module("modulos.identidad.servicio_autenticacion_correo") is autenticacion_correo
    assert import_module("modulos.identidad.servicio_perfil") is perfil
    assert import_module("modulos.identidad.servicio_eliminacion_cuenta") is eliminacion_cuenta


def test_politica_e_integracion_de_licencia_conservan_imports_historicos() -> None:
    assert import_module("modulos.identidad.servicio_licencias") is licencias
    assert import_module("modulos.identidad.servicio_analisis_licencia") is analisis_licencia


def test_api_publica_de_identidad_expone_sesion_desde_casos_de_uso() -> None:
    from modulos.identidad import api

    from modulos.identidad.rutas.dependencias import obtener_usuario_actual

    assert api.obtener_usuario_actual is obtener_usuario_actual
    assert api.obtener_usuario_por_id is sesiones.obtener_usuario_por_id
    assert callable(sesiones.obtener_usuario_actual)

def test_casos_de_uso_de_identidad_no_dependen_de_fastapi() -> None:
    import ast
    from pathlib import Path

    raiz = Path(__file__).parent / "modulos/identidad"
    carpetas = (raiz / "casos_uso", raiz / "integraciones")
    imports_http = []
    for carpeta in carpetas:
        for archivo in carpeta.rglob("*.py"):
            arbol = ast.parse(archivo.read_text(encoding="utf-8"))
            for nodo in ast.walk(arbol):
                if isinstance(nodo, ast.Import):
                    nombres = [alias.name for alias in nodo.names]
                elif isinstance(nodo, ast.ImportFrom):
                    nombres = [nodo.module or ""]
                else:
                    continue
                imports_http.extend(
                    f"{archivo.name}:{nodo.lineno} -> {nombre}"
                    for nombre in nombres
                    if nombre.split(".")[0] in {"fastapi", "starlette"}
                )
    assert not imports_http, imports_http


def test_adaptador_http_traduce_error_de_identidad_sin_perder_estado() -> None:
    from modulos.identidad.adaptadores_http import traducir_error_identidad
    from modulos.identidad.errores import ErrorIdentidad

    respuesta = traducir_error_identidad(
        None, ErrorIdentidad(409, "El correo ya está registrado.")
    )
    assert respuesta.status_code == 409
