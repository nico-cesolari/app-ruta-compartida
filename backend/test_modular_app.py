# Archivo: backend/test_modular_app.py
# Responsabilidad: Verifica el comportamiento de «test modular app».
# Diseño de sistemas: Test Pyramid / Arrange-Act-Assert.
# Principio SOLID: SRP: un comportamiento observable por prueba.
# @ruta-compartida-doc:v1:start
# @ruta-compartida-doc:v1:end
"""Pruebas de integración de la API única compuesta por módulos de dominio."""

from __future__ import annotations

import os
import tempfile

os.environ.setdefault("GOOGLE_CLIENT_ID", "cliente-pruebas")
os.environ.setdefault("JWT_SECRET", "secreto-de-prueba-ci-no-produccion-0123456789-abcdef")  # gitleaks:allow
os.environ.setdefault("DB_PATH", os.path.join(tempfile.mkdtemp(), "api-modular.db"))

from app import app  # noqa: E402


def test_api_movil_expone_modulos_necesarios_bajo_prefijo_unico():
    rutas = set(app.openapi()["paths"])
    esperadas = {
        "/mobile/health",
        "/mobile/configuracion/moneda",
        "/mobile/auth/login",
        "/mobile/auth/logout",
        "/mobile/me",
        "/mobile/me/pasajeros-guardados",
        "/mobile/viajes",
        "/mobile/viajes/detalles",
        "/mobile/usuarios/{usuario_id}/perfil-publico",
        "/mobile/conversaciones",
        "/mobile/amigos",
        "/mobile/viajes/{viaje_id}/cancelar",
        "/mobile/viajes/{viaje_id}/calificaciones",
        "/mobile/calificaciones/pendientes",
        "/mobile/me/push-token",
        "/mobile/me/push-token/baja",
    }
    assert esperadas <= rutas, f"Faltan rutas móviles: {sorted(esperadas - rutas)}"
    assert "/mobile/webhooks/mercadopago" not in rutas


def test_webhook_de_mercadopago_comparte_el_mismo_backend():
    rutas = set(app.openapi()["paths"])
    assert "/webhooks/mercadopago" in rutas
    assert "/public/webhooks/mercadopago" not in rutas


def test_no_se_publican_rutas_de_gateway_ni_api_privada_sin_prefijo():
    rutas = set(app.openapi()["paths"])
    assert "/web/auth/login" not in rutas
    assert "/public/health" not in rutas
    assert "/auth/login" not in rutas
    assert "/me" not in rutas


def test_salud_backend_y_api_movil():
    rutas = set(app.openapi()["paths"])
    assert "/health" in rutas
    assert "/mobile/health" in rutas


if __name__ == "__main__":
    test_api_movil_expone_modulos_necesarios_bajo_prefijo_unico()
    test_webhook_de_mercadopago_comparte_el_mismo_backend()
    test_no_se_publican_rutas_de_gateway_ni_api_privada_sin_prefijo()
    test_salud_backend_y_api_movil()
    print("OK: API única, módulos móviles y webhook integrados.")


def test_router_de_viajes_compone_los_subrouters_por_responsabilidad():
    """La API pública conserva las rutas al resolver routers anidados de FastAPI."""
    rutas = app.openapi()["paths"]
    esperadas = {
        "/mobile/viajes/{viaje_id}/seguimiento": {"get"},
        "/mobile/viajes/{viaje_id}/solicitudes": {"post"},
        "/mobile/conversaciones/{conversacion_id}/mensajes": {"post"},
        "/mobile/amigos/invitaciones": {"post"},
        "/mobile/notificaciones": {"get"},
    }
    for ruta, metodos in esperadas.items():
        assert ruta in rutas, f"Falta la ruta {ruta}"
        assert metodos <= rutas[ruta].keys(), f"Faltan métodos {metodos} en {ruta}"

def test_panel_admin_conserva_rutas_despues_de_separar_responsabilidades():
    """El refactor interno de soporte conserva los contratos HTTP existentes."""
    rutas = set(app.openapi()["paths"])
    esperadas = {
        "/mobile/soporte/admin/login",
        "/mobile/soporte/tickets",
        "/mobile/soporte/tickets/admin",
        "/mobile/soporte/tickets/admin/{ticket_id}",
        "/mobile/soporte/admin/overview",
        "/mobile/soporte/admin/usuarios",
        "/mobile/soporte/admin/viajes",
        "/mobile/soporte/admin/reservas",
        "/mobile/soporte/admin/reportes",
        "/mobile/soporte/admin/reportes/{reporte_id}",
        "/mobile/soporte/admin/actividad",
        "/mobile/soporte/admin/notificaciones",
        "/mobile/soporte/admin/paquetes",
        "/mobile/soporte/admin/eventos",
        "/mobile/soporte/admin/licencias",
        "/mobile/soporte/admin/pagos",
        "/mobile/soporte/admin/calificaciones",
    }
    assert esperadas <= rutas

    # app.py todavía puede usar el módulo histórico como fachada.
    import soporte

    assert callable(soporte.instalar_auditoria)
    assert soporte.router is not None


