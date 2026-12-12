# Archivo: backend/test_arquitectura_metodos.py
"""Guardas automáticas de tamaño y separación entre capas del backend."""
from __future__ import annotations

import ast
from pathlib import Path

ROUTERS_SIN_SQL = (
    "modulos/viajes/router_solicitudes.py",
    "modulos/viajes/router_solicitudes_creacion.py",
    "modulos/viajes/router_eventos.py",
    "modulos/viajes/router_gestion_asientos.py",
    "modulos/viajes/router_roles.py",
    "modulos/viajes/router_busqueda_viajes.py",
    "modulos/viajes/router_publicacion.py",
    "modulos/viajes/router_pasajeros_guardados.py",
    "modulos/viajes/router_estado_viaje.py",
    "modulos/viajes/router_paradas.py",
    "modulos/viajes/router_seguimiento_http.py",
    "modulos/viajes/router_seguimiento_websocket.py",
    "modulos/viajes/router_seguimiento.py",
    "modulos/pagos/router_cobro_viaje.py",
    "modulos/viajes/router_cobro_qr.py",
    "modulos/social/router.py",
    "modulos/social/router_amistades.py",
    "modulos/social/router_invitaciones.py",
    "modulos/social/router_perfiles_publicos.py",
    "modulos/social/router_bloqueos.py",
    "modulos/mensajeria/router.py",
    "modulos/mensajeria/router_viajes.py",
    "modulos/mensajeria/router_amigos.py",
    "modulos/mensajeria/router_adjuntos.py",
    "modulos/mensajeria/router_websocket.py",
    "modulos/mensajeria/router_ubicaciones.py",
    "modulos/notificaciones/router.py",
    "modulos/viajes/router_calificaciones.py",
    "modulos/identidad/router_perfil.py",
    "modulos/soporte/router_calificaciones.py",
    "modulos/viajes/router_detalle.py",
)


def test_metodos_refactorizados_no_superan_veinte_lineas() -> None:
    raiz = Path(__file__).parent
    for ruta in sorted((raiz / "modulos").rglob("*.py")):
        # Las migraciones declaran DDL agrupado por agregado; no son métodos de negocio.
        if ruta.name == "esquema.py" and ruta.parent.name == "persistencia":
            continue
        archivo = ruta.relative_to(raiz).as_posix()
        codigo = ruta.read_text(encoding="utf-8")
        arbol = ast.parse(codigo, filename=archivo)
        _verificar_longitud_metodos(arbol, archivo)


def _verificar_longitud_metodos(arbol: ast.AST, archivo: str) -> None:
    for nodo in ast.walk(arbol):
        if isinstance(nodo, (ast.FunctionDef, ast.AsyncFunctionDef)):
            lineas = nodo.end_lineno - nodo.lineno + 1
            assert lineas <= 20, f"{archivo}:{nodo.lineno} {nodo.name} tiene {lineas} líneas"


def test_routers_delegan_y_no_consultan_la_base_directamente() -> None:
    raiz = Path(__file__).parent
    for archivo in ROUTERS_SIN_SQL:
        codigo = (raiz / archivo).read_text(encoding="utf-8")
        assert ".execute(" not in codigo, archivo
        assert "db.conexion(" not in codigo, archivo


def test_router_solicitudes_importa_el_caso_de_uso() -> None:
    raiz = Path(__file__).parent
    codigo = (raiz / "modulos/viajes/rutas/solicitudes.py").read_text(encoding="utf-8")
    assert "casos_uso.solicitudes" in codigo


def test_router_eventos_importa_el_caso_de_uso() -> None:
    raiz = Path(__file__).parent
    codigo = (raiz / "modulos/viajes/rutas/eventos.py").read_text(encoding="utf-8")
    assert "casos_uso.eventos" in codigo


def test_router_mensajeria_importa_sus_composiciones() -> None:
    raiz = Path(__file__).parent
    codigo = (raiz / "modulos/mensajeria/composicion.py").read_text(encoding="utf-8")
    assert "router_viajes" in codigo and "router_websocket" in codigo


def test_router_social_importa_amistades_e_invitaciones() -> None:
    raiz = Path(__file__).parent
    codigo = (raiz / "modulos/social/router.py").read_text(encoding="utf-8")
    assert "router_amistades" in codigo and "router_invitaciones" in codigo



def test_repositorio_identidad_es_fachada_de_agregados() -> None:
    raiz = Path(__file__).parent
    codigo = (raiz / "modulos/identidad/repositorio.py").read_text(encoding="utf-8")
    for agregado in ("repositorio_licencias", "repositorio_perfiles", "repositorio_registros", "repositorio_credenciales"):
        assert agregado in codigo
    assert ".execute(" not in codigo



def test_router_metodos_pago_delega_y_no_consulta_la_base_directamente() -> None:
    raiz = Path(__file__).parent
    codigo = (raiz / "modulos/pagos/router_metodos.py").read_text(encoding="utf-8")
    assert "servicio_metodos_pago" in codigo
    assert ".execute(" not in codigo
    assert "db.conexion(" not in codigo



def test_router_tickets_delega_y_no_consulta_la_base_directamente() -> None:
    raiz = Path(__file__).parent
    codigo = (raiz / "modulos/soporte/router_tickets.py").read_text(encoding="utf-8")
    assert "servicio_tickets" in codigo
    assert ".execute(" not in codigo
    assert "db.conexion(" not in codigo



def test_router_cobros_viaje_delega_y_no_consulta_la_base_directamente() -> None:
    raiz = Path(__file__).parent
    codigo = (raiz / "modulos/pagos/router_cobro_viaje.py").read_text(encoding="utf-8")
    assert "servicio_cobros_viaje" in codigo
    assert ".execute(" not in codigo
    assert "db.conexion(" not in codigo


def test_router_perfil_delega_la_evaluacion_de_licencia() -> None:
    """Mantiene las reglas de validación fuera del adaptador HTTP."""
    raiz = Path(__file__).parent
    codigo = (raiz / "modulos/identidad/router_perfil.py").read_text(encoding="utf-8")
    assert "servicio_perfil" in codigo


