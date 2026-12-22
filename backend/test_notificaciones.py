# Archivo: backend/test_notificaciones.py
"""Pruebas del contrato del módulo de notificaciones."""
from __future__ import annotations

import modulos.notificaciones.casos_uso.notificar as servicio
from modulos.notificaciones.persistencia import bandeja


class ConexionFalsa:
    def __init__(self) -> None:
        self.consultas: list[tuple[str, tuple]] = []

    def execute(self, sql: str, parametros: tuple) -> None:
        self.consultas.append((sql, parametros))


def test_notificar_guarda_bandeja_y_outbox_en_la_misma_transaccion():
    con = ConexionFalsa()
    servicio.notificar(
        con, "usuario-1", "reserva_aceptada", "Reserva aceptada",
        "Tu solicitud fue aceptada.", "viaje", "viaje-1",
        creado="2026-01-01T00:00:00+00:00",
    )
    assert len(con.consultas) == 2
    sql_bandeja, parametros = con.consultas[0]
    sql_outbox, datos_outbox = con.consultas[1]
    assert "INSERT INTO notificaciones" in sql_bandeja
    assert parametros[1:7] == (
        "usuario-1", "reserva_aceptada", "Reserva aceptada",
        "Tu solicitud fue aceptada.", "viaje", "viaje-1",
    )
    assert "INSERT INTO notificaciones_outbox" in sql_outbox
    assert datos_outbox[0] == parametros[0]
    assert datos_outbox[1:4] == (
        "usuario-1", "Reserva aceptada", "Tu solicitud fue aceptada.",
    )
    assert '"tipo": "reserva_aceptada"' in datos_outbox[4]


def test_notificar_no_encola_push_si_se_omite_expresamente():
    con = ConexionFalsa()
    servicio.notificar(
        con, "usuario-1", "mensaje", "Ubicación en tiempo real",
        "Dejó de compartir.", "ubicacion_chat", "sesion-1",
        enviar_push=False,
    )
    assert len(con.consultas) == 1
    assert "INSERT INTO notificaciones" in con.consultas[0][0]


def test_modelo_acepta_tokens_expo_validos_y_rechaza_formatos_ajenos():
    from pydantic import ValidationError
    from modulos.notificaciones.modelos import PushTokenBody

    assert PushTokenBody(token="ExpoPushToken[abc123456789]", plataforma="ios").token
    assert PushTokenBody(token="ExponentPushToken[abc123456789]", plataforma="android").token
    try:
        PushTokenBody(token="token-falso-que-no-es-expo")
    except ValidationError:
        pass
    else:
        raise AssertionError("El modelo aceptó un token que no pertenece a Expo.")


def test_rutas_push_y_bandeja_estan_montadas_en_api_principal():
    from main import app

    rutas = app.openapi()["paths"]
    assert "post" in rutas["/me/push-token"]
    assert "post" in rutas["/me/push-token/baja"]
    assert "get" in rutas["/notificaciones"]
    assert "get" in rutas["/me/actividades"]
    assert "delete" in rutas["/me/actividades"]

 
def test_preview_notificacion_usa_texto_visible_de_respuestas_citadas():
    from modulos.notificaciones.casos_uso.bandeja import _resumir_vista_previa_chat

    respuesta = "↪ Lucía: ¿A qué hora salimos?\n\nA las ocho y media."
    assert _resumir_vista_previa_chat(respuesta) == "A las ocho y media."

    texto_largo = "Llegamos " + ("muy temprano " * 30)
    resumen = _resumir_vista_previa_chat(texto_largo)
    assert len(resumen) <= 150
    assert resumen.endswith("…")