def test_router_paquetes_separa_operaciones_y_cobros_sin_perder_rutas():
    """El contrato HTTP conserva operaciones, checkout y webhook de paquetes."""
    rutas = app.openapi()["paths"]
    esperadas = {
        "/mobile/paquetes": {"post"},
        "/mobile/paquetes/{paquete_id}/estado": {"post"},
        "/mobile/paquetes/{paquete_id}/checkout": {"post"},
        "/webhooks/mercadopago": {"post"},
        "/mobile/paquetes/{paquete_id}/estado-sena": {"get"},
    }
    for ruta, metodos in esperadas.items():
        assert ruta in rutas, f"Falta la ruta {ruta}"
        assert metodos <= rutas[ruta].keys(), f"Faltan métodos {metodos} en {ruta}"

def test_router_autenticacion_compone_oauth_y_correo_sin_perder_rutas():
    """Google/Apple y correo quedan separados, pero conservan la misma API."""
    rutas = app.openapi()["paths"]
    esperadas = {
        "/mobile/auth/google": {"post"},
        "/mobile/auth/apple": {"post"},
        "/mobile/auth/register": {"post"},
        "/mobile/auth/register/confirmar": {"post"},
        "/mobile/auth/password/recovery": {"post"},
        "/mobile/auth/password/reset": {"post"},
        "/mobile/auth/login": {"post"},
    }
    for ruta, metodos in esperadas.items():
        assert ruta in rutas, f"Falta la ruta {ruta}"
        assert metodos <= rutas[ruta].keys(), f"Faltan métodos {metodos} en {ruta}"


def test_pasajeros_guardados_se_exponen_desde_el_modulo_social():
    rutas = app.openapi()["paths"]
    assert "get" in rutas["/mobile/me/pasajeros-guardados"]
    assert "post" in rutas["/mobile/me/pasajeros-guardados"]
    assert "delete" in rutas["/mobile/me/pasajeros-guardados/{pasajero_guardado_id}"]


def test_raiz_productiva_no_importa_la_aplicacion_historica() -> None:
    """La aplicación productiva monta la composición canónica sin depender de main.py."""
    import ast
    from pathlib import Path

    archivo = Path(__file__).parent / "app.py"
    arbol = ast.parse(archivo.read_text(encoding="utf-8"))
    imports_main = []
    imports_composicion = []
    for nodo in ast.walk(arbol):
        if isinstance(nodo, ast.Import):
            imports_main.extend(
                alias.name for alias in nodo.names if alias.name == "main"
            )
        elif isinstance(nodo, ast.ImportFrom):
            if nodo.module == "main":
                imports_main.append(nodo.module)
            if nodo.module == "composicion_api":
                imports_composicion.append(nodo.module)

    assert not imports_main, "app.py no debe importar la fachada histórica main.py"
    assert imports_composicion, "app.py debe usar la raíz canónica composicion_api"


def test_fachada_main_y_api_movil_comparten_el_mismo_arbol_de_rutas() -> None:
    """Cada ruta de main conserva su URL bajo /mobile en la aplicación productiva."""
    import main

    rutas_historicas = set(main.app.openapi()["paths"])
    rutas_movil = set(app.openapi()["paths"])
    rutas_esperadas = {
        "/mobile/" if ruta == "/" else "/mobile" + ruta
        for ruta in rutas_historicas
    }
    faltantes = rutas_esperadas - rutas_movil
    assert not faltantes, f"La composición móvil perdió rutas: {sorted(faltantes)}"

def test_detalles_de_varios_viajes_se_consultan_en_un_solo_endpoint():
    """La bandeja móvil puede enriquecer reservas sin una petición por viaje."""
    rutas = app.openapi()["paths"]
    assert "/mobile/viajes/detalles" in rutas
    assert "get" in rutas["/mobile/viajes/detalles"]



def test_configuracion_monetaria_publica_expone_contrato_sin_datos_financieros():
    """El cliente puede conocer el adapter activo sin recibir saldos ni secretos."""
    from app import configuracion_moneda

    respuesta = configuracion_moneda()
    assert respuesta["codigo"] == "ARS"
    assert respuesta["simbolo"] == "$"
    assert respuesta["decimales"] == 2
    assert set(respuesta) == {"codigo", "nombre", "simbolo", "decimales"}
