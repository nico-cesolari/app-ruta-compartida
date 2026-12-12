# Archivo: backend/test_tickets_soporte_modular.py
"""Pruebas de los casos de uso y contratos de tickets de soporte."""
from __future__ import annotations

import sqlite3
import time
from contextlib import contextmanager

import jwt

from modulos.soporte import router_tickets
from modulos.soporte.modelos import TicketActualizacion, TicketNuevo
from modulos.soporte import servicio_tickets as servicio


ESQUEMA_TICKETS = """
CREATE TABLE usuarios (
    google_id TEXT, email TEXT, nombre TEXT
);
CREATE TABLE tickets_soporte (
    id TEXT PRIMARY KEY, usuario_id TEXT, nombre TEXT, email TEXT,
    tipo TEXT, asunto TEXT, descripcion TEXT, estado TEXT, prioridad TEXT,
    origen TEXT, notas_internas TEXT, creado TEXT, actualizado TEXT,
    respuesta_usuario TEXT NOT NULL DEFAULT '', motivo_estado TEXT NOT NULL DEFAULT ''
);
CREATE TABLE actividad_sistema (
    id TEXT PRIMARY KEY, usuario_id TEXT, metodo TEXT, ruta TEXT,
    accion TEXT, estado_http INTEGER, creado TEXT
);
CREATE TABLE historial_tickets_soporte (
    id TEXT PRIMARY KEY, ticket_id TEXT NOT NULL, estado_anterior TEXT,
    estado_nuevo TEXT NOT NULL, respuesta_usuario TEXT NOT NULL DEFAULT '',
    motivo_estado TEXT NOT NULL DEFAULT '', actor_id TEXT NOT NULL,
    actor_tipo TEXT NOT NULL, creado TEXT NOT NULL
);
INSERT INTO usuarios VALUES ('u1', 'ana@example.com', 'Ana Pérez');
"""


def _conexion(monkeypatch):
    con = sqlite3.connect(":memory:")
    _crear_esquema(con)
    _conectar_servicio(monkeypatch, con)
    return con


def _crear_esquema(con: sqlite3.Connection) -> None:
    con.row_factory = sqlite3.Row
    con.executescript(ESQUEMA_TICKETS)


def _conectar_servicio(monkeypatch, con: sqlite3.Connection) -> None:
    @contextmanager
    def abrir():
        try:
            yield con
            con.commit()
        except Exception:
            con.rollback()
            raise
    monkeypatch.setattr(servicio, "conexion", abrir)

    from modulos.identidad.casos_uso import sesiones
    monkeypatch.setattr(
        sesiones,
        "obtener_usuario_por_id",
        lambda usuario_id: {
            "google_id": "u1",
            "email": "ana@example.com",
            "nombre": "Ana Pérez",
            "token_version": 0,
            "foto": None,
        } if usuario_id == "u1" else None,
    )


def _token_movil(monkeypatch, *, expiracion: int | None = None) -> str:
    monkeypatch.setenv("JWT_SECRET", "secreto-tickets-pruebas")
    clave_k1 = "clave-k1-tickets-pruebas-separada-del-jwt-secret"
    monkeypatch.setenv("ACCESS_TOKEN_SIGNING_KEY_K1", clave_k1)
    ahora = int(time.time())
    return jwt.encode(
        {
            "sub": "u1",
            "role": "mobile_user",
            "tv": 0,
            "iat": ahora,
            "exp": ahora + 3600 if expiracion is None else expiracion,
        },
        clave_k1,
        algorithm="HS256",
        headers={"kid": "k1"},
    )


def _ticket() -> TicketNuevo:
    return TicketNuevo(
        nombre="Nombre alternativo", email="ANA@EXAMPLE.COM",
        tipo="reclamo", asunto="Problema al reservar",
        descripcion="No puedo confirmar la reserva desde la aplicación.",
    )


