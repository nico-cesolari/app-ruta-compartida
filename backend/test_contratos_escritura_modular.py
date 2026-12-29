# Archivo: backend/test_contratos_escritura_modular.py
"""Contratos automatizados de propiedad de escrituras entre módulos."""
from __future__ import annotations

import ast
import re
import sqlite3
from pathlib import Path

RAIZ = Path(__file__).parent
RAIZ_MODULOS = RAIZ / "modulos"

# Tablas cuyo DDL histórico se crea desde migraciones compartidas, pero son
# parte del agregado Viajes y sus operaciones de escritura.
PROPIETARIOS_MIGRACIONES = {
    "solicitudes_idempotencia": "viajes",
    "solicitudes_identidades_activas": "viajes",
    "enlaces_compartidos_viajes": "viajes",
}

PATRONES_DDL = (
    re.compile(r"\bCREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[\"\x60]?([A-Za-z_]\w*)", re.IGNORECASE),
)
PATRONES_ESCRITURA = (
    re.compile(r"\bINSERT\s+(?:OR\s+\w+\s+)?INTO\s+[\"\x60]?([A-Za-z_]\w*)", re.IGNORECASE),
    re.compile(r"\bREPLACE\s+INTO\s+[\"\x60]?([A-Za-z_]\w*)", re.IGNORECASE),
    re.compile(r"\bUPDATE\s+(?!SET\b|SKIP\b|ONLY\b)[\"\x60]?([A-Za-z_]\w*)", re.IGNORECASE),
    re.compile(r"\bDELETE\s+FROM\s+[\"\x60]?([A-Za-z_]\w*)", re.IGNORECASE),
    re.compile(r"\bALTER\s+TABLE\s+[\"\x60]?([A-Za-z_]\w*)", re.IGNORECASE),
)


def _cadenas_sql(codigo: str):
    arbol = ast.parse(codigo)
    for nodo in ast.walk(arbol):
        if isinstance(nodo, ast.Constant) and isinstance(nodo.value, str):
            yield nodo.value
        elif isinstance(nodo, ast.JoinedStr):
            yield "".join(
                parte.value if isinstance(parte, ast.Constant) and isinstance(parte.value, str)
                else " "
                for parte in nodo.values
            )


def _propietarios_tablas() -> dict[str, set[str]]:
    propietarios: dict[str, set[str]] = {}
    for archivo in sorted(RAIZ_MODULOS.rglob("*.py")):
        modulo = archivo.relative_to(RAIZ_MODULOS).parts[0]
        for cadena in _cadenas_sql(archivo.read_text(encoding="utf-8")):
            for patron in PATRONES_DDL:
                for coincidencia in patron.finditer(cadena):
                    tabla = coincidencia.group(1).lower()
                    propietarios.setdefault(tabla, set()).add(modulo)
    for tabla, modulo in PROPIETARIOS_MIGRACIONES.items():
        propietarios.setdefault(tabla, set()).add(modulo)
    return propietarios


def _escrituras_modulo(archivo: Path):
    modulo = archivo.relative_to(RAIZ_MODULOS).parts[0]
    for cadena in _cadenas_sql(archivo.read_text(encoding="utf-8")):
        for patron in PATRONES_ESCRITURA:
            for coincidencia in patron.finditer(cadena):
                tabla = coincidencia.group(1).lower()
                if tabla != "sqlite_master":  # Catálogo interno de SQLite, no una tabla del dominio.
                    yield modulo, tabla


def test_cada_tabla_tiene_un_unico_modulo_propietario() -> None:
    propietarios = _propietarios_tablas()
    duplicados = {
        tabla: sorted(modulos)
        for tabla, modulos in propietarios.items()
        if len(modulos) > 1
    }
    assert not duplicados, f"Tablas definidas por más de un módulo: {duplicados}"


