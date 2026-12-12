# Archivo: backend/test_mensajeria_modular.py
"""Pruebas de contratos y persistencia de Mensajería modular."""
from __future__ import annotations

import sqlite3

import pytest

from modulos.mensajeria.persistencia import conversaciones as repositorio_conversaciones
from modulos.mensajeria.persistencia import mensajes as repositorio_mensajes
from modulos.mensajeria.casos_uso import conversaciones as casos_uso_conversaciones
from modulos.mensajeria.composicion import crear_router
from modulos.mensajeria.modelos import MensajeBody
from modulos.mensajeria.casos_uso import mensajes as casos_uso_mensajes


def _conexion_chat() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript(
        """
        CREATE TABLE conversaciones (
            id TEXT, pasajero_id TEXT, conductor_id TEXT, viaje_id TEXT, creada TEXT
        );
        CREATE TABLE conversaciones_amigos (
            id TEXT, usuario_1_id TEXT, usuario_2_id TEXT, creada TEXT
        );
        CREATE TABLE mensajes (
            id TEXT, conversacion_id TEXT, autor_id TEXT, contenido TEXT,
            creado TEXT, leido INTEGER, entregado INTEGER, leido_en TEXT, client_id TEXT, editado_en TEXT
        );
        CREATE TABLE mensajes_amigos (
            id TEXT, conversacion_id TEXT, autor_id TEXT, contenido TEXT,
            creado TEXT, leido INTEGER, entregado INTEGER, leido_en TEXT, client_id TEXT, editado_en TEXT
        );
        CREATE TABLE reacciones_mensajes (
            chat_tipo TEXT NOT NULL,
            conversacion_id TEXT NOT NULL,
            mensaje_id TEXT NOT NULL,
            usuario_id TEXT NOT NULL,
            emoji TEXT NOT NULL,
            creada_en TEXT NOT NULL,
            actualizada_en TEXT NOT NULL,
            PRIMARY KEY (chat_tipo, mensaje_id, usuario_id)
        );
        CREATE TABLE mensajes_ocultos (
            usuario_id TEXT,
            chat_tipo TEXT,
            conversacion_id TEXT,
            mensaje_id TEXT,
            oculto_en TEXT,
            PRIMARY KEY (usuario_id, chat_tipo, mensaje_id)
        );
        CREATE TABLE usuarios (google_id TEXT, nombre TEXT, foto TEXT);
        CREATE TABLE roles_usuario (usuario_id TEXT, rol TEXT);
        CREATE TABLE notificaciones (
            id TEXT, usuario_id TEXT, referencia_tipo TEXT, referencia_id TEXT, leida INTEGER
        );
        CREATE TABLE sesiones_ubicacion_chat (id TEXT, conversacion_id TEXT);
        INSERT INTO conversaciones VALUES ('chat-viaje', 'pasajero', 'conductor', 'viaje', '2026-11-01');
        INSERT INTO conversaciones_amigos VALUES ('chat-amigo', 'amigo-a', 'amigo-b', '2026-11-01');
        INSERT INTO usuarios VALUES ('pasajero', 'Pasajero', NULL);
        INSERT INTO usuarios VALUES ('conductor', 'Conductor', NULL);
        INSERT INTO usuarios VALUES ('amigo-a', 'Amiga A', NULL);
        INSERT INTO usuarios VALUES ('amigo-b', 'Amiga B', NULL);
        INSERT INTO roles_usuario VALUES ('amigo-a', 'pasajero');
        INSERT INTO roles_usuario VALUES ('amigo-b', 'pasajero');
        INSERT INTO roles_usuario VALUES ('amigo-b', 'conductor');
        INSERT INTO mensajes VALUES (
            'mensaje-1', 'chat-viaje', 'conductor', 'Hola', '2026-11-02T10:00:00',
            0, 0, NULL, 'cliente-1', NULL
        );
        INSERT INTO mensajes_amigos VALUES (
            'mensaje-amigo-1', 'chat-amigo', 'amigo-a', 'Buenas', '2026-11-02T11:00:00',
            0, 0, NULL, 'cliente-a', NULL
        );
        INSERT INTO sesiones_ubicacion_chat VALUES ('sesion-1', 'chat-viaje');
        INSERT INTO notificaciones VALUES (
            'notificacion-1', 'pasajero', 'mensaje', 'mensaje-1', 0
        );
        INSERT INTO notificaciones VALUES (
            'notificacion-2', 'pasajero', 'ubicacion_chat', 'sesion-1', 0
        );
        """
    )
    return con