def test_router_calificaciones_delega_al_caso_de_uso() -> None:
    raiz = Path(__file__).parent
    codigo = (raiz / "modulos/soporte/router_calificaciones.py").read_text(encoding="utf-8")
    assert "servicio_calificaciones_panel" in codigo
    assert ".execute(" not in codigo
    assert "db.conexion(" not in codigo


def test_router_detalle_delega_la_consulta_al_modulo_de_viajes() -> None:
    raiz = Path(__file__).parent
    codigo = (raiz / "modulos/viajes/router_detalle.py").read_text(encoding="utf-8")
    assert "consultas_viajes" in codigo
    assert ".execute(" not in codigo
    assert "conexion(" not in codigo


def test_modulos_no_importan_la_fachada_legacy_db() -> None:
    raiz = Path(__file__).parent
    for ruta in sorted((raiz / "modulos").rglob("*.py")):
        arbol = ast.parse(ruta.read_text(encoding="utf-8"), filename=str(ruta))
        for nodo in ast.walk(arbol):
            if isinstance(nodo, ast.Import):
                assert all(alias.name != "db" for alias in nodo.names), ruta
            if isinstance(nodo, ast.ImportFrom):
                assert nodo.module != "db", ruta


def test_routers_no_ejecutan_sql_ni_acceden_a_db() -> None:
    raiz = Path(__file__).parent
    adaptadores = set((raiz / "modulos").rglob("router*.py"))
    adaptadores.update((raiz / "modulos/viajes/rutas").glob("*.py"))
    for ruta in sorted(adaptadores):
        codigo = ruta.read_text(encoding="utf-8")
        assert ".execute(" not in codigo, ruta
        assert "db." not in codigo, ruta


def test_modulos_no_usan_importaciones_estrella() -> None:
    raiz = Path(__file__).parent
    for ruta in sorted((raiz / "modulos").rglob("*.py")):
        arbol = ast.parse(ruta.read_text(encoding="utf-8"), filename=str(ruta))
        for nodo in ast.walk(arbol):
            if isinstance(nodo, ast.ImportFrom):
                assert all(alias.name != "*" for alias in nodo.names), ruta


def test_los_modulos_no_abren_bloqueos_inmediatos_directamente() -> None:
    """Los servicios bloquean recursos mediante la API común de persistencia."""
    raiz = Path(__file__).parent
    for ruta in sorted((raiz / "modulos").rglob("*.py")):
        codigo = ruta.read_text(encoding="utf-8")
        assert "BEGIN IMMEDIATE" not in codigo, ruta


def test_servicio_social_legacy_no_contiene_sql() -> None:
    raiz = Path(__file__).parent
    codigo = (raiz / "modulos/social/servicios.py").read_text(encoding="utf-8")
    assert ".execute(" not in codigo
    assert "servicio_conversaciones_amigos" in codigo


def test_politicas_y_estrategias_de_dominio_no_importan_fastapi() -> None:
    """Evita que las reglas de negocio dependan de adaptadores HTTP."""
    raiz = Path(__file__).parent
    archivos = (
        "modulos/identidad/politicas/roles.py",
        "modulos/identidad/casos_uso/autorizacion.py",
        "modulos/viajes/estrategias_extremos.py",
        "modulos/viajes/normalizacion_pasajeros.py",
    )
    for archivo in archivos:
        arbol = ast.parse((raiz / archivo).read_text(encoding="utf-8"))
        for nodo in ast.walk(arbol):
            if isinstance(nodo, ast.Import):
                nombres = [alias.name for alias in nodo.names]
            elif isinstance(nodo, ast.ImportFrom):
                nombres = [nodo.module or ""]
            else:
                continue
            assert not any(
                nombre == "fastapi" or nombre.startswith("fastapi.")
                for nombre in nombres
            ), archivo


def test_casos_uso_viajes_autorizan_a_traves_de_identidad_api() -> None:
    """El dominio Viajes no debe apropiarse de la política de roles de cuenta."""
    raiz = Path(__file__).parent
    carpeta = raiz / "modulos/viajes/casos_uso"
    for ruta in sorted(carpeta.glob("*.py")):
        codigo = ruta.read_text(encoding="utf-8")
        assert "politicas_roles" not in codigo, ruta



def test_operaciones_de_viajes_tienen_un_gestor_por_caso_de_uso() -> None:
    """Cada operación HTTP delega en un controlador específico y sustituible."""
    raiz = Path(__file__).parent
    gestores = {
        "modulos/viajes/casos_uso/publicacion.py": ("GestorPublicacionViaje",),
        "modulos/viajes/casos_uso/busqueda_viajes.py": (
            "GestorBusquedaViajes", "GestorViajesDelConductor",
        ),
        "modulos/viajes/casos_uso/estado_viaje.py": (
            "GestorFinalizacionViaje", "GestorCancelacionViaje",
        ),
    }
    for archivo, clases in gestores.items():
        arbol = ast.parse((raiz / archivo).read_text(encoding="utf-8"))
        declaradas = {
            nodo.name: nodo for nodo in arbol.body if isinstance(nodo, ast.ClassDef)
        }
        for nombre in clases:
            assert nombre in declaradas, f"{archivo}: falta {nombre}"
            assert any(
                isinstance(metodo, ast.FunctionDef) and metodo.name == "ejecutar"
                for metodo in declaradas[nombre].body
            ), f"{archivo}: {nombre} no expone ejecutar()"


def test_adaptadores_http_componen_gestores_y_no_invocan_casos_procedurales() -> None:
    raiz = Path(__file__).parent
    contratos = {
        "modulos/viajes/rutas/publicacion.py": ("GestorPublicacionViaje", "gestor.ejecutar"),
        "modulos/viajes/rutas/busqueda_viajes.py": (
            "GestorBusquedaViajes", "GestorViajesDelConductor", "gestor.ejecutar",
        ),
        "modulos/viajes/rutas/estado_viaje.py": (
            "GestorFinalizacionViaje", "GestorCancelacionViaje", "gestor.ejecutar",
        ),
    }
    for archivo, fragmentos in contratos.items():
        codigo = (raiz / archivo).read_text(encoding="utf-8")
        for fragmento in fragmentos:
            assert fragmento in codigo, f"{archivo}: falta {fragmento}"