def test_actor_notificacion_reserva_depende_del_destinatario():
    import sqlite3

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.executescript("""
        CREATE TABLE notificaciones (
            id TEXT PRIMARY KEY, usuario_id TEXT, tipo TEXT, titulo TEXT,
            cuerpo TEXT, referencia_tipo TEXT, referencia_id TEXT,
            creado TEXT, leida INTEGER DEFAULT 0
        );
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY, viaje_id TEXT, pasajero_id TEXT,
            cantidad_asientos INTEGER
        );
        CREATE TABLE viajes (id TEXT PRIMARY KEY, conductor_id TEXT);
        CREATE TABLE usuarios (google_id TEXT PRIMARY KEY, nombre TEXT);
        CREATE TABLE mensajes (
            id TEXT PRIMARY KEY, conversacion_id TEXT, autor_id TEXT, contenido TEXT
        );
        CREATE TABLE mensajes_amigos (
            id TEXT PRIMARY KEY, conversacion_id TEXT, autor_id TEXT, contenido TEXT
        );
        INSERT INTO usuarios VALUES ('pasajero-1', 'Ana');
        INSERT INTO usuarios VALUES ('conductor-1', 'Nicolás');
        INSERT INTO viajes VALUES ('viaje-1', 'conductor-1');
        INSERT INTO solicitudes_reserva VALUES ('sol-1', 'viaje-1', 'pasajero-1', 2);
        INSERT INTO notificaciones VALUES
            ('n1', 'conductor-1', 'solicitud_modificada', 'Nueva solicitud',
             'Detalle', 'solicitud', 'sol-1', '2026-11-24T10:00:00Z', 0),
            ('n2', 'pasajero-1', 'reserva_aceptada', 'Reserva aceptada',
             'Detalle', 'solicitud', 'sol-1', '2026-11-24T10:01:00Z', 0);
    """)

    conductor = bandeja._consultar_notificaciones(con, "conductor-1", False)
    pasajero = bandeja._consultar_notificaciones(con, "pasajero-1", False)

    assert conductor[0]["actor_nombre"] == "Ana"
    assert pasajero[0]["actor_nombre"] == "Nicolás"
    assert pasajero[0]["cantidad_asientos"] == 2
    con.close()


def _conexion_notificaciones_chat():
    import sqlite3
    from modulos.notificaciones.persistencia.esquema import crear_tablas_notificaciones

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute("CREATE TABLE usuarios (google_id TEXT PRIMARY KEY, nombre TEXT)")
    con.executemany(
        "INSERT INTO usuarios (google_id, nombre) VALUES (?, ?)",
        [("u1", "Ana"), ("u2", "Nicolás"), ("u3", "Flor")],
    )
    crear_tablas_notificaciones(con)
    con.executescript("""
        CREATE TABLE mensajes (
            id TEXT PRIMARY KEY, conversacion_id TEXT, autor_id TEXT, contenido TEXT
        );
        CREATE TABLE mensajes_amigos (
            id TEXT PRIMARY KEY, conversacion_id TEXT, autor_id TEXT, contenido TEXT
        );
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY, pasajero_id TEXT, viaje_id TEXT, cantidad_asientos INTEGER
        );
        CREATE TABLE viajes (id TEXT PRIMARY KEY, conductor_id TEXT);
        INSERT INTO mensajes VALUES
            ('m1', 'chat-viaje', 'u2', 'Hola'),
            ('m2', 'chat-viaje', 'u2', 'Ya llegué al punto de encuentro'),
            ('m3', 'chat-viaje', 'u2', 'Estoy en la entrada'),
            ('m4', 'otro-chat', 'u3', '¿Seguís ahí?');
        INSERT INTO mensajes_amigos VALUES
            ('ma1', 'chat-amigo', 'u3', '¡Buenas!');
        INSERT INTO notificaciones
            (id, usuario_id, tipo, titulo, cuerpo, referencia_tipo, referencia_id, creado, leida)
        VALUES
            ('n1', 'u1', 'mensaje', 'Nuevo mensaje', 'Un usuario te envió un mensaje.', 'mensaje', 'm1', '2026-12-03T10:00:00Z', 1),
            ('n2', 'u1', 'mensaje', 'Nuevo mensaje', 'Un usuario te envió un mensaje.', 'mensaje', 'm2', '2026-12-03T10:01:00Z', 0),
            ('n3', 'u1', 'mensaje', 'Nuevo mensaje', 'Un usuario te envió un mensaje.', 'mensaje', 'm3', '2026-12-03T10:02:00Z', 1),
            ('n4', 'u1', 'mensaje_amigo', 'Nuevo mensaje', 'Un amigo te escribió.', 'amigo_mensaje', 'ma1', '2026-12-03T10:03:00Z', 0),
            ('n5', 'u1', 'mensaje', 'Nuevo mensaje', 'Un usuario te envió un mensaje.', 'mensaje', 'm4', '2026-12-03T10:04:00Z', 1);
    """)
    return con