def _usuario_actual():
    return {"google_id": "pasajero"}


def test_composicion_mantiene_rutas_y_canales() -> None:
    rutas = crear_router(_usuario_actual)
    contratos = {
        (ruta.path, metodo, ruta.name)
        for ruta in rutas.routes
        for metodo in getattr(ruta, "methods", set())
    }
    assert ("/conversaciones", "GET", "listar_conversaciones") in contratos
    assert ("/conversaciones/{conversacion_id}/mensajes", "GET", "listar_mensajes") in contratos
    assert ("/conversaciones/{conversacion_id}/leer", "POST", "marcar_mensajes_leidos") in contratos
    assert ("/amigos/conversaciones/{conversacion_id}/leer", "POST", "marcar_mensajes_amigos_leidos") in contratos
    assert ("/amigos/conversaciones", "GET", "listar_conversaciones_amigos") in contratos
    assert ("/amigos/conversaciones/{conversacion_id}/mensajes", "GET", "listar_mensajes_amigos") in contratos
    assert ("/conversaciones/{conversacion_id}/mensajes/{mensaje_id}", "PATCH", "editar_mensaje_viaje") in contratos
    assert ("/amigos/conversaciones/{conversacion_id}/mensajes/{mensaje_id}", "PATCH", "editar_mensaje_amigo") in contratos
    assert ("/conversaciones/{conversacion_id}/mensajes/{mensaje_id}/reacciones", "POST", "reaccionar_mensaje_viaje") in contratos
    assert ("/amigos/conversaciones/{conversacion_id}/mensajes/{mensaje_id}/reacciones", "POST", "reaccionar_mensaje_amigo") in contratos


def test_composicion_mantiene_websocket_y_entrega_de_adjuntos() -> None:
    rutas = crear_router(_usuario_actual)
    paths = {ruta.path for ruta in rutas.routes}
    assert "/ws/chat/{chat_tipo}/{conversacion_id}" in paths
    assert "/chat/media/{token}" in paths
    assert "/conversaciones/{conversacion_id}/adjuntos" in paths
    assert "/amigos/conversaciones/{conversacion_id}/adjuntos" in paths


def test_reintento_de_mensaje_es_idempotente_por_canal() -> None:
    con = _conexion_chat()
    existente = repositorio_mensajes.buscar_reintento(
        con, "viaje", "chat-viaje", "conductor", "cliente-1"
    )
    amigo = repositorio_mensajes.buscar_reintento(
        con, "amigo", "chat-amigo", "amigo-a", "cliente-a"
    )
    assert existente["id"] == "mensaje-1"
    assert amigo["id"] == "mensaje-amigo-1"
    con.close()


def test_historial_alrededor_carga_contexto_y_respeta_mensajes_ocultos():
    con = _conexion_chat()
    con.executemany(
        """INSERT INTO mensajes
           (id, conversacion_id, autor_id, contenido, creado, leido, entregado, leido_en, client_id, editado_en)
           VALUES (?, 'chat-viaje', 'conductor', ?, ?, 0, 0, NULL, NULL, NULL)""",
        [
            ("mensaje-anterior", "Antes", "2026-11-02T09:59:00"),
            ("mensaje-antiguo", "Más antiguo", "2026-11-02T09:58:00"),
            ("mensaje-objetivo", "Mensaje notificado", "2026-11-02T10:01:00"),
            ("mensaje-posterior", "Después", "2026-11-02T10:02:00"),
            ("mensaje-oculto", "No debe aparecer", "2026-11-02T10:03:00"),
        ],
    )
    con.execute(
        """INSERT INTO mensajes_ocultos
           (usuario_id, chat_tipo, conversacion_id, mensaje_id, oculto_en)
           VALUES ('pasajero', 'viaje', 'chat-viaje', 'mensaje-oculto', 'ahora')"""
    )

    filas, hay_mas = repositorio_mensajes.listar_mensajes_alrededor(
        con, "viaje", "chat-viaje", "mensaje-objetivo", "pasajero", 5,
    )

    assert [fila["id"] for fila in filas] == [
        "mensaje-anterior", "mensaje-1", "mensaje-objetivo", "mensaje-posterior",
    ]
    assert hay_mas is True
    assert filas[2]["contenido"] == "Mensaje notificado"
    assert "mensaje-oculto" not in [fila["id"] for fila in filas]

    oculto, oculto_hay_mas = repositorio_mensajes.listar_mensajes_alrededor(
        con, "viaje", "chat-viaje", "mensaje-oculto", "pasajero", 5,
    )
    assert oculto == []
    assert oculto_hay_mas is False
    con.close()


