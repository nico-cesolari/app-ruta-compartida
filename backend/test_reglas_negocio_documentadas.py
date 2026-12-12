# Archivo: backend/test_reglas_negocio_documentadas.py
"""Verifica que las reglas de negocio críticas estén identificadas junto a su condición."""
from __future__ import annotations

import re
from pathlib import Path

RAIZ = Path(__file__).parent

CASOS = (
    ("modulos/identidad/politicas/roles.py", "if not contexto.licencia_vigente:", "RN-003", "#"),
    ("modulos/viajes/casos_uso/publicacion.py", "if fecha <= ahora_iso():", "RN-010", "#"),
    ("modulos/viajes/casos_uso/solicitudes_creacion.py", 'if viaje["conductor_id"] == uid:', "RN-060", "#"),
    ("modulos/viajes/casos_uso/solicitudes_creacion.py", "if repositorio.tiene_solicitud_activa(con, viaje_id, pasajero_id):", "RN-023", "#"),
    ("modulos/viajes/casos_uso/solicitudes.py", 'if fila["conductor_id"] != usuario_id:', "RN-021", "#"),
    ("modulos/pagos/casos_uso/paquetes.py", 'if paquete["estado_pago_sena"] != "pagada":', "RN-066", "#"),
    ("modulos/pagos/casos_uso/cobros_viaje.py", "if parsed.scheme != \"https\" or parsed.netloc.lower() not in dominios:", "RN-067", "#"),
    ("modulos/mensajeria/casos_uso/mensajes.py", "if autor_id not in participantes:", "RN-040", "#"),
    ("modulos/mensajeria/casos_uso/adjuntos.py", "if es_chat_amigos and not servicio.son_amigos(con, uid, otro):", "RN-041", "#"),
    ("modulos/mensajeria/casos_uso/ubicaciones.py", "if actual < salida - timedelta(hours=2) or actual >= salida + timedelta(hours=MAX_HORAS):", "RN-068", "#"),
    ("modulos/social/casos_uso/bloqueos.py", "if actual_id == usuario_id:", "RN-069", "#"),
    ("modulos/soporte/casos_uso/tickets.py", "if not correo or not hmac.compare_digest(email.strip().lower(), correo):", "RN-070", "#"),
    ("modulos/soporte/presentadores.py", "if any(marcador in contenido.lower() for marcador in marcadores):", "RN-042", "#"),
    ("../mobile/src/modules/reservas/application/PrepararDatosSolicitudReserva.ts", "if (pasajerosSeleccionados.length !== cantidad) {", "RN-061", "//"),
    ("modulos/pagos/casos_uso/checkout_paquetes.py", "if not (timestamp and recibida and request_id and data_id):", "RN-075", "#"),
    ("modulos/pagos/casos_uso/checkout_paquetes.py", "if not hmac.compare_digest(esperada, recibida):", "RN-075", "#"),
    ("modulos/pagos/casos_uso/checkout_paquetes.py", "return importe == esperado and paquete.get(\"metodo_pago_sena\") == \"mercadopago\"", "RN-075", "#"),
)


def test_condiciones_criticas_tienen_comentario_rn_inmediatamente_encima() -> None:
    for ruta, condicion, regla, prefijo in CASOS:
        lineas = (RAIZ / ruta).read_text(encoding="utf-8").splitlines()
        coincidencias = [
            indice for indice, linea in enumerate(lineas)
            if condicion in linea
        ]
        assert coincidencias, f"No se encontró la condición esperada: {ruta}: {condicion}"
        for indice in coincidencias:
            assert indice > 0, f"La condición no tiene comentario previo: {ruta}: {condicion}"
            comentario = lineas[indice - 1].strip()
            assert comentario.startswith(prefijo), (
                f"El comentario no está inmediatamente encima de {ruta}: {condicion}"
            )
            assert regla in comentario, (
                f"El comentario debe identificar {regla} en {ruta}: {condicion}"
            )

SUFIJO_VALIDACION_CLIENTE = (
    "Validación de UX; el backend vuelve a validar esta regla."
)
PATRON_CATALOGO = re.compile(
    r"^\s*-\s+\*\*(RN-\d{3})\s+"
    r"\[(?:IMPLEMENTADO|ACORDADO|PROPUESTO|PENDIENTE)\]\*\*",
    re.MULTILINE,
)


def _leer_catalogo() -> set[str]:
    documento = (
        RAIZ.parent / "docs" / "producto" / "especificacion-funcional-y-tecnica.md"
    ).read_text(encoding="utf-8")
    ids = PATRON_CATALOGO.findall(documento)
    assert ids, "No se encontraron reglas RN-XXX en la especificación."
    assert len(ids) == len(set(ids)), "El catálogo contiene identificadores RN duplicados."
    return set(ids)


def _archivos_con_reglas():
    yield from (RAIZ / "modulos").rglob("*.py")
    origen_movil = RAIZ.parent / "mobile" / "src"
    for ruta in origen_movil.rglob("*"):
        if ruta.is_file() and ruta.suffix in (".ts", ".tsx"):
            yield ruta