def test_bandeja_agrupa_mensajes_por_conversacion_y_muestra_vista_previa():
    con = _conexion_notificaciones_chat()

    filas = bandeja._consultar_notificaciones(con, "u1", False)
    grupos = {
        (fila["chat_tipo"], fila["chat_conversacion_id"]): fila
        for fila in filas if fila["chat_conversacion_id"]
    }

    viaje = grupos[("viaje", "chat-viaje")]
    amistad = grupos[("amigo", "chat-amigo")]
    assert len(filas) == 3
    assert viaje["id"] == "n3"
    assert viaje["referencia_id"] == "m3"
    assert viaje["titulo"] == "Nicolás"
    assert viaje["actor_nombre"] == "Nicolás"
    assert viaje["vista_previa"] == "Estoy en la entrada"
    assert viaje["cantidad_agrupada"] == 3
    assert viaje["cantidad_no_leidas"] == 1
    assert viaje["leida"] == 0
    assert amistad["cantidad_agrupada"] == 1
    assert amistad["vista_previa"] == "¡Buenas!"
    assert bandeja._contar_no_leidas(con, "u1") == 2
    con.close()


def test_marcar_y_eliminar_una_notificacion_actua_sobre_el_grupo_del_chat():
    con = _conexion_notificaciones_chat()

    assert bandeja.marcar_leida(con, "n3", "u1") is True
    pendientes = con.execute(
        """SELECT COUNT(*) AS total FROM notificaciones
           WHERE usuario_id = 'u1' AND referencia_tipo = 'mensaje'
             AND referencia_id IN ('m1', 'm2', 'm3') AND leida = 0"""
    ).fetchone()["total"]
    assert pendientes == 0
    assert bandeja._contar_no_leidas(con, "u1") == 1

    assert bandeja.eliminar_una(con, "n4", "u1") is True
    quedan = con.execute(
        """SELECT COUNT(*) AS total FROM notificaciones
           WHERE usuario_id = 'u1' AND referencia_tipo = 'amigo_mensaje'"""
    ).fetchone()["total"]
    assert quedan == 0
    assert bandeja._contar_no_leidas(con, "u1") == 0
    con.close()


def test_paginacion_de_bandeja_agrupada_no_duplica_conversaciones():
    from modulos.notificaciones.casos_uso.bandeja import GestorBandejaNotificaciones

    con = _conexion_notificaciones_chat()
    gestor = GestorBandejaNotificaciones(abrir_conexion=lambda: con)
    primera = gestor.listar_notificaciones({"google_id": "u1"}, False, limite=2)
    segunda = gestor.listar_notificaciones(
        {"google_id": "u1"}, False, primera["siguiente_cursor"], 2,
    )

    ids = [item["id"] for page in (primera, segunda) for item in page["notificaciones"]]
    chats = [
        (item.get("chat_tipo"), item.get("chat_conversacion_id"))
        for page in (primera, segunda) for item in page["notificaciones"]
        if item.get("chat_conversacion_id")
    ]
    assert len(ids) == 3
    assert len(ids) == len(set(ids))
    assert len(chats) == len(set(chats))
    assert primera["no_leidas"] == 2
    assert segunda["no_leidas"] == 2
    assert segunda["siguiente_cursor"] is None
    con.close()


def test_esquema_y_repo_evitan_dos_notificaciones_para_el_mismo_mensaje():
    con = _conexion_notificaciones_chat()
    bandeja.insertar(
        con,
        notificacion_id="duplicada",
        usuario_id="u1",
        tipo="mensaje",
        titulo="Nuevo mensaje",
        cuerpo="Texto duplicado",
        referencia_tipo="mensaje",
        referencia_id="m1",
        creado="2026-12-03T10:05:00Z",
    )
    total = con.execute(
        """SELECT COUNT(*) AS cantidad FROM notificaciones
           WHERE usuario_id = 'u1' AND referencia_tipo = 'mensaje'
             AND referencia_id = 'm1'"""
    ).fetchone()["cantidad"]
    assert total == 1
    con.close()