def test_casos_de_uso_asientos_y_paradas_tienen_gestores() -> None:
    raiz = Path(__file__).parent
    casos = {
        "modulos/viajes/casos_uso/gestion_asientos.py": ("GestorGestionAsientos", "ejecutar"),
        "modulos/viajes/casos_uso/paradas.py": (
            "GestorParadas", "listar", "agregar", "actualizar_estado", "eliminar",
        ),
    }
    for archivo, contrato in casos.items():
        arbol = ast.parse((raiz / archivo).read_text(encoding="utf-8"))
        clases = {nodo.name: nodo for nodo in arbol.body if isinstance(nodo, ast.ClassDef)}
        nombre, *metodos = contrato
        assert nombre in clases, f"{archivo}: falta {nombre}"
        declarados = {
            nodo.name for nodo in clases[nombre].body
            if isinstance(nodo, ast.FunctionDef)
        }
        assert set(metodos).issubset(declarados), archivo


def test_rutas_de_asientos_y_paradas_delegan_en_gestores() -> None:
    raiz = Path(__file__).parent
    contratos = {
        "modulos/viajes/rutas/gestion_asientos.py": ("GestorGestionAsientos", "gestor.ejecutar"),
        "modulos/viajes/rutas/paradas.py": (
            "GestorParadas", "gestor.listar", "gestor.agregar",
            "gestor.actualizar_estado", "gestor.eliminar",
        ),
    }
    for archivo, fragmentos in contratos.items():
        codigo = (raiz / archivo).read_text(encoding="utf-8")
        for fragmento in fragmentos:
            assert fragmento in codigo, f"{archivo}: falta {fragmento}"



def test_seguimiento_tiene_gestor_y_ruta_compuesta() -> None:
    raiz = Path(__file__).parent
    caso = ast.parse(
        (raiz / "modulos/viajes/casos_uso/seguimiento.py").read_text(encoding="utf-8")
    )
    gestores = {nodo.name: nodo for nodo in caso.body if isinstance(nodo, ast.ClassDef)}
    assert "GestorSeguimientoViaje" in gestores
    metodos = {
        nodo.name for nodo in gestores["GestorSeguimientoViaje"].body
        if isinstance(nodo, ast.FunctionDef)
    }
    assert {"iniciar", "actualizar_ubicacion", "obtener", "obtener_viaje_autorizado"} <= metodos
    ruta = (raiz / "modulos/viajes/rutas/seguimiento_http.py").read_text(encoding="utf-8")
    assert "GestorSeguimientoViaje" in ruta
    assert "gestor.iniciar" in ruta and "gestor.actualizar_ubicacion" in ruta and "gestor.obtener" in ruta



def test_metodos_pago_tiene_gestor_y_router_delega_en_el() -> None:
    raiz = Path(__file__).parent
    caso = (raiz / "modulos/pagos/casos_uso/metodos_pago.py").read_text(encoding="utf-8")
    assert "class GestorMetodosPago" in caso
    assert "def listar(" in caso and "def agregar(" in caso
    assert "def marcar_principal(" in caso and "def eliminar(" in caso
    ruta = (raiz / "modulos/pagos/rutas/metodos.py").read_text(encoding="utf-8")
    assert "GestorMetodosPago" in ruta
    assert "gestor.listar" in ruta and "gestor.agregar" in ruta
    assert "gestor.marcar_principal" in ruta and "gestor.eliminar" in ruta



def test_cobros_viaje_tiene_gestor_y_router_delega_en_el() -> None:
    raiz = Path(__file__).parent
    caso = (raiz / "modulos/pagos/casos_uso/cobros_viaje.py").read_text(encoding="utf-8")
    assert "class GestorCobrosViaje" in caso
    assert "def generar_qr(" in caso and "def confirmar(" in caso
    ruta = (raiz / "modulos/pagos/rutas/cobro_viaje.py").read_text(encoding="utf-8")
    assert "GestorCobrosViaje" in ruta
    assert "gestor.generar_qr" in ruta and "gestor.confirmar" in ruta



def test_checkout_paquetes_tiene_gestor_y_rutas_delegadas() -> None:
    raiz = Path(__file__).parent
    caso = (raiz / "modulos/pagos/casos_uso/checkout_paquetes.py").read_text(encoding="utf-8")
    assert "class GestorCheckoutPaquetes" in caso
    assert "def crear_checkout(" in caso and "def procesar_webhook(" in caso
    assert "def consultar_estado(" in caso
    ruta = (raiz / "modulos/pagos/rutas/checkout_paquetes.py").read_text(encoding="utf-8")
    assert "GestorCheckoutPaquetes" in ruta and "_crear_endpoints(gestor)" in ruta



def test_paquetes_tiene_gestor_y_router_delega_en_el() -> None:
    raiz = Path(__file__).parent
    caso = (raiz / "modulos/pagos/casos_uso/paquetes.py").read_text(encoding="utf-8")
    assert "class GestorPaquetes" in caso
    for metodo in ("configuracion", "solicitar", "listar_mios", "listar_recibidos", "cambiar_estado", "cancelar"):
        assert f"def {metodo}(" in caso
    ruta = (raiz / "modulos/pagos/rutas/paquetes_operaciones.py").read_text(encoding="utf-8")
    assert "GestorPaquetes" in ruta and "_crear_endpoints(gestor)" in ruta



def test_mensajes_tiene_gestor_y_rutas_delegadas() -> None:
    raiz = Path(__file__).parent
    caso = (raiz / "modulos/mensajeria/casos_uso/mensajes.py").read_text(encoding="utf-8")
    assert "class GestorMensajes" in caso
    assert "async def enviar(" in caso and "def obtener_conversacion(" in caso
    for archivo in ("modulos/mensajeria/rutas/viajes.py", "modulos/mensajeria/rutas/amigos.py"):
        ruta = (raiz / archivo).read_text(encoding="utf-8")
        assert "GestorMensajes" in ruta and "gestor.enviar" in ruta



