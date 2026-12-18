#!/usr/bin/env python3
"""Carga el .env del proyecto y ejecuta un proceso."""

from __future__ import annotations

import os
import sys
from pathlib import Path

from dotenv import load_dotenv


def main() -> None:
    """Carga variables faltantes y reemplaza el proceso por el comando solicitado."""
    if len(sys.argv) < 3:
        raise SystemExit(
            "Uso: python ejecutar_con_entorno.py RUTA_ENV COMANDO [ARGUMENTOS...]"
        )

    archivo_env = Path(sys.argv[1]).expanduser().resolve()
    comando = sys.argv[2:]

    if not archivo_env.is_file():
        raise SystemExit(f"No existe el archivo de entorno: {archivo_env}")

    load_dotenv(dotenv_path=archivo_env, override=False)
    os.environ["PYTHON_DOTENV_DISABLED"] = "1"
    os.execvpe(comando[0], comando, os.environ.copy())


if __name__ == "__main__":
    main()