def test_presentacion_de_ventana_contextual_conserva_hay_mas_anteriores():
    class Medios:
        @staticmethod
        def presentar_mensaje_adjunto(fila):
            return fila

    filas = [
        {"id": "anterior", "creado": "2026-11-02T09:59:00"},
        {"id": "objetivo", "creado": "2026-11-02T10:00:00"},
    ]
    resultado = casos_uso_conversaciones._presentar_pagina_mensajes(
        (filas, True), 50, Medios, "viaje", "chat-viaje",
    )

    assert resultado["hay_mas_anteriores"] is True
    assert resultado["cursor_anterior"] == repositorio_conversaciones.codificar_cursor_mensajes(
        "2026-11-02T09:59:00", "anterior",
    )
    assert [mensaje["id"] for mensaje in resultado["mensajes"]] == ["anterior", "objetivo"]


def test_historial_alrededor_funciona_en_conversaciones_de_amigos():
    con = _conexion_chat()
    con.executemany(
        """INSERT INTO mensajes_amigos
           (id, conversacion_id, autor_id, contenido, creado, leido, entregado, leido_en, client_id, editado_en)
           VALUES (?, 'chat-amigo', 'amigo-a', ?, ?, 0, 0, NULL, NULL, NULL)""",
        [
            ("amigo-anterior", "Antes", "2026-11-02T10:59:00"),
            ("amigo-objetivo", "Mensaje de amistad", "2026-11-02T11:01:00"),
            ("amigo-posterior", "Después", "2026-11-02T11:02:00"),
        ],
    )

    filas, hay_mas = repositorio_mensajes.listar_mensajes_alrededor(
        con, "amigo", "chat-amigo", "amigo-objetivo", "amigo-b", 5,
    )

    assert [fila["id"] for fila in filas] == [
        "amigo-anterior", "mensaje-amigo-1", "amigo-objetivo", "amigo-posterior",
    ]
    assert hay_mas is False
    con.close()


def test_participantes_y_conversacion_de_mensaje_respetan_el_canal() -> None:
    con = _conexion_chat()
    viaje = repositorio_conversaciones.buscar_participantes(con, "viaje", "chat-viaje")
    amigo = repositorio_conversaciones.buscar_participantes(con, "amigo", "chat-amigo")
    assert viaje[1] == ("pasajero", "conductor")
    assert amigo[1] == ("amigo-a", "amigo-b")
    assert repositorio_mensajes.obtener_conversacion_de_mensaje(
        con, "viaje", "mensaje-1"
    )["id"] == "chat-viaje"
    assert repositorio_mensajes.obtener_conversacion_de_mensaje(
        con, "amigo", "mensaje-amigo-1"
    )["id"] == "chat-amigo"
    con.close()


def test_bandeja_amigos_expone_los_roles_del_otro_participante() -> None:
    con = _conexion_chat()
    desde_pasajero = repositorio_conversaciones.listar_conversaciones(con, "amigo", "amigo-a")
    desde_amigo = repositorio_conversaciones.listar_conversaciones(con, "amigo", "amigo-b")
    assert len(desde_pasajero) == 1
    assert desde_pasajero[0]["otro_es_pasajero"] == 1
    assert desde_pasajero[0]["otro_es_conductor"] == 1
    assert desde_amigo[0]["otro_es_pasajero"] == 1
    assert desde_amigo[0]["otro_es_conductor"] == 0
    con.close()


def test_marcar_leidos_y_paginar_mensajes_actualiza_notificaciones() -> None:
    con = _conexion_chat()
    no_leidos = repositorio_conversaciones.listar_no_leidos(
        con, "viaje", "chat-viaje", "pasajero"
    )
    repositorio_conversaciones.marcar_mensajes_leidos(
        con, "viaje", "chat-viaje", "pasajero", "2026-11-02T12:00:00"
    )
    repositorio_conversaciones.marcar_notificaciones_leidas(
        con, "viaje", "chat-viaje", "pasajero"
    )
    pagina = repositorio_conversaciones.listar_pagina_mensajes(
        con, "viaje", "chat-viaje", None, 10
    )
    mensaje = con.execute(
        "SELECT leido, entregado, leido_en FROM mensajes WHERE id = 'mensaje-1'"
    ).fetchone()
    notificacion = con.execute(
        "SELECT leida FROM notificaciones WHERE id = 'notificacion-1'"
    ).fetchone()
    notificacion_ubicacion = con.execute(
        "SELECT leida FROM notificaciones WHERE id = 'notificacion-2'"
    ).fetchone()
    assert [fila["id"] for fila in no_leidos] == ["mensaje-1"]
    assert [fila["id"] for fila in pagina] == ["mensaje-1"]
    assert mensaje["leido"] == 1 and mensaje["entregado"] == 1
    assert mensaje["leido_en"] == "2026-11-02T12:00:00"
    assert notificacion["leida"] == 1
    assert notificacion_ubicacion["leida"] == 1
    con.close()