def test_conversaciones_tiene_gestor_y_rutas_delegadas() -> None:
    raiz = Path(__file__).parent
    caso = (raiz / "modulos/mensajeria/casos_uso/conversaciones.py").read_text(encoding="utf-8")
    assert "class GestorConversaciones" in caso
    assert "def listar_conversaciones(" in caso and "async def listar_mensajes(" in caso
    assert "def validar_amistad_para_reporte(" in caso
    for archivo in ("modulos/mensajeria/rutas/viajes.py", "modulos/mensajeria/rutas/amigos.py"):
        ruta = (raiz / archivo).read_text(encoding="utf-8")
        assert "GestorConversaciones" in ruta and "gestor_conversaciones.listar_mensajes" in ruta



def test_adjuntos_tiene_gestor_y_rutas_delegadas() -> None:
    raiz = Path(__file__).parent
    caso = (raiz / "modulos/mensajeria/casos_uso/adjuntos.py").read_text(encoding="utf-8")
    assert "class GestorAdjuntosChat" in caso
    assert "async def guardar(" in caso and "def registrar_reporte(" in caso
    for archivo in ("modulos/mensajeria/rutas/viajes.py", "modulos/mensajeria/rutas/amigos.py"):
        ruta = (raiz / archivo).read_text(encoding="utf-8")
        assert "GestorAdjuntosChat" in ruta
        assert "gestor_adjuntos.guardar" in ruta
        assert "gestor_adjuntos.registrar_reporte" in ruta

def test_creacion_de_reservas_y_calificaciones_tienen_gestores():
    """Los casos de uso exponen controladores sustituibles y fachadas estables."""
    raiz = Path(__file__).parent
    contratos = {
        "modulos/viajes/casos_uso/solicitudes_creacion.py": (
            "GestorCreacionSolicitud", ("ejecutar",),
        ),
        "modulos/viajes/casos_uso/calificaciones.py": (
            "GestorCalificaciones", ("listar_pendientes", "calificar"),
        ),
    }
    for archivo, (nombre, metodos) in contratos.items():
        arbol = ast.parse((raiz / archivo).read_text(encoding="utf-8"))
        clases = {nodo.name: nodo for nodo in arbol.body if isinstance(nodo, ast.ClassDef)}
        assert nombre in clases, f"{archivo}: falta {nombre}"
        declarados = {
            nodo.name for nodo in clases[nombre].body
            if isinstance(nodo, ast.FunctionDef)
        }
        assert set(metodos).issubset(declarados), archivo

def test_rutas_de_creacion_y_calificaciones_componen_sus_gestores():
    raiz = Path(__file__).parent
    contratos = {
        "modulos/viajes/rutas/solicitudes_creacion.py": (
            "GestorCreacionSolicitud", "gestor.ejecutar",
        ),
        "modulos/viajes/rutas/calificaciones.py": (
            "GestorCalificaciones", "gestor.calificar", "gestor.listar_pendientes",
        ),
    }
    for archivo, fragmentos in contratos.items():
        codigo = (raiz / archivo).read_text(encoding="utf-8")
        for fragmento in fragmentos:
            assert fragmento in codigo, f"{archivo}: falta {fragmento}"

def test_casos_de_uso_solicitudes_tienen_gestores_independientes():
    """Cada intención de reserva tiene un controlador GRASP propio."""
    raiz = Path(__file__).parent
    archivo = "modulos/viajes/casos_uso/solicitudes.py"
    arbol = ast.parse((raiz / archivo).read_text(encoding="utf-8"))
    clases = {nodo.name: nodo for nodo in arbol.body if isinstance(nodo, ast.ClassDef)}
    contratos = {
        "GestorConsultaSolicitudes": {"listar_por_viaje", "listar_propias"},
        "GestorDecisionSolicitudes": {"ejecutar"},
        "GestorModificacionSolicitud": {"ejecutar"},
        "GestorPuntoEncuentro": {"ejecutar"},
        "GestorCancelacionSolicitud": {"ejecutar"},
    }
    for nombre, esperados in contratos.items():
        assert nombre in clases, f"{archivo}: falta {nombre}"
        metodos = {n.name for n in clases[nombre].body if isinstance(n, ast.FunctionDef)}
        assert esperados <= metodos, f"{nombre}: faltan {esperados - metodos}"


def test_rutas_solicitudes_componen_un_gestor_por_operacion():
    """Las rutas reciben gestores y no llaman fachadas procedurales."""
    raiz = Path(__file__).parent
    codigo = (raiz / "modulos/viajes/rutas/solicitudes.py").read_text(encoding="utf-8")
    gestores = (
        "GestorConsultaSolicitudes", "GestorDecisionSolicitudes",
        "GestorModificacionSolicitud", "GestorPuntoEncuentro",
        "GestorCancelacionSolicitud",
    )
    for nombre in gestores:
        assert nombre in codigo
    for operacion in (
        "gestor.listar_por_viaje", "gestor.listar_propias", "gestor.ejecutar",
    ):
        assert operacion in codigo
    for fachada in (
        "listar_solicitudes_viaje", "listar_mis_solicitudes",
        "decidir_solicitudes", "modificar_solicitud",
        "guardar_punto_encuentro", "cancelar_solicitud",
    ):
        assert fachada not in codigo


def test_fachadas_legacy_de_solicitudes_delegan_en_gestores():
    """Se preserva compatibilidad sin duplicar coordinación de negocio."""
    raiz = Path(__file__).parent
    codigo = (raiz / "modulos/viajes/casos_uso/solicitudes.py").read_text(encoding="utf-8")
    delegaciones = (
        "GestorConsultaSolicitudes().listar_por_viaje",
        "GestorConsultaSolicitudes().listar_propias",
        "GestorDecisionSolicitudes().ejecutar",
        "GestorModificacionSolicitud().ejecutar",
        "GestorPuntoEncuentro().ejecutar",
        "GestorCancelacionSolicitud().ejecutar",
    )
    for delegacion in delegaciones:
        assert delegacion in codigo