def test_crear_ticket_usa_la_cuenta_y_registra_actividad(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    resultado = servicio.crear_ticket(_ticket(), "Bearer " + _token_movil(monkeypatch))
    fila = con.execute("SELECT * FROM tickets_soporte").fetchone()
    actividad = con.execute("SELECT * FROM actividad_sistema").fetchone()
    historial = con.execute("SELECT * FROM historial_tickets_soporte").fetchone()
    assert resultado["estado"] == "nuevo" and resultado["id"].startswith("SP-")
    assert fila["usuario_id"] == "u1"
    assert fila["nombre"] == "Ana Pérez" and fila["email"] == "ana@example.com"
    assert actividad["metodo"] == "POST" and actividad["estado_http"] == 201
    assert historial["estado_nuevo"] == "nuevo" and historial["actor_tipo"] == "usuario"
    con.close()


def test_crear_ticket_rechaza_email_que_no_coincide_con_la_cuenta(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    body = _ticket().model_copy(update={"email": "otro@example.com"})
    try:
        servicio.crear_ticket(body, "Bearer " + _token_movil(monkeypatch))
        raise AssertionError("Debía rechazar el correo distinto.")
    except servicio.ErrorTicket as error:
        assert error.codigo == 403
    assert con.execute("SELECT COUNT(*) FROM tickets_soporte").fetchone()[0] == 0
    con.close()


def test_crear_ticket_rechaza_sesion_de_administrador(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    _token_movil(monkeypatch)
    token = jwt.encode(
        {"sub": "admin", "role": "dashboard_admin"},
        "secreto-tickets-pruebas", algorithm="HS256",
    )
    try:
        servicio.crear_ticket(_ticket(), "Bearer " + token)
        raise AssertionError("No debe aceptar sesiones del dashboard.")
    except servicio.ErrorTicket as error:
        assert error.codigo == 403
    con.close()


def _crear_ticket_de_prueba(con) -> str:
    con.execute(
        """INSERT INTO tickets_soporte
           (id, usuario_id, nombre, email, tipo, asunto, descripcion, estado,
            prioridad, origen, notas_internas, creado, actualizado)
           VALUES ('SP-TEST0001', 'u1', 'Ana', 'ana@example.com', 'reclamo',
                   'Reserva bloqueada', 'No puedo reservar el viaje', 'nuevo',
                   'normal', 'mobile', '', '2026-11-01', '2026-11-01')"""
    )
    con.commit()
    return "SP-TEST0001"


def test_listar_filtra_y_actualizar_audita_cambios_admin(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    ticket_id = _crear_ticket_de_prueba(con)
    monkeypatch.setattr(servicio, "_autorizar_admin", lambda token: {"sub": "admin"})

    lista = servicio.listar_tickets("todos", "reserva", 50, 0, "token-admin")
    actualizado = servicio.actualizar_ticket(
        ticket_id,
        TicketActualizacion(estado="en_revision", prioridad="alta", notas_internas="Contactar"),
        "token-admin",
    )
    auditoria = con.execute(
        "SELECT accion FROM actividad_sistema WHERE metodo = 'PATCH'"
    ).fetchone()
    assert lista["total"] == 1 and lista["tickets"][0]["id"] == ticket_id
    assert actualizado["estado"] == "en_revision"
    assert actualizado["prioridad"] == "alta" and actualizado["notas_internas"] == "Contactar"
    assert "estado: nuevo" in auditoria["accion"] and "prioridad: normal" in auditoria["accion"]
    con.close()



def test_listar_reclamos_devuelve_resumen_de_seguridad(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    _crear_ticket_de_prueba(con)
    con.execute(
        """INSERT INTO tickets_soporte
           (id, usuario_id, nombre, email, tipo, asunto, descripcion, estado,
            prioridad, origen, notas_internas, creado, actualizado)
           VALUES ('SP-SEC0001', 'u1', 'Ana', 'ana@example.com', 'seguridad',
                   'Incidente reportado', 'Necesito asistencia', 'en_revision',
                   'urgente', 'mobile', '', '2026-11-02', '2026-11-02')"""
    )
    con.commit()
    monkeypatch.setattr(servicio, "_autorizar_admin", lambda token: {"sub": "admin"})

    resultado = servicio.listar_tickets("todos", "", 50, 0, "token-admin")

    assert resultado["total"] == 2
    assert resultado["resumen"]["total"] == 2
    assert resultado["resumen"]["abiertos"] == 2
    assert resultado["resumen"]["seguridad_abiertos"] == 1
    assert resultado["resumen"]["prioridad_alta_abiertos"] == 1
    con.close()


def test_listar_tickets_abiertos_coincide_con_resumen_y_prioriza(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    _crear_ticket_de_prueba(con)
    con.execute(
        """INSERT INTO tickets_soporte
           (id, usuario_id, nombre, email, tipo, asunto, descripcion, estado,
            prioridad, origen, notas_internas, creado, actualizado)
           VALUES ('SP-URG00001', 'u1', 'Ana', 'ana@example.com', 'seguridad',
                   'Caso urgente', 'Necesita atención', 'en_revision',
                   'urgente', 'mobile', '', '2026-11-05', '2026-11-05')"""
    )
    con.execute(
        """INSERT INTO tickets_soporte
           (id, usuario_id, nombre, email, tipo, asunto, descripcion, estado,
            prioridad, origen, notas_internas, creado, actualizado)
           VALUES ('SP-RES00001', 'u1', 'Ana', 'ana@example.com', 'reclamo',
                   'Ya resuelto', 'No debe aparecer en abiertos', 'resuelto',
                   'urgente', 'mobile', '', '2026-10-30', '2026-11-01')"""
    )
    con.execute(
        """INSERT INTO tickets_soporte
           (id, usuario_id, nombre, email, tipo, asunto, descripcion, estado,
            prioridad, origen, notas_internas, creado, actualizado)
           VALUES ('SP-NOR00001', 'u1', 'Ana', 'ana@example.com', 'reclamo',
                   'Caso no resuelto', 'No está en la cola activa', 'no_resuelto',
                   'alta', 'mobile', '', '2026-10-29', '2026-11-01')"""
    )
    con.commit()
    monkeypatch.setattr(servicio, "_autorizar_admin", lambda token: {"sub": "admin"})

    resultado = servicio.listar_tickets(
        "abiertos", "", 50, 0, "token-admin",
    )

    assert resultado["total"] == 2
    assert [ticket["id"] for ticket in resultado["tickets"]] == [
        "SP-URG00001", "SP-TEST0001",
    ]
    assert resultado["resumen"]["abiertos"] == resultado["total"]
    con.close()


def test_actualizar_ticket_rechaza_sin_cambios_y_ticket_inexistente(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    monkeypatch.setattr(servicio, "_autorizar_admin", lambda token: {"sub": "admin"})
    try:
        servicio.actualizar_ticket("SP-TEST0001", TicketActualizacion(), "token-admin")
        raise AssertionError("Debe exigir al menos un cambio.")
    except servicio.ErrorTicket as error:
        assert error.codigo == 422
    try:
        servicio.actualizar_ticket(
            "SP-NOEXISTE", TicketActualizacion(estado="cerrado"), "token-admin"
        )
        raise AssertionError("Debe responder que el ticket no existe.")
    except servicio.ErrorTicket as error:
        assert error.codigo == 404
    con.close()


def test_router_y_fachada_conservan_nombres_de_handlers() -> None:
    assert router_tickets.crear_ticket.__name__ == "crear_ticket"
    assert router_tickets.listar_tickets.__name__ == "listar_tickets"
    assert router_tickets.actualizar_ticket.__name__ == "actualizar_ticket"
    import soporte
    assert soporte.crear_ticket is router_tickets.crear_ticket
    assert soporte.listar_tickets is router_tickets.listar_tickets
    assert soporte.actualizar_ticket is router_tickets.actualizar_ticket



def test_api_publica_compone_tickets_y_areas_del_panel() -> None:
    from modulos.soporte.api import router

    contratos = {
        (ruta.path, metodo)
        for ruta in router.routes
        for metodo in getattr(ruta, "methods", set())
    }
    assert ("/mobile/soporte/tickets", "POST") in contratos
    assert ("/mobile/soporte/mis-tickets", "GET") in contratos
    assert ("/mobile/soporte/tickets/admin", "GET") in contratos
    assert ("/mobile/soporte/tickets/admin/{ticket_id}", "PATCH") in contratos
    assert ("/mobile/soporte/admin/overview", "GET") in contratos
    assert ("/mobile/soporte/admin/usuarios", "GET") in contratos
    assert ("/mobile/soporte/admin/reportes", "GET") in contratos
    assert ("/mobile/soporte/admin/conductores-seguridad", "GET") in contratos
    assert ("/mobile/soporte/admin/actividad", "GET") in contratos
    assert ("/mobile/soporte/admin/paquetes", "GET") in contratos


def test_usuario_consulta_solo_sus_tickets_y_su_historial(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    ticket_id = _crear_ticket_de_prueba(con)
    con.execute(
        """INSERT INTO historial_tickets_soporte
           VALUES ('h1', ?, 'nuevo', 'en_revision', '', '', 'admin', 'administracion', '2026-11-02')""",
        (ticket_id,),
    )
    con.commit()
    resultado = servicio.listar_mis_tickets("Bearer " + _token_movil(monkeypatch))
    assert resultado["total"] == 1
    ticket = resultado["tickets"][0]
    assert ticket["id"] == ticket_id
    assert ticket["historial"][0]["estado_nuevo"] == "en_revision"
    assert "notas_internas" not in ticket and "email" not in ticket
    con.close()


def test_actualizar_mejora_exige_motivo_al_rechazar_y_guarda_historial(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    con.execute(
        """INSERT INTO tickets_soporte
           (id, usuario_id, nombre, email, tipo, asunto, descripcion, estado,
            prioridad, origen, notas_internas, creado, actualizado)
           VALUES ('SP-MEJORA01', 'u1', 'Ana', 'ana@example.com', 'mejora',
                   'Agregar filtros', 'Me gustaría filtrar por equipaje.', 'en_revision',
                   'normal', 'mobile', '', '2026-11-01', '2026-11-01')"""
    )
    con.commit()
    monkeypatch.setattr(servicio, "_autorizar_admin", lambda token: {"sub": "admin"})
    try:
        servicio.actualizar_ticket(
            "SP-MEJORA01", TicketActualizacion(estado="rechazada"), "token-admin"
        )
        raise AssertionError("Debe exigir el motivo del rechazo.")
    except servicio.ErrorTicket as error:
        assert error.codigo == 422

    actualizado = servicio.actualizar_ticket(
        "SP-MEJORA01",
        TicketActualizacion(
            estado="rechazada", motivo_estado="No es viable en esta etapa.",
            respuesta_usuario="Gracias por la sugerencia. Por ahora no podremos incorporarla.",
        ),
        "token-admin",
    )
    historial = con.execute(
        "SELECT * FROM historial_tickets_soporte WHERE ticket_id = 'SP-MEJORA01'"
    ).fetchall()
    assert actualizado["estado"] == "rechazada"
    assert len(historial) == 1
    assert historial[0]["actor_tipo"] == "administracion"
    assert historial[0]["motivo_estado"] == "No es viable en esta etapa."
    con.close()


def test_reclamo_no_resuelto_exige_motivo(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    ticket_id = _crear_ticket_de_prueba(con)
    monkeypatch.setattr(servicio, "_autorizar_admin", lambda token: {"sub": "admin"})
    try:
        servicio.actualizar_ticket(
            ticket_id, TicketActualizacion(estado="no_resuelto"), "token-admin"
        )
        raise AssertionError("Debe exigir el motivo.")
    except servicio.ErrorTicket as error:
        assert error.codigo == 422
    con.close()


def test_cambio_publico_notifica_en_la_misma_transaccion(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    ticket_id = _crear_ticket_de_prueba(con)
    monkeypatch.setattr(servicio, "_autorizar_admin", lambda token: {"sub": "admin"})
    avisos = []
    monkeypatch.setattr(
        servicio, "notificar_usuario",
        lambda *args, **kwargs: avisos.append((args, kwargs)),
    )

    actualizado = servicio.actualizar_ticket(
        ticket_id,
        TicketActualizacion(
            estado="resuelto",
            respuesta_usuario="Ya corregimos el problema de tu reserva.",
        ),
        "token-admin",
    )

    assert actualizado["estado"] == "resuelto"
    assert len(avisos) == 1
    args, kwargs = avisos[0]
    assert args[1] == "u1"
    assert args[2] == "soporte_actualizacion"
    assert args[4] == "Ya corregimos el problema de tu reserva."
    assert args[6] == ticket_id
    assert kwargs["creado"] == actualizado["actualizado"]
    con.close()


def test_cambio_solo_interno_no_notifica_al_usuario(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    ticket_id = _crear_ticket_de_prueba(con)
    monkeypatch.setattr(servicio, "_autorizar_admin", lambda token: {"sub": "admin"})
    avisos = []
    monkeypatch.setattr(
        servicio, "notificar_usuario",
        lambda *args, **kwargs: avisos.append(args),
    )

    servicio.actualizar_ticket(
        ticket_id, TicketActualizacion(notas_internas="Revisar con operaciones."),
        "token-admin",
    )

    assert avisos == []
    con.close()


def test_actualizacion_rechaza_estado_nulo(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    monkeypatch.setattr(servicio, "_autorizar_admin", lambda token: {"sub": "admin"})
    try:
        servicio.actualizar_ticket(
            "SP-TEST0001", TicketActualizacion.model_validate({"estado": None}),
            "token-admin",
        )
        raise AssertionError("No debe aceptar estado nulo.")
    except servicio.ErrorTicket as error:
        assert error.codigo == 422
    con.close()


def test_transiciones_de_reclamos_impiden_cerrar_un_caso_nuevo() -> None:
    try:
        servicio._validar_transicion("reclamo", "nuevo", "cerrado")
        raise AssertionError("No debe permitir cerrar un reclamo sin gestionarlo.")
    except servicio.ErrorTicket as error:
        assert error.codigo == 409


def test_transiciones_permiten_reabrir_un_reclamo_resuelto() -> None:
    servicio._validar_transicion("reclamo", "resuelto", "en_revision")


def test_mejora_no_puede_marcarse_implementada_sin_desarrollo() -> None:
    try:
        servicio._validar_transicion("mejora", "aprobada", "implementada")
        raise AssertionError("Debe pasar por en_desarrollo.")
    except servicio.ErrorTicket as error:
        assert error.codigo == 409


def test_politicas_de_tickets_son_independientes_del_servicio() -> None:
    from modulos.soporte.politicas_tickets import (
        estado_permitido, transicion_permitida,
    )

    assert estado_permitido("reclamo", "resuelto")
    assert not estado_permitido("reclamo", "implementada")
    assert transicion_permitida("mejora", "aprobada", "en_desarrollo")
    assert not transicion_permitida("mejora", "aprobada", "implementada")


def test_presentador_publico_no_expone_campos_privados() -> None:
    from modulos.soporte.presentadores import presentar_ticket_usuario

    fila = {
        "id": "SP-PRIVADO01", "usuario_id": "u1", "email": "privado@example.com",
        "nombre": "Ana", "tipo": "reclamo", "asunto": "Consulta",
        "descripcion": "Detalle", "estado": "nuevo", "prioridad": "normal",
        "notas_internas": "Solo administración", "respuesta_usuario": "",
        "motivo_estado": "", "creado": "2026-11-01", "actualizado": "2026-11-01",
    }
    resultado = presentar_ticket_usuario(fila)

    assert resultado["id"] == "SP-PRIVADO01"
    assert "email" not in resultado
    assert "usuario_id" not in resultado
    assert "notas_internas" not in resultado


def test_crear_ticket_desde_web_conserva_origen_en_bandeja_admin(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    body = _ticket().model_copy(update={"origen": "web"})
    resultado = servicio.crear_ticket(body, "Bearer " + _token_movil(monkeypatch))
    ticket = con.execute(
        "SELECT origen FROM tickets_soporte WHERE id = ?", (resultado["id"],)
    ).fetchone()
    actividad = con.execute(
        "SELECT accion FROM actividad_sistema WHERE estado_http = 201"
    ).fetchone()
    assert ticket["origen"] == "web"
    assert "desde la web" in actividad["accion"]
    con.close()

def test_actualizacion_administrativa_bloquea_el_ticket_antes_de_leerlo() -> None:
    from contextlib import contextmanager

    eventos = []
    ticket = {
        "id": "SP-LOCK0001", "usuario_id": "u1", "tipo": "reclamo",
        "estado": "nuevo", "prioridad": "normal", "asunto": "Reserva",
        "respuesta_usuario": "", "motivo_estado": "", "notas_internas": "",
        "actualizado": "2026-11-24T10:00:00+00:00",
    }

    class RepositorioInstrumentado:
        def obtener_estado_ticket(self, con, ticket_id):
            eventos.append("leer_estado")
            return {"id": ticket_id, "estado": ticket["estado"], "prioridad": ticket["prioridad"]}

        def obtener_ticket(self, con, ticket_id):
            eventos.append("leer_ticket")
            return dict(ticket)

        def actualizar_ticket(self, con, ticket_id, cambios, actualizado):
            eventos.append("actualizar")
            ticket.update(cambios)
            ticket["actualizado"] = actualizado

        def insertar_historial_ticket(self, con, evento):
            eventos.append("guardar_historial")

    @contextmanager
    def abrir():
        yield object()

    gestor = servicio.GestorTickets(
        abrir_conexion=abrir,
        repositorio_tickets=RepositorioInstrumentado(),
        autorizar_admin=lambda _token: {"sub": "admin-1"},
        registrar_actividad=lambda *_args: eventos.append("auditar"),
        notificar_usuario=lambda *_args, **_kwargs: eventos.append("notificar"),
        reloj=lambda: (eventos.append("reloj") or "2026-11-24T10:01:00+00:00"),
        generar_id=lambda: "evento-1",
        presentar=lambda fila: dict(fila),
        bloquear=lambda _con, recurso: eventos.append(("bloquear", recurso)),
    )

    resultado = gestor.actualizar(
        "SP-LOCK0001", TicketActualizacion(estado="en_revision"), "token-admin"
    )

    assert resultado["estado"] == "en_revision"
    assert eventos[0] == ("bloquear", "ticket:SP-LOCK0001")
    assert eventos[1] == "reloj"
    assert eventos[2:4] == ["leer_estado", "leer_ticket"]
    assert eventos.index("actualizar") < eventos.index("guardar_historial")
    assert eventos.index("guardar_historial") < eventos.index("auditar")


def test_crear_ticket_rechaza_jwt_k1_vencido_con_error_de_sesion(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    token = _token_movil(monkeypatch, expiracion=1)
    try:
        servicio.crear_ticket(_ticket(), "Bearer " + token)
        raise AssertionError("Debe rechazar un access token vencido.")
    except servicio.ErrorTicket as error:
        assert error.codigo == 401
        assert "venció" in error.mensaje.lower()
    assert con.execute("SELECT COUNT(*) FROM tickets_soporte").fetchone()[0] == 0
    con.close()


def test_crear_ticket_rechaza_token_version_revocada(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    _token_movil(monkeypatch)
    from modulos.identidad.casos_uso import sesiones

    monkeypatch.setattr(
        sesiones,
        "obtener_usuario_por_id",
        lambda _usuario_id: {
            "google_id": "u1",
            "email": "ana@example.com",
            "nombre": "Ana Pérez",
            "token_version": 1,
            "foto": None,
        },
    )
    try:
        servicio.crear_ticket(_ticket(), "Bearer " + _token_movil(monkeypatch))
        raise AssertionError("Debe rechazar una sesión emitida antes de la revocación.")
    except servicio.ErrorTicket as error:
        assert error.codigo == 401
        assert "cerrada" in error.mensaje.lower()
    assert con.execute("SELECT COUNT(*) FROM tickets_soporte").fetchone()[0] == 0
    con.close()


def test_ticket_persiste_correo_legible_de_una_cuenta_cifrada(monkeypatch) -> None:
    con = _conexion(monkeypatch)
    token = _token_movil(monkeypatch)
    monkeypatch.setenv(
        "JWT_SECRET",
        "secreto-largo-de-pruebas-no-produccion-0123456789-abcdef",
    )
    monkeypatch.setenv("EMAIL_ENCRYPTION_KEY_K1", "clave-cifrado-tickets-k1")  # gitleaks:allow
    monkeypatch.setenv("EMAIL_LOOKUP_KEY_K1", "clave-indice-tickets-k1")  # gitleaks:allow

    from modulos.identidad.cifrado_correo import correo_cifrado

    email_cifrado = correo_cifrado("ana@example.com")
    assert email_cifrado.startswith("enc:v2:k1:")
    con.execute(
        "UPDATE usuarios SET email = ? WHERE google_id = 'u1'",
        (email_cifrado,),
    )
    con.commit()

    resultado = servicio.crear_ticket(_ticket(), "Bearer " + token)

    ticket = con.execute(
        "SELECT email FROM tickets_soporte WHERE id = ?",
        (resultado["id"],),
    ).fetchone()
    assert ticket["email"] == "ana@example.com"
    assert con.execute(
        "SELECT email FROM usuarios WHERE google_id = 'u1'"
    ).fetchone()["email"] == email_cifrado
    con.close()