def _dependencias_lectura(con):
    from contextlib import contextmanager

    @contextmanager
    def abrir():
        yield con

    return abrir, repositorio_conversaciones, lambda *_args: False


def test_get_mensajes_no_modifica_leido_ni_notificaciones() -> None:
    con = _conexion_chat()
    con.execute(
        """INSERT INTO reacciones_mensajes
           (chat_tipo, conversacion_id, mensaje_id, usuario_id, emoji, creada_en, actualizada_en)
           VALUES ('viaje', 'chat-viaje', 'mensaje-1', 'conductor', '👍',
                   '2026-11-02T10:01:00Z', '2026-11-02T10:01:00Z')"""
    )

    filas = casos_uso_conversaciones._listar_mensajes_db(
        "viaje", "chat-viaje", None, 10, "pasajero",
        _dependencias_lectura(con),
    )
    mensaje = con.execute(
        "SELECT leido, entregado FROM mensajes WHERE id = 'mensaje-1'"
    ).fetchone()
    notificacion = con.execute(
        "SELECT leida FROM notificaciones WHERE id = 'notificacion-1'"
    ).fetchone()

    assert [fila["id"] for fila in filas] == ["mensaje-1"]
    assert filas[0]["reacciones"] == [{"emoji": "👍", "cantidad": 1, "mia": False}]
    assert tuple(mensaje) == (0, 0)
    assert notificacion["leida"] == 0
    con.close()


def test_confirmacion_explicita_actualiza_recibos_y_notificaciones() -> None:
    con = _conexion_chat()

    filas = casos_uso_conversaciones._marcar_mensajes_leidos_db(
        "viaje", "chat-viaje", "pasajero", "2026-11-22T12:00:00",
        _dependencias_lectura(con),
    )
    mensaje = con.execute(
        "SELECT leido, entregado, leido_en FROM mensajes WHERE id = 'mensaje-1'"
    ).fetchone()
    notificacion = con.execute(
        "SELECT leida FROM notificaciones WHERE id = 'notificacion-1'"
    ).fetchone()

    assert [fila["id"] for fila in filas] == ["mensaje-1"]
    assert tuple(mensaje) == (1, 1, "2026-11-22T12:00:00")
    assert notificacion["leida"] == 1
    con.close()

def _dependencias_escritura(con):
    from contextlib import contextmanager

    @contextmanager
    def abrir():
        yield con

    return (
        abrir,
        lambda *_args: None,
        repositorio_mensajes,
        lambda *_args: False,
        lambda *_args: True,
    )


def test_editar_mensaje_solo_permite_al_autor_y_guarda_fecha():
    con = _conexion_chat()
    actualizado = casos_uso_mensajes._editar_mensaje_db(
        "viaje", "chat-viaje", "mensaje-1", "conductor",
        "Salimos a las ocho.", "2026-12-03T20:00:00Z",
        *_dependencias_escritura(con),
    )
    assert actualizado["contenido"] == "Salimos a las ocho."
    assert actualizado["editado_en"] == "2026-12-03T20:00:00Z"
    con.close()


def test_editar_mensaje_rechaza_autor_ajeno_y_adjunto():
    con = _conexion_chat()
    with pytest.raises(casos_uso_mensajes.ErrorMensaje, match="propios"):
        casos_uso_mensajes._editar_mensaje_db(
            "viaje", "chat-viaje", "mensaje-1", "pasajero",
            "Texto ajeno", "2026-12-03T20:00:00Z",
            *_dependencias_escritura(con),
        )
    con.execute(
        """INSERT INTO mensajes
           (id, conversacion_id, autor_id, contenido, creado, leido, entregado, leido_en, client_id, editado_en)
           VALUES (?, ?, ?, ?, ?, 0, 0, NULL, NULL, NULL)""",
        ("adjunto-1", "chat-viaje", "conductor", "__RUTA_CHAT_MEDIA_V1__:{}", "2026-11-02T10:01:00Z"),
    )
    with pytest.raises(casos_uso_mensajes.ErrorMensaje, match="texto"):
        casos_uso_mensajes._editar_mensaje_db(
            "viaje", "chat-viaje", "adjunto-1", "conductor",
            "Convertir adjunto", "2026-12-03T20:00:00Z",
            *_dependencias_escritura(con),
        )
    con.close()