def test_eventos_tiene_gestor_y_adaptador_delegado():
    """El catálogo de eventos compone una única instancia de aplicación."""
    raiz = Path(__file__).parent
    caso = ast.parse(
        (raiz / "modulos/viajes/casos_uso/eventos.py").read_text(encoding="utf-8")
    )
    clases = {n.name: n for n in caso.body if isinstance(n, ast.ClassDef)}
    assert "GestorEventos" in clases
    metodos = {n.name for n in clases["GestorEventos"].body if isinstance(n, ast.FunctionDef)}
    assert {"listar", "viajes_asociados", "crear"} <= metodos
    ruta = (raiz / "modulos/viajes/rutas/eventos.py").read_text(encoding="utf-8")
    assert "GestorEventos" in ruta
    assert "gestor.listar" in ruta
    assert "gestor.viajes_asociados" in ruta
    assert "gestor.crear" in ruta


def test_pasajeros_guardados_tiene_gestor_y_ruta_delegada():
    """La libreta separa coordinación de persistencia y adaptador HTTP."""
    raiz = Path(__file__).parent
    caso = ast.parse(
        (raiz / "modulos/viajes/casos_uso/pasajeros_guardados.py").read_text(encoding="utf-8")
    )
    clases = {n.name: n for n in caso.body if isinstance(n, ast.ClassDef)}
    assert "GestorPasajerosGuardados" in clases
    metodos = {
        n.name for n in clases["GestorPasajerosGuardados"].body
        if isinstance(n, ast.FunctionDef)
    }
    assert {"listar", "guardar", "eliminar"} <= metodos
    ruta = (raiz / "modulos/viajes/rutas/pasajeros_guardados.py").read_text(encoding="utf-8")
    assert "GestorPasajerosGuardados" in ruta
    assert "gestor.listar" in ruta
    assert "gestor.guardar" in ruta
    assert "gestor.eliminar" in ruta

def test_social_tiene_gestores_por_caso_de_uso_y_rutas_delegadas():
    """Los casos de uso sociales reciben controladores inyectables."""
    raiz = Path(__file__).parent
    contratos = {
        "modulos/social/casos_uso/amistades.py": {
            "GestorAmistades": {"listar_amigos", "listar_solicitudes", "aceptar_solicitud", "rechazar_solicitud"},
            "GestorInvitaciones": {"ver", "crear", "rechazar", "aceptar"},
        },
        "modulos/social/casos_uso/bloqueos.py": {
            "GestorBloqueos": {"consultar_estado", "bloquear", "desbloquear"},
        },
        "modulos/social/casos_uso/perfiles_publicos.py": {
            "GestorPerfilesPublicos": {"consultar"},
        },
    }
    for archivo, grupos in contratos.items():
        arbol = ast.parse((raiz / archivo).read_text(encoding="utf-8"))
        clases = {n.name: n for n in arbol.body if isinstance(n, ast.ClassDef)}
        for nombre, esperados in grupos.items():
            assert nombre in clases, f"{archivo}: falta {nombre}"
            metodos = {n.name for n in clases[nombre].body if isinstance(n, ast.FunctionDef)}
            assert esperados <= metodos, f"{nombre}: faltan {esperados - metodos}"
    rutas = {
        "modulos/social/rutas/amistades.py": ("GestorAmistades", "gestor.aceptar_solicitud", "gestor.rechazar_solicitud"),
        "modulos/social/rutas/invitaciones.py": ("GestorInvitaciones", "gestor.ver", "gestor.crear", "gestor.rechazar", "gestor.aceptar"),
        "modulos/social/rutas/bloqueos.py": ("GestorBloqueos", "gestor.consultar_estado", "gestor.bloquear", "gestor.desbloquear"),
        "modulos/social/rutas/perfiles_publicos.py": ("GestorPerfilesPublicos", "gestor.consultar"),
    }
    for archivo, fragmentos in rutas.items():
        codigo = (raiz / archivo).read_text(encoding="utf-8")
        for fragmento in fragmentos:
            assert fragmento in codigo, f"{archivo}: falta {fragmento}"


def test_bandeja_de_notificaciones_tiene_gestor_y_rutas_delegadas():
    """Tokens push, notificaciones e historial usan un único controlador cohesivo."""
    raiz = Path(__file__).parent
    caso = ast.parse(
        (raiz / "modulos/notificaciones/casos_uso/bandeja.py").read_text(encoding="utf-8")
    )
    clases = {n.name: n for n in caso.body if isinstance(n, ast.ClassDef)}
    assert "GestorBandejaNotificaciones" in clases
    esperados = {
        "registrar_push_token", "dar_de_baja_push_token", "listar_notificaciones",
        "marcar_todas_leidas", "marcar_leida", "eliminar_todas", "eliminar_una",
        "listar_actividades", "eliminar_actividades",
    }
    metodos = {n.name for n in clases["GestorBandejaNotificaciones"].body if isinstance(n, ast.FunctionDef)}
    assert esperados <= metodos
    ruta = (raiz / "modulos/notificaciones/rutas/router.py").read_text(encoding="utf-8")
    assert "GestorBandejaNotificaciones" in ruta
    for metodo in esperados:
        assert f"gestor.{metodo}" in ruta

