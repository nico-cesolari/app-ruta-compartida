# Archivo: backend/test_solicitudes_recientes.py
"""Pruebas del buffer temporal de solicitudes del dashboard técnico."""
from __future__ import annotations

from modulos.observabilidad import solicitudes_recientes as buffer


def setup_function() -> None:
    """Aísla cada caso de prueba del contenido de pruebas anteriores."""
    buffer._REGISTROS.clear()


def test_solo_conserva_campos_tecnicos_permitidos() -> None:
    """No deben almacenarse cuerpos, tokens ni query strings."""
    buffer.registrar_solicitud({
        "request_id": "req-001",
        "method": "POST",
        "path": "/mobile/viajes",
        "status_code": 201,
        "duration_ms": 12.5,
        "created_at": "2026-11-22T10:00:00+00:00",
        "body": {"password": "secreto"},
        "authorization": "Bearer secreto",
        "query": "email=persona@example.com",
    })

    items, total = buffer.listar_solicitudes()

    assert total == 1
    assert items[0] == {
        "request_id": "req-001",
        "method": "POST",
        "path": "/mobile/viajes",
        "status_code": 201,
        "duration_ms": 12.5,
        "created_at": "2026-11-22T10:00:00+00:00",
    }


def test_buffer_se_mantiene_acotado_a_su_capacidad() -> None:
    """Al superar 300 entradas, descarta las más antiguas."""
    for numero in range(305):
        buffer.registrar_solicitud({
            "request_id": f"req-{numero}",
            "method": "GET",
            "path": "/mobile/viajes",
            "status_code": 200,
            "duration_ms": numero,
            "created_at": f"2026-11-22T10:{numero // 60:02d}:{numero % 60:02d}+00:00",
        })

    items, total = buffer.listar_solicitudes()

    assert buffer.capacidad_buffer() == 300
    assert total == 300
    assert len(items) == 300
    assert items[0]["request_id"] == "req-304"
    assert items[-1]["request_id"] == "req-5"


def test_busqueda_filtra_por_request_id_ruta_y_codigo() -> None:
    """El buscador encuentra entradas por identificador, endpoint o estado."""
    buffer.registrar_solicitud({
        "request_id": "req-500",
        "method": "GET",
        "path": "/mobile/viajes",
        "status_code": 500,
        "duration_ms": 80,
        "created_at": "2026-11-22T10:00:00+00:00",
    })
    buffer.registrar_solicitud({
        "request_id": "req-200",
        "method": "POST",
        "path": "/mobile/reservas",
        "status_code": 201,
        "duration_ms": 24,
        "created_at": "2026-11-22T10:01:00+00:00",
    })

    errores, total_errores = buffer.listar_solicitudes("500")
    reservas, total_reservas = buffer.listar_solicitudes("/reservas")

    assert total_errores == 1
    assert errores[0]["request_id"] == "req-500"
    assert total_reservas == 1
    assert reservas[0]["request_id"] == "req-200"


def test_filtros_separan_metodo_codigo_y_duracion() -> None:
    """Permite aislar errores del servidor y requests lentos."""
    buffer.registrar_solicitud({
        "request_id": "req-ok",
        "method": "GET",
        "path": "/mobile/viajes",
        "status_code": 200,
        "duration_ms": 30,
        "created_at": "2026-11-22T10:00:00+00:00",
    })
    buffer.registrar_solicitud({
        "request_id": "req-client",
        "method": "POST",
        "path": "/mobile/reservas",
        "status_code": 422,
        "duration_ms": 40,
        "created_at": "2026-11-22T10:01:00+00:00",
    })
    buffer.registrar_solicitud({
        "request_id": "req-server",
        "method": "GET",
        "path": "/mobile/viajes",
        "status_code": 500,
        "duration_ms": 900,
        "created_at": "2026-11-22T10:02:00+00:00",
    })

    fallos, total_fallos = buffer.listar_solicitudes(clase_estado="server_error")
    lentas, total_lentas = buffer.listar_solicitudes(solo_lentas=True)
    posts, total_posts = buffer.listar_solicitudes(metodo="POST")

    assert total_fallos == 1
    assert fallos[0]["request_id"] == "req-server"
    assert total_lentas == 1
    assert lentas[0]["request_id"] == "req-server"
    assert total_posts == 1
    assert posts[0]["request_id"] == "req-client"


def test_resumen_calcula_porcentajes_de_estado_y_percentil_95() -> None:
    """El resumen se calcula sobre todo el buffer, no solo la página visible."""
    for numero, (estado, duracion) in enumerate((
        (200, 10),
        (201, 20),
        (404, 30),
        (500, 1000),
    )):
        buffer.registrar_solicitud({
            "request_id": f"req-{numero}",
            "method": "GET",
            "path": "/mobile/viajes",
            "status_code": estado,
            "duration_ms": duracion,
            "created_at": f"2026-11-22T10:00:0{numero}+00:00",
        })

    resumen = buffer.resumen_solicitudes()

    assert resumen["total"] == 4
    assert resumen["exitosas"] == 2
    assert resumen["errores_cliente"] == 1
    assert resumen["errores_servidor"] == 1
    assert resumen["promedio_ms"] == 265
    assert resumen["p95_ms"] == 1000
    assert resumen["maxima_ms"] == 1000


def test_duracion_invalida_no_rompe_el_registro() -> None:
    """El buffer normaliza latencias anómalas en lugar de fallar."""
    buffer.registrar_solicitud({
        "request_id": "req-invalid",
        "method": "GET",
        "path": "/mobile/viajes",
        "status_code": "200",
        "duration_ms": "no-numero",
        "created_at": "2026-11-22T10:00:00+00:00",
    })

    items, total = buffer.listar_solicitudes()
    resumen = buffer.resumen_solicitudes()

    assert total == 1
    assert items[0]["duration_ms"] == 0
    assert resumen["promedio_ms"] == 0