def test_reacciones_persisten_se_alternan_y_se_agrupan_por_usuario():
    con = _conexion_chat()
    deps = _dependencias_escritura(con)
    primera = casos_uso_mensajes._actualizar_reaccion_db(
        "viaje", "chat-viaje", "mensaje-1", "pasajero", "👍",
        "2026-12-03T20:00:00Z", *deps,
    )
    assert primera == [{"emoji": "👍", "cantidad": 1, "mia": True}]
    segunda = casos_uso_mensajes._actualizar_reaccion_db(
        "viaje", "chat-viaje", "mensaje-1", "conductor", "👍",
        "2026-12-03T20:01:00Z", *deps,
    )
    assert segunda == [{"emoji": "👍", "cantidad": 2, "mia": True}]
    reemplazada = casos_uso_mensajes._actualizar_reaccion_db(
        "viaje", "chat-viaje", "mensaje-1", "conductor", "❤️",
        "2026-12-03T20:02:00Z", *deps,
    )
    assert reemplazada == [
        {"emoji": "❤️", "cantidad": 1, "mia": True},
        {"emoji": "👍", "cantidad": 1, "mia": False},
    ]
    quitada = casos_uso_mensajes._actualizar_reaccion_db(
        "viaje", "chat-viaje", "mensaje-1", "conductor", "❤️",
        "2026-12-03T20:03:00Z", *deps,
    )
    assert quitada == [{"emoji": "👍", "cantidad": 1, "mia": False}]
    resumen = repositorio_mensajes.listar_reacciones(con, "viaje", "mensaje-1", "pasajero")
    assert resumen == [{"emoji": "👍", "cantidad": 1, "mia": True}]
    con.close()


def test_editar_y_reaccionar_en_chat_amigo_usa_las_mismas_reglas():
    con = _conexion_chat()
    deps = _dependencias_escritura(con)

    actualizado = casos_uso_mensajes._editar_mensaje_db(
        "amigo", "chat-amigo", "mensaje-amigo-1", "amigo-a",
        "Buenas, ¿cómo estás?", "2026-12-03T21:00:00Z", *deps,
    )
    assert actualizado["contenido"] == "Buenas, ¿cómo estás?"
    assert actualizado["editado_en"] == "2026-12-03T21:00:00Z"

    reacciones = casos_uso_mensajes._actualizar_reaccion_db(
        "amigo", "chat-amigo", "mensaje-amigo-1", "amigo-b", "❤️",
        "2026-12-03T21:01:00Z", *deps,
    )
    assert reacciones == [{"emoji": "❤️", "cantidad": 1, "mia": True}]
    con.close()


def test_reacciones_no_permiten_usuarios_ajenos_ni_mensajes_de_otro_chat():
    con = _conexion_chat()
    deps = _dependencias_escritura(con)
    with pytest.raises(casos_uso_mensajes.ErrorMensaje, match="acceso"):
        casos_uso_mensajes._actualizar_reaccion_db(
            "viaje", "chat-viaje", "mensaje-1", "intruso", "👍",
            "2026-12-03T20:00:00Z", *deps,
        )
    with pytest.raises(casos_uso_mensajes.ErrorMensaje, match="no encontrado"):
        casos_uso_mensajes._actualizar_reaccion_db(
            "viaje", "chat-viaje", "mensaje-amigo-1", "pasajero", "👍",
            "2026-12-03T20:00:00Z", *deps,
        )
    con.close()


def test_lectura_rest_de_chat_de_viaje_respeta_bloqueos_como_websocket():
    con = _conexion_chat()

    with pytest.raises(casos_uso_conversaciones.ErrorMensaje, match="bloqueada"):
        casos_uso_conversaciones._validar_acceso_lectura(
            con, "viaje", "chat-viaje", "pasajero",
            repositorio_conversaciones,
            lambda *_args: True,
            lambda *_args: True,
        )

    con.close()