def test_soporte_usa_gestores_en_consultas_administrativas():
    """Cada grupo de consultas operativas del panel tiene un controlador."""
    raiz = Path(__file__).parent
    contratos = {
        "modulos/soporte/casos_uso/actividad_panel.py": {
            "GestorActividadPanel": {"listar_actividad", "listar_notificaciones"},
        },
        "modulos/soporte/casos_uso/calificaciones_panel.py": {
            "GestorCalificacionesPanel": {"consultar"},
        },
        "modulos/soporte/casos_uso/catalogos_panel.py": {
            "GestorCatalogosPanel": {"listar_eventos", "listar_metodos_pago", "listar_paquetes", "listar_licencias"},
        },
        "modulos/soporte/casos_uso/reservas_panel.py": {
            "GestorReservasPanel": {"listar"},
        },
        "modulos/soporte/casos_uso/resumen.py": {
            "GestorResumenSoporte": {"consultar"},
        },
        "modulos/soporte/casos_uso/usuarios_panel.py": {
            "GestorUsuariosPanel": {"listar"},
        },
        "modulos/soporte/casos_uso/viajes_panel.py": {
            "GestorViajesPanel": {"listar"},
        },
        "modulos/soporte/casos_uso/moderacion.py": {
            "GestorModeracion": {"listar", "actualizar"},
        },
    }
    for archivo, grupos in contratos.items():
        arbol = ast.parse((raiz / archivo).read_text(encoding="utf-8"))
        clases = {n.name: n for n in arbol.body if isinstance(n, ast.ClassDef)}
        for nombre, esperados in grupos.items():
            assert nombre in clases, f"{archivo}: falta {nombre}"
            metodos = {n.name for n in clases[nombre].body if isinstance(n, ast.FunctionDef)}
            assert esperados <= metodos, f"{nombre}: faltan {esperados - metodos}"


def test_rutas_de_panel_soporte_delegan_en_gestores():
    raiz = Path(__file__).parent
    contratos = {
        "modulos/soporte/rutas/actividad.py": ("GestorActividadPanel", "gestor.listar_actividad", "gestor.listar_notificaciones"),
        "modulos/soporte/rutas/calificaciones.py": ("GestorCalificacionesPanel", "gestor.consultar"),
        "modulos/soporte/rutas/eventos.py": ("GestorCatalogosPanel", "gestor.listar_eventos"),
        "modulos/soporte/rutas/licencias.py": ("GestorCatalogosPanel", "gestor.listar_licencias"),
        "modulos/soporte/rutas/pagos.py": ("GestorCatalogosPanel", "gestor.listar_metodos_pago"),
        "modulos/soporte/rutas/paquetes.py": ("GestorCatalogosPanel", "gestor.listar_paquetes"),
        "modulos/soporte/rutas/reservas.py": ("GestorReservasPanel", "gestor.listar"),
        "modulos/soporte/rutas/resumen.py": ("GestorResumenSoporte", "gestor.consultar"),
        "modulos/soporte/rutas/usuarios.py": ("GestorUsuariosPanel", "gestor.listar"),
        "modulos/soporte/rutas/viajes.py": ("GestorViajesPanel", "gestor.listar"),
        "modulos/soporte/rutas/moderacion.py": ("GestorModeracion", "destino.listar", "destino.actualizar"),
    }
    for archivo, fragmentos in contratos.items():
        codigo = (raiz / archivo).read_text(encoding="utf-8")
        for fragmento in fragmentos:
            assert fragmento in codigo, f"{archivo}: falta {fragmento}"

def test_tickets_tiene_gestor_y_rutas_delegadas():
    """Creación, seguimiento y administración comparten un controlador inyectable."""
    raiz = Path(__file__).parent
    caso = ast.parse(
        (raiz / "modulos/soporte/casos_uso/tickets.py").read_text(encoding="utf-8")
    )
    clases = {n.name: n for n in caso.body if isinstance(n, ast.ClassDef)}
    assert "GestorTickets" in clases
    esperados = {
        "autenticar_movil", "crear_desde_token", "crear_autenticado",
        "listar", "listar_propios", "actualizar",
    }
    metodos = {n.name for n in clases["GestorTickets"].body if isinstance(n, ast.FunctionDef)}
    assert esperados <= metodos
    ruta = (raiz / "modulos/soporte/rutas/tickets.py").read_text(encoding="utf-8")
    assert "GestorTickets" in ruta
    for metodo in ("autenticar_movil", "crear_autenticado", "listar", "listar_propios", "actualizar"):
        assert f"gestor.{metodo}" in ruta

def test_identidad_perfil_licencia_y_conductor_tienen_gestores():
    """Los tres ciclos de vida de perfil mantienen controladores específicos."""
    raiz = Path(__file__).parent
    caso = ast.parse(
        (raiz / "modulos/identidad/casos_uso/perfil.py").read_text(encoding="utf-8")
    )
    clases = {n.name: n for n in caso.body if isinstance(n, ast.ClassDef)}
    contratos = {
        "GestorPerfilCuenta": {"eliminar_cuenta", "actualizar"},
        "GestorLicenciaConducir": {"validar_y_guardar", "consultar"},
        "GestorPerfilConductor": {"consultar", "guardar"},
    }
    for nombre, esperados in contratos.items():
        assert nombre in clases, f"Falta {nombre}"
        metodos = {n.name for n in clases[nombre].body if isinstance(n, ast.FunctionDef)}
        assert esperados <= metodos, f"{nombre}: faltan {esperados - metodos}"


def test_router_identidad_perfil_compone_los_tres_gestores():
    raiz = Path(__file__).parent
    ruta = (raiz / "modulos/identidad/rutas/perfil.py").read_text(encoding="utf-8")
    for gestor in ("GestorPerfilCuenta", "GestorLicenciaConducir", "GestorPerfilConductor"):
        assert gestor in ruta
    for llamada in (
        "gestor_perfil.eliminar_cuenta", "gestor_perfil.actualizar",
        "gestor_licencia.validar_y_guardar", "gestor_licencia.consultar",
        "gestor_conductor.consultar", "gestor_conductor.guardar",
    ):
        assert llamada in ruta


def test_router_perfil_no_invoca_fachadas_legacy_del_caso_de_uso():
    raiz = Path(__file__).parent
    ruta = (raiz / "modulos/identidad/rutas/perfil.py").read_text(encoding="utf-8")
    fachadas = (
        "actualizar_perfil_usuario", "consultar_licencia_usuario",
        "consultar_perfil_conductor", "eliminar_cuenta_usuario",
        "guardar_perfil_conductor", "validar_y_guardar_licencia",
    )
    for fachada in fachadas:
        assert fachada not in ruta


