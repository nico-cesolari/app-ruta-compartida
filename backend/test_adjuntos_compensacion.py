# Archivo: backend/test_adjuntos_compensacion.py
"""Regresiones de compensación de objetos subidos durante el envío de adjuntos."""

from contextlib import contextmanager
from types import SimpleNamespace

from modulos.mensajeria.casos_uso import adjuntos


def _gestor(medios):
    @contextmanager
    def abrir():
        yield object()

    return SimpleNamespace(medios=medios, abrir_conexion=abrir)


def test_compensacion_encola_objetos_si_el_borrado_inmediato_falla(monkeypatch):
    encolados = []
    monkeypatch.setattr(
        adjuntos,
        "encolar_objetos_para_eliminar",
        lambda _con, rutas: encolados.extend(rutas) or len(rutas),
    )
    gestor = _gestor(
        SimpleNamespace(eliminar_objetos_privados=lambda _rutas: False)
    )

    adjuntos._compensar_adjuntos_subidos(
        ["viajes/chat-1/a.jpg", "viajes/chat-1/a.jpg", "viajes/chat-1/b.jpg"],
        gestor,
    )

    assert encolados == ["viajes/chat-1/a.jpg", "viajes/chat-1/b.jpg"]


def test_compensacion_no_encola_si_el_borrado_inmediato_finaliza(monkeypatch):
    encolados = []
    monkeypatch.setattr(
        adjuntos,
        "encolar_objetos_para_eliminar",
        lambda _con, rutas: encolados.extend(rutas) or len(rutas),
    )
    gestor = _gestor(
        SimpleNamespace(eliminar_objetos_privados=lambda _rutas: True)
    )

    adjuntos._compensar_adjuntos_subidos(
        ["amigos/chat-1/a.jpg"],
        gestor,
    )

    assert encolados == []


def test_procesamiento_de_imagen_se_ejecuta_en_threadpool():
    import asyncio
    import threading
    from types import SimpleNamespace

    hilo_event_loop = threading.get_ident()
    hilos_procesamiento = []

    async def leer_y_validar(_archivo):
        return b"imagen", {
            "tipo": "image", "nombre": "foto.png",
            "mime": "image/png", "bytes": 6,
        }

    def procesar_imagen(_bruto):
        hilos_procesamiento.append(threading.get_ident())
        return b"jpeg", b"mini", 20, 10

    medios = SimpleNamespace(
        leer_y_validar_archivo=leer_y_validar,
        procesar_imagen=procesar_imagen,
    )
    resultado = asyncio.run(adjuntos._preparar_adjunto(object(), medios))

    assert resultado["tipo"] == "image"
    assert resultado["ancho"] == 20
    assert hilos_procesamiento
    assert all(hilo != hilo_event_loop for hilo in hilos_procesamiento)


def test_carga_adjuntos_delega_db_storage_y_firma_fuera_del_event_loop(monkeypatch):
    import asyncio
    import threading
    from contextlib import contextmanager
    from types import SimpleNamespace

    hilo_event_loop = threading.get_ident()
    hilos = []

    async def leer_y_validar(_archivo):
        return b"%PDF-1.4 test", {
            "tipo": "document", "nombre": "archivo.pdf",
            "mime": "application/pdf", "bytes": 13,
        }

    def ejecutar_en_hilo(funcion, *args):
        def ejecutar():
            hilos.append((funcion.__name__, threading.get_ident()))
            return funcion(*args)
        return asyncio.to_thread(ejecutar)

    @contextmanager
    def abrir_conexion():
        yield object()

    def presentar(mensaje):
        hilos.append(("presentar_mensaje_adjunto", threading.get_ident()))
        return {**mensaje, "estado_envio": "sent"}

    medios = SimpleNamespace(
        MAX_ARCHIVOS_LOTE=10,
        leer_y_validar_archivo=leer_y_validar,
        presentar_mensaje_adjunto=presentar,
    )
    repositorio = SimpleNamespace(
        obtener_conversacion=lambda *_args: {
            "pasajero_id": "usuario-1", "conductor_id": "usuario-2",
        },
    )
    gestor = adjuntos.GestorAdjuntosChat(
        abrir_conexion=abrir_conexion,
        repositorio_adjuntos=repositorio,
        medios=medios,
        bloqueo_activo_fn=lambda *_args: False,
        ejecutar_en_hilo=ejecutar_en_hilo,
    )

    def guardar_en_hilo(*_args):
        hilos.append(("_subir_y_persistir", threading.get_ident()))
        return [{"id": "mensaje-1", "contenido": "archivo"}]

    monkeypatch.setattr(adjuntos, "_subir_y_persistir", guardar_en_hilo)
    resultado = asyncio.run(gestor.guardar(
        "chat-1", {"google_id": "usuario-1"}, [object()], "", False,
    ))

    nombres = [nombre for nombre, _hilo in hilos]
    assert "_consultar_otro_participante" in nombres
    assert "_subir_y_persistir" in nombres
    assert "presentar_mensaje_adjunto" in nombres
    assert all(hilo != hilo_event_loop for _nombre, hilo in hilos)
    assert resultado[0]["estado_envio"] == "sent"