def test_lectura_rest_de_chat_amigo_exige_bloqueo_y_amistad_activa():
    con = _conexion_chat()

    with pytest.raises(casos_uso_conversaciones.ErrorMensaje, match="bloqueada"):
        casos_uso_conversaciones._validar_acceso_lectura(
            con, "amigo", "chat-amigo", "amigo-a",
            repositorio_conversaciones,
            lambda *_args: True,
            lambda *_args: True,
        )
    with pytest.raises(casos_uso_conversaciones.ErrorMensaje, match="amistad activa"):
        casos_uso_conversaciones._validar_acceso_lectura(
            con, "amigo", "chat-amigo", "amigo-a",
            repositorio_conversaciones,
            lambda *_args: False,
            lambda *_args: False,
        )

    con.close()



@pytest.mark.parametrize(
    "prefijo",
    [
        "__RUTA_CHAT_MEDIA_V1__:",
        "__RUTA_CHAT_LOCATION_V1__:",
        "__RUTA_CHAT_LIVE_V1__:",
    ],
)
def test_mensaje_texto_no_puede_falsificar_marcadores_internos(prefijo: str):
    body = MensajeBody(contenido=prefijo + '{"lat":-32.4,"lng":-63.2}')

    with pytest.raises(casos_uso_mensajes.ErrorMensaje, match="prefijo interno"):
        casos_uso_mensajes._preparar_mensaje("chat-viaje", body, "pasajero")


def test_presentacion_historial_adjunta_contexto_del_chat_sin_exponerlo():
    llamadas = []

    class Medios:
        @staticmethod
        def presentar_mensaje_adjunto(fila):
            llamadas.append((fila["_chat_tipo"], fila["_chat_conversacion_id"]))
            return fila

    filas = [{"id": "m1", "conversacion_id": "chat-viaje", "creado": "ahora"}]
    resultado = casos_uso_conversaciones._presentar_pagina_mensajes(
        filas, 10, Medios, "viaje", "chat-viaje",
    )

    assert llamadas == [("viaje", "chat-viaje")]
    assert "_chat_tipo" not in resultado["mensajes"][0]
    assert "_chat_conversacion_id" not in resultado["mensajes"][0]


def test_historial_firma_adjuntos_fuera_del_event_loop(monkeypatch):
    import asyncio
    import threading

    hilo_event_loop = threading.get_ident()
    hilos = []

    def consultar_historial(*_args):
        hilos.append(("consulta", threading.get_ident()))
        return [{"id": "m1", "creado": "2026-11-22T10:00:00Z", "contenido": "adjunto"}]

    class Medios:
        @staticmethod
        def presentar_mensaje_adjunto(fila):
            hilos.append(("firmar", threading.get_ident()))
            return fila

    monkeypatch.setattr(
        casos_uso_conversaciones, "_listar_mensajes_db", consultar_historial,
    )
    gestor = casos_uso_conversaciones.GestorConversaciones(
        medios=Medios, ejecutar_en_hilo=asyncio.to_thread,
    )
    resultado = asyncio.run(gestor.listar_mensajes(
        "viaje", "chat-1", None, 10, {"google_id": "usuario-1"},
    ))

    assert [nombre for nombre, _hilo in hilos] == ["consulta", "firmar"]
    assert all(hilo != hilo_event_loop for _nombre, hilo in hilos)
    assert resultado["mensajes"][0]["id"] == "m1"


def test_pagina_mensajes_informa_si_hay_mas_sin_falso_positivo():
    class Medios:
        @staticmethod
        def presentar_mensaje_adjunto(fila):
            return fila

    filas = [
        {"id": f"m{i}", "creado": f"2026-11-22T10:0{i}:00"}
        for i in range(3)
    ]

    exacta = casos_uso_conversaciones._presentar_pagina_mensajes(
        filas[:2], 2, Medios,
    )
    siguiente = casos_uso_conversaciones._presentar_pagina_mensajes(
        filas, 2, Medios,
    )

    assert [mensaje["id"] for mensaje in exacta["mensajes"]] == ["m0", "m1"]
    assert exacta["hay_mas_anteriores"] is False
    assert exacta["cursor_anterior"] == repositorio_conversaciones.codificar_cursor_mensajes(
        filas[0]["creado"], filas[0]["id"],
    )
    assert [mensaje["id"] for mensaje in siguiente["mensajes"]] == ["m0", "m1"]
    assert siguiente["hay_mas_anteriores"] is True