def test_moderacion_compone_gestor_sin_romper_registro_de_rutas():
    raiz = Path(__file__).parent
    ruta = (raiz / "modulos/soporte/rutas/moderacion.py").read_text(encoding="utf-8")
    assert "GestorModeracion" in ruta
    assert "destino.listar" in ruta and "destino.actualizar" in ruta
    assert "crear_rutas_moderacion()" in ruta

def test_oauth_y_correo_tienen_gestores_compuestos_por_ruta():
    """La persistencia de proveedores y los flujos de correo se coordinan en gestores."""
    raiz = Path(__file__).parent
    contratos = {
        "modulos/identidad/casos_uso/oauth.py": {
            "GestorOAuth": {"sincronizar_google", "sincronizar_apple"},
        },
        "modulos/identidad/casos_uso/autenticacion_correo.py": {
            "GestorAutenticacionCorreo": {
                "preparar_registro", "cancelar_registro", "confirmar_registro",
                "preparar_reenvio", "preparar_recuperacion",
                "restablecer_contrasena", "iniciar_sesion",
            },
        },
    }
    for archivo, grupos in contratos.items():
        arbol = ast.parse((raiz / archivo).read_text(encoding="utf-8"))
        clases = {n.name: n for n in arbol.body if isinstance(n, ast.ClassDef)}
        for nombre, esperados in grupos.items():
            assert nombre in clases, f"{archivo}: falta {nombre}"
            metodos = {n.name for n in clases[nombre].body if isinstance(n, ast.FunctionDef)}
            assert esperados <= metodos, f"{nombre}: faltan {esperados - metodos}"
    rutas = {
        "modulos/identidad/rutas/oauth.py": (
            "GestorOAuth", "gestor_oauth.sincronizar_google", "gestor_oauth.sincronizar_apple",
        ),
        "modulos/identidad/rutas/correo.py": (
            "GestorAutenticacionCorreo", "gestor_autenticacion_correo.preparar_registro",
            "gestor_autenticacion_correo.confirmar_registro",
            "gestor_autenticacion_correo.preparar_recuperacion",
            "gestor_autenticacion_correo.restablecer_contrasena",
            "gestor_autenticacion_correo.iniciar_sesion",
        ),
    }
    for archivo, fragmentos in rutas.items():
        codigo = (raiz / archivo).read_text(encoding="utf-8")
        for fragmento in fragmentos:
            assert fragmento in codigo, f"{archivo}: falta {fragmento}"

def test_sesiones_tiene_gestor_y_endpoints_delegados():
    """Emisión, renovación y revocación se coordinan mediante GestorSesiones."""
    raiz = Path(__file__).parent
    caso = ast.parse(
        (raiz / "modulos/identidad/casos_uso/sesiones.py").read_text(encoding="utf-8")
    )
    clases = {n.name: n for n in caso.body if isinstance(n, ast.ClassDef)}
    assert "GestorSesiones" in clases
    metodos = {n.name for n in clases["GestorSesiones"].body if isinstance(n, ast.FunctionDef)}
    assert {"crear_respuesta", "renovar", "revocar_todas"} <= metodos
    ruta = (raiz / "modulos/identidad/rutas/autenticacion.py").read_text(encoding="utf-8")
    assert "GestorSesiones" in ruta
    assert "gestor_sesiones.renovar" in ruta
    assert "gestor_sesiones.revocar_todas" in ruta

def test_ubicaciones_chat_tiene_gestor_para_cada_operacion():
    """El ciclo de ubicación fija/live se concentra en un controlador inyectable."""
    raiz = Path(__file__).parent
    caso = ast.parse(
        (raiz / "modulos/mensajeria/casos_uso/ubicaciones.py").read_text(encoding="utf-8")
    )
    clases = {n.name: n for n in caso.body if isinstance(n, ast.ClassDef)}
    assert "GestorUbicacionesChat" in clases
    metodos = {n.name for n in clases["GestorUbicacionesChat"].body if isinstance(n, ast.FunctionDef)}
    esperados = {
        "enviar_fija", "iniciar", "actualizar", "obtener", "detener",
        "expirar_sesiones", "finalizar_sesiones_de_viaje",
    }
    assert esperados <= metodos
    ruta = (raiz / "modulos/mensajeria/rutas/ubicaciones.py").read_text(encoding="utf-8")
    assert "GestorUbicacionesChat" in ruta
    for metodo in ("enviar_fija", "iniciar", "actualizar", "obtener", "detener"):
        assert f"gestor.{metodo}" in ruta
    assert "actualizar_ubicacion_tiempo_real," not in ruta
    assert "iniciar_ubicacion_tiempo_real," not in ruta

def test_eliminacion_transversal_de_cuenta_tiene_gestor_y_fachada():
    """La purga transaccional de todos los dominios se coordina en un gestor."""
    raiz = Path(__file__).parent
    caso = ast.parse(
        (raiz / "modulos/identidad/casos_uso/eliminacion_cuenta.py").read_text(encoding="utf-8")
    )
    clases = {n.name: n for n in caso.body if isinstance(n, ast.ClassDef)}
    assert "GestorEliminacionCuenta" in clases
    metodos = {n.name for n in clases["GestorEliminacionCuenta"].body if isinstance(n, ast.FunctionDef)}
    assert {"ejecutar", "_limpiar_dominios"} <= metodos
    codigo = (raiz / "modulos/identidad/casos_uso/eliminacion_cuenta.py").read_text(encoding="utf-8")
    assert "GestorEliminacionCuenta().ejecutar" in codigo

def test_roles_de_cuenta_tienen_gestor_y_rutas_delegadas():
    """La selección de roles coordina Identity y Viajes sin reglas en HTTP."""
    raiz = Path(__file__).parent
    caso = ast.parse(
        (raiz / "modulos/viajes/casos_uso/roles.py").read_text(encoding="utf-8")
    )
    clases = {n.name: n for n in caso.body if isinstance(n, ast.ClassDef)}
    assert "GestorRolesViaje" in clases
    metodos = {n.name for n in clases["GestorRolesViaje"].body if isinstance(n, ast.FunctionDef)}
    assert {"listar", "actualizar", "_validar_requisitos_conductor",
            "_validar_dependencias_activas"} <= metodos
    ruta = (raiz / "modulos/viajes/rutas/roles.py").read_text(encoding="utf-8")
    assert "GestorRolesViaje" in ruta
    assert "gestor.listar" in ruta
    assert "gestor.actualizar" in ruta