def test_migracion_versionada_consolida_duplicados_una_sola_vez():
    import sqlite3
    from modulos.notificaciones.persistencia.esquema import crear_tablas_notificaciones

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute("CREATE TABLE usuarios (google_id TEXT PRIMARY KEY)")
    con.execute("INSERT INTO usuarios VALUES ('u1')")
    con.execute(
        """CREATE TABLE notificaciones (
            id TEXT PRIMARY KEY,
            usuario_id TEXT NOT NULL,
            tipo TEXT NOT NULL,
            titulo TEXT NOT NULL,
            cuerpo TEXT NOT NULL,
            referencia_tipo TEXT NOT NULL,
            referencia_id TEXT NOT NULL,
            creado TEXT NOT NULL,
            leida INTEGER NOT NULL DEFAULT 0
        )"""
    )
    con.executemany(
        """INSERT INTO notificaciones
           (id, usuario_id, tipo, titulo, cuerpo, referencia_tipo, referencia_id, creado, leida)
           VALUES (?, 'u1', 'mensaje', 'Nuevo', 'Texto', 'mensaje', 'm1', ?, 0)""",
        [("n9", "2026-12-03T10:00:00Z"), ("n1", "2026-12-03T10:01:00Z")],
    )
    con.execute(
        """CREATE TABLE notificaciones_outbox (
            id TEXT PRIMARY KEY, usuario_id TEXT NOT NULL, titulo TEXT NOT NULL,
            cuerpo TEXT NOT NULL, datos TEXT NOT NULL DEFAULT '{}',
            estado TEXT NOT NULL DEFAULT 'pendiente', intentos INTEGER NOT NULL DEFAULT 0,
            disponible_en TEXT NOT NULL, reclamo_id TEXT, creada_en TEXT NOT NULL,
            procesada_en TEXT, ultimo_error TEXT
        )"""
    )
    con.executemany(
        """INSERT INTO notificaciones_outbox (id, usuario_id, titulo, cuerpo, datos, disponible_en, creada_en)
           VALUES (?, 'u1', 'Nuevo', 'Texto', '{}', '2026-12-03T10:00:00Z', '2026-12-03T10:00:00Z')""",
        [("n9",), ("n1",)],
    )

    crear_tablas_notificaciones(con)
    crear_tablas_notificaciones(con)

    filas = con.execute(
        """SELECT id FROM notificaciones
           WHERE usuario_id = 'u1' AND referencia_tipo = 'mensaje'
             AND referencia_id = 'm1'"""
    ).fetchall()
    migraciones = con.execute(
        "SELECT version FROM notificaciones_migraciones"
    ).fetchall()
    assert len(filas) == 1
    assert filas[0]["id"] == "n1"
    outbox = con.execute(
        "SELECT id FROM notificaciones_outbox ORDER BY id"
    ).fetchall()
    assert [fila["id"] for fila in outbox] == ["n1"]
    assert len(migraciones) == 1
    assert migraciones[0]["version"] == "20261203_001_unica_notificacion_chat"
    con.close()


def test_iterar_actividades_filtra_un_solo_usuario_y_ordena_sin_error():
    import sqlite3
    from modulos.notificaciones.persistencia.esquema import crear_tablas_notificaciones

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute("CREATE TABLE usuarios (google_id TEXT PRIMARY KEY)")
    con.execute("INSERT INTO usuarios VALUES ('u1')")
    con.execute("INSERT INTO usuarios VALUES ('u2')")
    crear_tablas_notificaciones(con)
    con.executemany(
        """INSERT INTO actividades_usuario
           (id, usuario_id, tipo, titulo, detalle, referencia_id, creado)
           VALUES (?, ?, 'mensaje', 'Actividad', '', NULL, ?)""",
        [
            ("a1", "u1", "2026-12-03T10:00:00Z"),
            ("a2", "u1", "2026-12-03T10:01:00Z"),
            ("a3", "u2", "2026-12-03T10:02:00Z"),
        ],
    )

    filas = list(bandeja.iterar_actividades(con, "u1", 50))

    assert [fila["id"] for fila in filas] == ["a2", "a1"]
    con.close()


def test_gestor_lista_actividades_personales_sin_fallar_por_paginacion():
    import sqlite3

    from modulos.notificaciones.casos_uso.bandeja import GestorBandejaNotificaciones
    from modulos.notificaciones.persistencia.esquema import crear_tablas_notificaciones

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute("CREATE TABLE usuarios (google_id TEXT PRIMARY KEY)")
    con.executemany(
        "INSERT INTO usuarios (google_id) VALUES (?)",
        [("u1",), ("u2",)],
    )
    crear_tablas_notificaciones(con)
    con.executemany(
        """INSERT INTO actividades_usuario
           (id, usuario_id, tipo, titulo, detalle, referencia_id, creado)
           VALUES (?, ?, 'reserva', ?, '', NULL, ?)""",
        [
            ("a1", "u1", "Primera actividad", "2026-12-03T10:00:00Z"),
            ("a2", "u1", "Segunda actividad", "2026-12-03T10:01:00Z"),
            ("a3", "u2", "Actividad ajena", "2026-12-03T10:02:00Z"),
        ],
    )
    gestor = GestorBandejaNotificaciones(abrir_conexion=lambda: con)

    respuesta = gestor.listar_actividades(100, {"google_id": "u1"})

    assert [actividad["id"] for actividad in respuesta["actividades"]] == ["a2", "a1"]
    assert respuesta["actividades"][0]["titulo"] == "Segunda actividad"
    con.close()