def test_los_modulos_solo_escriben_en_tablas_de_su_propiedad() -> None:
    propietarios = _propietarios_tablas()
    incumplimientos = []
    for archivo in sorted(RAIZ_MODULOS.rglob("*.py")):
        ruta = archivo.relative_to(RAIZ).as_posix()
        for modulo, tabla in _escrituras_modulo(archivo):
            dueños = propietarios.get(tabla)
            if not dueños:
                incumplimientos.append(f"{ruta}: tabla {tabla} no tiene DDL propietario")
            elif dueños != {modulo}:
                incumplimientos.append(
                    f"{ruta}: {modulo} escribe {tabla}, propiedad de {sorted(dueños)}"
                )
    assert not incumplimientos, (
        "Las escrituras deben realizarse desde el módulo propietario:\n"
        + "\n".join(incumplimientos)
    )


def test_viajes_registra_actividad_mediante_la_api_de_notificaciones() -> None:
    from modulos.viajes.casos_uso.actividades import registrar_actividad

    con = sqlite3.connect(":memory:")
    con.execute(
        """CREATE TABLE actividades_usuario (
            id TEXT PRIMARY KEY, usuario_id TEXT, tipo TEXT, titulo TEXT,
            detalle TEXT, referencia_id TEXT, creado TEXT
        )"""
    )

    registrar_actividad(
        con, "usuario-1", "viaje_cancelado", "Cancelaste un viaje",
        "Bell Ville → Villa María", "viaje-1",
    )

    fila = con.execute(
        "SELECT usuario_id, tipo, referencia_id FROM actividades_usuario"
    ).fetchone()
    assert fila == ("usuario-1", "viaje_cancelado", "viaje-1")
    con.close()


def test_pagos_cancela_paquetes_pendientes_sin_afectar_los_demas_estados() -> None:
    from modulos.pagos.api import cancelar_paquetes_pendientes_de_viaje

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """CREATE TABLE paquetes (
               id TEXT, viaje_id TEXT, usuario_id TEXT, estado TEXT,
               estado_pago_sena TEXT NOT NULL DEFAULT 'pendiente',
               pago_sena_id TEXT,
               sena_seguridad_centavos INTEGER NOT NULL DEFAULT 0,
               sena_seguridad REAL NOT NULL DEFAULT 0,
               moneda_sena_codigo TEXT NOT NULL DEFAULT 'ARS'
           );
           INSERT INTO paquetes (id, viaje_id, usuario_id, estado) VALUES
             ('p1', 'v1', 'u1', 'pendiente_pago'),
             ('p2', 'v1', 'u2', 'pendiente'),
             ('p3', 'v1', 'u3', 'entregado'),
             ('p4', 'v2', 'u4', 'pendiente');"""
    )

    cancelados = cancelar_paquetes_pendientes_de_viaje(con, "v1")
    estados = con.execute(
        "SELECT id, estado FROM paquetes ORDER BY id"
    ).fetchall()

    assert [(fila["id"], fila["usuario_id"]) for fila in cancelados] == [
        ("p1", "u1"), ("p2", "u2"),
    ]
    assert [(fila["id"], fila["estado"]) for fila in estados] == [
        ("p1", "cancelado"), ("p2", "cancelado"),
        ("p3", "entregado"), ("p4", "pendiente"),
    ]
    con.close()


def test_notificaciones_marca_referencias_solo_en_la_bandeja_del_usuario() -> None:
    from modulos.notificaciones.api import marcar_referencias_leidas

    con = sqlite3.connect(":memory:")
    con.execute(
        """CREATE TABLE notificaciones (
            id TEXT, usuario_id TEXT, referencia_tipo TEXT,
            referencia_id TEXT, leida INTEGER
        )"""
    )
    con.executemany(
        "INSERT INTO notificaciones VALUES (?, ?, ?, ?, ?)",
        [
            ("n1", "u1", "mensaje", "m1", 0),
            ("n2", "u1", "ubicacion_chat", "s1", 0),
            ("n3", "u2", "mensaje", "m1", 0),
            ("n4", "u1", "mensaje", "m2", 0),
        ],
    )

    marcadas = marcar_referencias_leidas(
        con, "u1", [("mensaje", "m1"), ("ubicacion_chat", "s1")],
    )

    filas = con.execute(
        "SELECT id, leida FROM notificaciones ORDER BY id"
    ).fetchall()
    assert marcadas == 2
    assert [tuple(fila) for fila in filas] == [
        ("n1", 1), ("n2", 1), ("n3", 0), ("n4", 0),
    ]
    con.close()