def test_websocket_tiene_gestor_y_compone_la_validacion_publica_de_identidad():
    """El canal en tiempo real reutiliza la política de revocación de Identidad."""
    raiz = Path(__file__).parent
    caso = ast.parse(
        (raiz / "modulos/mensajeria/casos_uso/websocket.py").read_text(encoding="utf-8")
    )
    clases = {n.name: n for n in caso.body if isinstance(n, ast.ClassDef)}
    assert "GestorWebSocketChat" in clases
    metodos = {n.name for n in clases["GestorWebSocketChat"].body if isinstance(n, ast.FunctionDef)}
    assert "manejar" in metodos
    codigo = (raiz / "modulos/mensajeria/casos_uso/websocket.py").read_text(encoding="utf-8")
    assert "autenticar_usuario_por_token" in codigo
    ruta = (raiz / "modulos/mensajeria/rutas/websocket.py").read_text(encoding="utf-8")
    assert "GestorWebSocketChat" in ruta
    assert "gestor.manejar" in ruta

def test_caso_websocket_no_importa_framework_de_transporte():
    """El gestor depende de un puerto de conexión, no de FastAPI ni Starlette."""
    raiz = Path(__file__).parent
    archivo = ast.parse(
        (raiz / "modulos/mensajeria/casos_uso/websocket.py").read_text(encoding="utf-8")
    )
    modulos = set()
    for nodo in ast.walk(archivo):
        if isinstance(nodo, ast.Import):
            modulos.update(alias.name.split(".")[0] for alias in nodo.names)
        elif isinstance(nodo, ast.ImportFrom) and nodo.module:
            modulos.add(nodo.module.split(".")[0])
    assert "fastapi" not in modulos
    assert "starlette" not in modulos
    clases = {n.name: n for n in archivo.body if isinstance(n, ast.ClassDef)}
    assert "ConexionWebSocket" in clases


def test_registro_actividad_tiene_gestor_y_fachada_delegada() -> None:
    raiz = Path(__file__).parent
    ruta = raiz / "modulos/viajes/casos_uso/actividades.py"
    codigo = ruta.read_text(encoding="utf-8")
    arbol = ast.parse(codigo)
    gestores = {
        nodo.name: nodo for nodo in arbol.body if isinstance(nodo, ast.ClassDef)
    }
    assert "GestorRegistroActividad" in gestores
    metodos = {
        nodo.name for nodo in gestores["GestorRegistroActividad"].body
        if isinstance(nodo, ast.FunctionDef)
    }
    assert {"registrar", "_construir"} <= metodos
    assert "GestorRegistroActividad().registrar" in codigo

def test_casos_de_uso_de_viajes_pagos_y_mensajeria_tienen_gestores() -> None:
    """Evita que operaciones de aplicación vuelvan a implementarse como funciones sueltas."""
    raiz = Path(__file__).parent
    contratos = {
        "modulos/viajes/casos_uso/actividades.py": ("GestorRegistroActividad",),
        "modulos/viajes/casos_uso/busqueda_viajes.py": (
            "GestorBusquedaViajes", "GestorViajesDelConductor",
        ),
        "modulos/viajes/casos_uso/calificaciones.py": ("GestorCalificaciones",),
        "modulos/viajes/casos_uso/estado_viaje.py": (
            "GestorFinalizacionViaje", "GestorCancelacionViaje",
        ),
        "modulos/viajes/casos_uso/eventos.py": ("GestorEventos",),
        "modulos/viajes/casos_uso/gestion_asientos.py": ("GestorGestionAsientos",),
        "modulos/viajes/casos_uso/paradas.py": ("GestorParadas",),
        "modulos/viajes/casos_uso/pasajeros_guardados.py": ("GestorPasajerosGuardados",),
        "modulos/viajes/casos_uso/publicacion.py": ("GestorPublicacionViaje",),
        "modulos/viajes/casos_uso/roles.py": ("GestorRolesViaje",),
        "modulos/viajes/casos_uso/seguimiento.py": ("GestorSeguimientoViaje",),
        "modulos/viajes/casos_uso/solicitudes.py": (
            "GestorConsultaSolicitudes", "GestorDecisionSolicitudes",
            "GestorModificacionSolicitud", "GestorPuntoEncuentro",
            "GestorCancelacionSolicitud",
        ),
        "modulos/viajes/casos_uso/solicitudes_creacion.py": ("GestorCreacionSolicitud",),
        "modulos/pagos/casos_uso/checkout_paquetes.py": ("GestorCheckoutPaquetes",),
        "modulos/pagos/casos_uso/cobros_viaje.py": ("GestorCobrosViaje",),
        "modulos/pagos/casos_uso/metodos_pago.py": ("GestorMetodosPago",),
        "modulos/pagos/casos_uso/paquetes.py": ("GestorPaquetes",),
        "modulos/mensajeria/casos_uso/adjuntos.py": ("GestorAdjuntosChat",),
        "modulos/mensajeria/casos_uso/conversaciones.py": ("GestorConversaciones",),
        "modulos/mensajeria/casos_uso/mensajes.py": ("GestorMensajes",),
        "modulos/mensajeria/casos_uso/ubicaciones.py": ("GestorUbicacionesChat",),
        "modulos/mensajeria/casos_uso/websocket.py": ("GestorWebSocketChat",),
    }
    for archivo, esperados in contratos.items():
        arbol = ast.parse((raiz / archivo).read_text(encoding="utf-8"))
        declarados = {nodo.name for nodo in arbol.body if isinstance(nodo, ast.ClassDef)}
        assert set(esperados) <= declarados, f"{archivo}: faltan {set(esperados) - declarados}"