def test_esquema_notificaciones_crea_indice_compuesto_para_bandeja():
    import sqlite3
    from modulos.notificaciones.persistencia.esquema import crear_tablas_notificaciones

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute("CREATE TABLE usuarios (google_id TEXT PRIMARY KEY)")
    crear_tablas_notificaciones(con)
    crear_tablas_notificaciones(con)

    indices = {
        fila["name"] for fila in con.execute(
            "PRAGMA index_list(notificaciones)"
        )
    }
    assert "idx_notificaciones_usuario_orden" in indices
    assert "idx_notificaciones_chat_referencia_unica" in indices
    assert "idx_notificaciones_usuario_referencia" not in indices
    assert "idx_notificaciones_usuario_fecha" not in indices
    con.close()


def test_cursor_de_notificaciones_recupera_todo_el_historial_sin_repetir_registros():
    import sqlite3
    from modulos.notificaciones.casos_uso.bandeja import GestorBandejaNotificaciones
    from modulos.notificaciones.persistencia.esquema import crear_tablas_notificaciones

    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute("CREATE TABLE usuarios (google_id TEXT PRIMARY KEY, nombre TEXT)")
    con.executemany(
        "INSERT INTO usuarios (google_id, nombre) VALUES (?, ?)",
        [("u1", "Ana"), ("u2", "Conductor")],
    )
    crear_tablas_notificaciones(con)
    con.executescript("""
        CREATE TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY, pasajero_id TEXT, viaje_id TEXT,
            cantidad_asientos INTEGER
        );
        CREATE TABLE viajes (id TEXT PRIMARY KEY, conductor_id TEXT);
        CREATE TABLE mensajes (
            id TEXT PRIMARY KEY, conversacion_id TEXT, autor_id TEXT, contenido TEXT
        );
        CREATE TABLE mensajes_amigos (
            id TEXT PRIMARY KEY, conversacion_id TEXT, autor_id TEXT, contenido TEXT
        );
    """)
    con.execute("INSERT INTO viajes VALUES ('v1', 'u2')")
    con.execute("INSERT INTO solicitudes_reserva VALUES ('r1', 'u1', 'v1', 1)")
    filas = [
        ("n1", "2026-11-24T12:00:00+00:00", 0),
        ("n2", "2026-11-24T12:00:00+00:00", 1),
        ("n3", "2026-11-23T12:00:00+00:00", 0),
        ("n4", "2026-11-22T12:00:00+00:00", 1),
        ("n5", "2026-11-21T12:00:00+00:00", 0),
    ]
    for identificador, creado, leida in filas:
        con.execute(
            """INSERT INTO notificaciones
               (id, usuario_id, tipo, titulo, cuerpo, referencia_tipo,
                referencia_id, creado, leida)
               VALUES (?, 'u1', 'mensaje', 'Aviso', 'Detalle', 'viaje',
                       'v1', ?, ?)""",
            (identificador, creado, leida),
        )

    gestor = GestorBandejaNotificaciones(abrir_conexion=lambda: con)
    primera = gestor.listar_notificaciones({"google_id": "u1"}, False, limite=2)
    segunda = gestor.listar_notificaciones(
        {"google_id": "u1"}, False, primera["siguiente_cursor"], 2,
    )
    tercera = gestor.listar_notificaciones(
        {"google_id": "u1"}, False, segunda["siguiente_cursor"], 2,
    )

    ids = [
        notificacion["id"]
        for pagina in (primera, segunda, tercera)
        for notificacion in pagina["notificaciones"]
    ]
    assert ids == ["n2", "n1", "n3", "n4", "n5"]
    assert len(ids) == len(set(ids))
    assert primera["no_leidas"] == segunda["no_leidas"] == tercera["no_leidas"] == 3
    assert primera["siguiente_cursor"]
    assert segunda["siguiente_cursor"]
    assert tercera["siguiente_cursor"] is None
    con.close()


def test_cursor_de_notificaciones_rechaza_valores_manipulados():
    from modulos.notificaciones.paginacion import (
        ErrorCursorNotificaciones, leer_cursor_notificaciones,
    )

    for cursor in ("no-es-un-cursor", "!!!!", "eyJ2IjoyfQ", " " * 600):
        try:
            leer_cursor_notificaciones(cursor)
        except ErrorCursorNotificaciones:
            continue
        raise AssertionError("Se aceptó un cursor inválido.")
