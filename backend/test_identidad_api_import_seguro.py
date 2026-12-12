# Archivo: backend/test_identidad_api_import_seguro.py
"""La API pública de Identidad debe poder importarse sin cargar secretos de sesión."""

from __future__ import annotations

import os
import subprocess
import sys


def test_importar_api_publica_no_exige_jwt_secret() -> None:
    entorno = os.environ.copy()
    entorno.pop("JWT_SECRET", None)
    codigo = (
        "import importlib, sys; "
        "importlib.import_module('modulos.identidad.api'); "
        "importlib.import_module('modulos.pagos.rutas.paquetes_operaciones'); "
        "assert 'modulos.identidad.configuracion' not in sys.modules; "
        "assert 'modulos.identidad.casos_uso.sesiones' not in sys.modules"
    )

    resultado = subprocess.run(
        [sys.executable, "-c", codigo],
        cwd=os.path.dirname(__file__),
        env=entorno,
        capture_output=True,
        text=True,
        check=False,
    )

    assert resultado.returncode == 0, resultado.stderr