def _recopilar_anotaciones():
    anotaciones = []
    for ruta in _archivos_con_reglas():
        es_python = ruta.suffix == ".py"
        prefijo = "#" if es_python else "//"
        patron = re.compile(
            r"^\s*" + re.escape(prefijo)
            + r"\s*(RN-\d{3}):\s+(.+?)\s*$"
        )
        lineas = ruta.read_text(encoding="utf-8").splitlines()
        ruta_relativa = ruta.relative_to(RAIZ.parent)
        for indice, linea in enumerate(lineas):
            if not re.search(r"\bRN-\d{3}\b", linea):
                continue
            if not linea.lstrip().startswith(prefijo):
                continue
            coincidencia = patron.match(linea)
            assert coincidencia, (
                f"Anotación RN con formato inválido en "
                f"{ruta_relativa}:{indice + 1}: {linea.strip()}"
            )
            assert indice + 1 < len(lineas), (
                f"La anotación RN quedó al final de {ruta_relativa}:{indice + 1}."
            )
            siguiente = lineas[indice + 1]
            assert siguiente.strip(), (
                f"Hay una línea vacía entre la regla y su código en "
                f"{ruta_relativa}:{indice + 1}."
            )
            assert not siguiente.lstrip().startswith(("#", "//")), (
                f"La anotación RN no está junto al código en "
                f"{ruta_relativa}:{indice + 1}."
            )
            indentacion_comentario = len(linea) - len(linea.lstrip())
            indentacion_codigo = len(siguiente) - len(siguiente.lstrip())
            assert indentacion_comentario == indentacion_codigo, (
                f"La anotación RN no corresponde al mismo bloque que el código en "
                f"{ruta_relativa}:{indice + 1}."
            )
            anotaciones.append({
                "regla": coincidencia.group(1),
                "ruta": str(ruta_relativa),
                "linea": indice + 1,
                "movil": not es_python,
                "comentario": linea,
            })
    assert anotaciones, "No se encontraron anotaciones RN en el código fuente."
    return anotaciones


def test_todos_los_identificadores_rn_existen_en_el_catalogo() -> None:
    catalogo = _leer_catalogo()
    anotaciones = _recopilar_anotaciones()
    usados = {anotacion["regla"] for anotacion in anotaciones}
    desconocidos = sorted(usados - catalogo)
    assert not desconocidos, (
        "El código utiliza reglas que no existen en el catálogo: "
        + ", ".join(desconocidos)
    )


def test_las_anotaciones_rn_estan_pegadas_al_codigo_que_documentan() -> None:
    _recopilar_anotaciones()


def test_las_validaciones_moviles_tienen_regla_de_servidor_y_aviso_de_revalidacion() -> None:
    anotaciones = _recopilar_anotaciones()
    ids_backend = {
        anotacion["regla"] for anotacion in anotaciones if not anotacion["movil"]
    }
    anotaciones_moviles = [
        anotacion for anotacion in anotaciones if anotacion["movil"]
    ]
    ids_moviles = {anotacion["regla"] for anotacion in anotaciones_moviles}
    sin_backend = sorted(ids_moviles - ids_backend)
    assert not sin_backend, (
        "Las reglas móviles deben tener su validación correspondiente en backend: "
        + ", ".join(sin_backend)
    )
    for anotacion in anotaciones_moviles:
        assert SUFIJO_VALIDACION_CLIENTE in anotacion["comentario"], (
            f"La validación móvil debe aclarar que es UX y que backend revalida: "
            f"{anotacion['ruta']}:{anotacion['linea']}"
        )



def test_documentacion_soporte_refleja_las_rutas_y_roles_del_codigo() -> None:
    """Evita que la guía del módulo describa endpoints o permisos ya obsoletos."""
    guia = RAIZ / "modulos" / "soporte" / "README.md"
    documento = guia.read_text(encoding="utf-8")
    rutas = (RAIZ / "modulos" / "soporte" / "rutas" / "tickets.py").read_text(
        encoding="utf-8"
    )
    seguridad = (RAIZ / "modulos" / "soporte" / "seguridad.py").read_text(
        encoding="utf-8"
    )

    contratos = (
        ("post", "/mobile/soporte/tickets"),
        ("get", "/mobile/soporte/mis-tickets"),
        ("get", "/mobile/soporte/tickets/admin"),
        ("patch", "/mobile/soporte/tickets/admin/{ticket_id}"),
    )
    for metodo, ruta in contratos:
        assert ruta in rutas, f"La ruta dejó de existir en el adaptador: {ruta}"
        assert ruta in documento, f"La guía de Soporte no documenta {ruta}"
        assert f"{metodo.upper()}" in documento

    roles = ("lector", "operador", "finanzas")
    for rol in roles:
        assert rol in seguridad, f"El código ya no declara el rol {rol}"
        assert f"`{rol}`" in documento, f"La guía no explica el rol {rol}"

    for concepto in ("Argon2id", "TOTP", "sesiones_admin", "historial_tickets_soporte"):
        assert concepto in seguridad + documento


def test_documentacion_nueva_tiene_enlaces_relativos_resolubles() -> None:
    """Los enlaces de las dos guías nuevas deben apuntar a archivos reales."""
    documentos = (
        RAIZ.parent / "ARCHITECTURE.md",
        RAIZ / "modulos" / "soporte" / "README.md",
    )
    patron = re.compile(r"\[[^\]]+\]\(([^)]+)\)")

    for documento in documentos:
        contenido = documento.read_text(encoding="utf-8")
        for destino in patron.findall(contenido):
            if destino.startswith(("https://", "http://", "mailto:", "#")):
                continue
            ruta = destino.split("#", 1)[0]
            if not ruta:
                continue
            assert (documento.parent / ruta).resolve().is_file(), (
                f"Enlace roto en {documento.relative_to(RAIZ.parent)}: {destino}"
            )
