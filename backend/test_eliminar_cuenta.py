# Archivo: backend/test_eliminar_cuenta.py
# Responsabilidad: Verifica el comportamiento de «test eliminar cuenta».
# Diseño de sistemas: Test Pyramid / Arrange-Act-Assert.
# Principio SOLID: SRP: un comportamiento observable por prueba.
# @ruta-compartida-doc:v1:start
# @ruta-compartida-doc:v1:end
"""Prueba aislada de la eliminación de cuenta y la integridad de los viajes ajenos.

Ejecutar desde backend: python test_eliminar_cuenta.py
"""
from __future__ import annotations

import os
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

# La app debe inicializarse sobre una base efímera, sin tocar ninguna base real.
_temporal = tempfile.TemporaryDirectory(prefix="ruta-eliminar-cuenta-")
os.environ["DB_PATH"] = os.path.join(_temporal.name, "test.db")
os.environ["DATABASE_URL"] = ""
os.environ["SUPABASE_DB_URL"] = ""
os.environ["APP_ENV"] = "test"
os.environ["PRIVATE_MEDIA_LOCAL_DIR"] = os.path.join(_temporal.name, "media")
os.environ["CHAT_MEDIA_LOCAL_DIR"] = os.environ["PRIVATE_MEDIA_LOCAL_DIR"]
os.environ.setdefault("GOOGLE_CLIENT_ID", "test-client-id")
os.environ.setdefault("JWT_SECRET", "test-only-jwt-secret-not-for-production-0123456789-abcdef")

from fastapi.testclient import TestClient  # noqa: E402

import db  # noqa: E402
import main  # noqa: E402
import chat_media  # noqa: E402
from modulos.soporte.persistencia.esquema import crear_esquema_admin  # noqa: E402
from modulos.observabilidad.esquema import crear_esquema_solicitudes_http  # noqa: E402
from modulos.identidad.servicios import crear_token_propio  # noqa: E402

# La inicialización ahora pertenece al ciclo de vida de la aplicación.
# Este test crea usuarios antes de abrir TestClient, por eso prepara aquí
# explícitamente su SQLite temporal y descartable.
db.inicializar()
with db.conexion() as _conexion:
    crear_esquema_admin(_conexion)
    crear_esquema_solicitudes_http(_conexion)


def _crear_viaje(
    viaje_id: str,
    conductor_id: str,
    creado: str,
    salida: str,
    *,
    origen_tipo: str = "lugar",
    origen: str = "Villa María, Córdoba",
    origen_evento_id: str | None = None,
) -> None:
    with db.conexion() as con:
        con.execute(
            """INSERT INTO viajes (
                id, conductor_id, fecha_salida, fecha_salida_local,
                origen_tipo, origen, origen_evento_id,
                destino_tipo, destino, destino_evento_id,
                asientos_totales, asientos_disponibles, precio_por_asiento,
                descripcion, acepta_paquetes, estado, creado
            ) VALUES (
                ?, ?, ?, ?, ?, ?, ?, 'lugar', 'Leones, Córdoba', NULL,
                3, 3, 1200, '', 0, 'publicado', ?
            )""",
            (
                viaje_id, conductor_id, salida, salida[:10],
                origen_tipo, origen, origen_evento_id, creado,
            ),
        )


def test_eliminar_cuenta_borra_datos_y_conserva_viajes_ajenos() -> None:
    objetivo = {
        "google_id": "cuenta-que-se-elimina",
        "email": "eliminar-cuenta@example.com",
        "nombre": "Cuenta de prueba",
        "foto": "identidad/cuenta-que-se-elimina/perfil/avatar.jpg",
    }
    tercero = {
        "google_id": "cuenta-que-se-conserva",
        "email": "conservar-cuenta@example.com",
        "nombre": "Otra persona",
        "foto": None,
    }
    otra_cuenta = {
        "google_id": "cuenta-sin-relacion-con-el-borrado",
        "email": "otra-cuenta@example.com",
        "nombre": "Cuenta independiente",
        "foto": None,
    }
    db.guardar_usuario(objetivo)
    db.guardar_usuario(tercero)
    db.guardar_usuario(otra_cuenta)

    ahora = datetime.now(timezone.utc)
    creado = ahora.isoformat()
    salida = (ahora + timedelta(days=2)).isoformat()
    with db.conexion() as con:
        con.execute(
            """INSERT INTO eventos
               (id, creador_id, nombre, ubicacion, fecha_inicio, descripcion, creado)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            ("evento-de-cuenta-a-borrar", objetivo["google_id"], "Evento personal",
             "Villa María, Córdoba", salida[:10], "", creado),
        )
        con.execute(
            """INSERT INTO metodos_pago
               (id, usuario_id, tipo, titular, ultimos4, marca, principal, creado, finalidad)
               VALUES (?, ?, 'tarjeta', 'CUENTA DE PRUEBA', '4242', 'Visa', 1, ?, 'pago')""",
            ("pago-a-borrar", objetivo["google_id"], int(ahora.timestamp())),
        )
        con.execute(
            """INSERT INTO solicitudes_viaje
               (id, pasajero_id, origen, destino, fecha_salida, estado, creado)
               VALUES (?, ?, 'Leones, Córdoba', 'Villa María, Córdoba', ?, 'activa', ?)""",
            ("solicitud-publicada-a-borrar", objetivo["google_id"], salida, creado),
        )

        con.execute(
            """INSERT INTO perfiles_conductor
               (usuario_id, marca_modelo, anio, patente, color, foto_vehiculo, creado, actualizado)
               VALUES (?, 'Toyota Corolla', 2022, 'AA123BB', 'Blanco', ?, ?, ?)""",
            (
                objetivo["google_id"],
                "identidad/cuenta-que-se-elimina/vehiculo/auto.jpg",
                creado,
                creado,
            ),
        )
        con.execute(
            """INSERT INTO vehiculos_conductor
               (id, usuario_id, marca_modelo, tipo_vehiculo, anio, patente,
                color, foto_vehiculo, estado, es_principal, creado, actualizado)
               VALUES (?, ?, ?, 'auto', 2023, ?, 'Gris', ?, 'activo', 0, ?, ?)""",
            (
                "vehiculo-adicional",
                objetivo["google_id"],
                "Ford Focus",
                "AB123CD",
                "identidad/cuenta-que-se-elimina/vehiculo/ford.jpg",
                creado,
                creado,
            ),
        )
        con.execute(
            """INSERT INTO licencias_conducir
               (usuario_id, imagen, estado, vencimiento, motivo, validada_en,
                consentimiento_analisis_ia, consentimiento_analisis_ia_en,
                consentimiento_analisis_ia_version)
               VALUES (?, ?, 'validada', '2027-12-31', '', ?, 1, ?, 'licencia-openai-v1')""",
            (
                objetivo["google_id"],
                "identidad/cuenta-que-se-elimina/licencia/licencia.jpg",
                creado,
                creado,
            ),
        )

    with db.conexion() as con:
        con.execute(
            """INSERT INTO actividades_usuario
               (id, usuario_id, tipo, titulo, detalle, referencia_id, creado)
               VALUES (?, ?, 'viaje_publicado', 'Actividad privada',
                       'Detalle personal de prueba', ?, ?)""",
            ("actividad-privada-a-borrar", objetivo["google_id"],
             "viaje-propio-a-borrar", creado),
        )
        con.execute(
            """INSERT INTO solicitudes_idempotencia
               (usuario_id, clave_hash, huella_solicitud, solicitud_id, creado)
               VALUES (?, ?, ?, ?, ?)""",
            (objetivo["google_id"], "a" * 64, "b" * 64,
             "solicitud-publicada-a-borrar", creado),
        )

    # Los objetos existen en Storage y se referencian desde mensajes de ambos tipos de chat.
    rutas_media = {
        "viajes/chat-de-viaje-propio/foto.jpg": b"imagen-de-prueba",
        "viajes/chat-de-viaje-propio/foto_mini.jpg": b"miniatura-de-prueba",
        "amigos/chat-amigos-a-borrar/documento.pdf": b"documento-de-prueba",
        "amigos/chat-amigos-ajeno/documento.pdf": b"documento-ajeno",
        "identidad/cuenta-que-se-elimina/perfil/avatar.jpg": b"avatar-de-prueba",
        "identidad/cuenta-que-se-elimina/vehiculo/auto.jpg": b"vehiculo-de-prueba",
        "identidad/cuenta-que-se-elimina/vehiculo/auto-historico.jpg": b"foto-historica-de-viaje",
        "identidad/cuenta-que-se-elimina/vehiculo/ford.jpg": b"segundo-vehiculo-de-prueba",
        "identidad/cuenta-que-se-elimina/licencia/licencia.jpg": b"licencia-de-prueba",
    }
    for ruta, contenido in rutas_media.items():
        mime = "application/pdf" if ruta.endswith(".pdf") else "image/jpeg"
        chat_media.subir_objeto_privado(ruta, contenido, mime)
    contenido_adjunto_viaje = chat_media.serializar_adjunto(
        "image",
        [{
            "objeto": "viajes/chat-de-viaje-propio/foto.jpg",
            "miniatura": "viajes/chat-de-viaje-propio/foto_mini.jpg",
            "nombre": "foto.jpg",
            "bytes": 17,
            "mime": "image/jpeg",
        }],
    )
    contenido_adjunto_amigos = chat_media.serializar_adjunto(
        "file",
        [{
            "objeto": "amigos/chat-amigos-a-borrar/documento.pdf",
            "nombre": "documento.pdf",
            "bytes": 20,
            "mime": "application/pdf",
        }],
    )
    contenido_adjunto_ajeno = chat_media.serializar_adjunto(
        "file",
        [{
            "objeto": "amigos/chat-amigos-ajeno/documento.pdf",
            "nombre": "documento.pdf",
            "bytes": 13,
            "mime": "application/pdf",
        }],
    )

    # El viaje propio y su solicitud deben desaparecer con la cuenta.
    _crear_viaje("viaje-propio-a-borrar", objetivo["google_id"], creado, salida)
    with db.conexion() as con:
        # La baja solo se permite después de cancelar o finalizar los viajes activos.
        con.execute(
            "UPDATE viajes SET estado = 'cancelado' WHERE id = ?",
            ("viaje-propio-a-borrar",),
        )
        con.execute(
            """UPDATE viajes SET vehiculo_id = ?,
                   vehiculo_marca_modelo_snapshot = ?,
                   vehiculo_anio_snapshot = ?,
                   vehiculo_patente_snapshot = ?,
                   vehiculo_color_snapshot = ?,
                   vehiculo_foto_snapshot = ?,
                   vehiculo_version_snapshot = ?
               WHERE id = ?""",
            (
                "vehiculo-adicional", "Ford Focus", 2023, "AB123CD", "Gris",
                "identidad/cuenta-que-se-elimina/vehiculo/auto-historico.jpg",
                "Titanium", "viaje-propio-a-borrar",
            ),
        )
        con.execute(
            """INSERT INTO solicitudes_reserva
               (id, viaje_id, pasajero_id, cantidad_asientos, estado, creado, actualizado)
               VALUES (?, ?, ?, 1, 'pendiente', ?, ?)""",
            ("reserva-sobre-viaje-propio", "viaje-propio-a-borrar", tercero["google_id"], creado, creado),
        )
        con.execute(
            """INSERT INTO paradas_viaje
               (id, viaje_id, conductor_id, orden, nombre, estado, creado, actualizado)
               VALUES (?, ?, ?, 1, 'Parada de prueba', 'pendiente', ?, ?)""",
            ("parada-viaje-a-borrar", "viaje-propio-a-borrar",
             objetivo["google_id"], creado, creado),
        )
        con.execute(
            """INSERT INTO conversaciones
               (id, viaje_id, pasajero_id, conductor_id, creada)
               VALUES (?, ?, ?, ?, ?)""",
            ("chat-de-viaje-propio", "viaje-propio-a-borrar", tercero["google_id"], objetivo["google_id"], creado),
        )
        con.execute(
            """INSERT INTO mensajes
               (id, conversacion_id, autor_id, contenido, creado)
               VALUES (?, ?, ?, ?, ?)""",
            ("mensaje-de-viaje-propio", "chat-de-viaje-propio", tercero["google_id"], contenido_adjunto_viaje, creado),
        )
        # Conversación entre el usuario eliminado y el tercero: sus adjuntos también se purgan.
        participantes = sorted((objetivo["google_id"], tercero["google_id"]))
        con.execute(
            """INSERT INTO conversaciones_amigos (id, usuario_1_id, usuario_2_id, creada)
               VALUES (?, ?, ?, ?)""",
            ("chat-amigos-a-borrar", participantes[0], participantes[1], creado),
        )
        con.execute(
            """INSERT INTO mensajes_amigos (id, conversacion_id, autor_id, contenido, creado)
               VALUES (?, ?, ?, ?, ?)""",
            ("mensaje-amigos-a-borrar", "chat-amigos-a-borrar",
             tercero["google_id"], contenido_adjunto_amigos, creado),
        )

        # Otra conversación y sus archivos deben permanecer intactos.
        participantes_ajenos = sorted((tercero["google_id"], otra_cuenta["google_id"]))
        con.execute(
            """INSERT INTO conversaciones_amigos (id, usuario_1_id, usuario_2_id, creada)
               VALUES (?, ?, ?, ?)""",
            ("chat-amigos-ajeno", participantes_ajenos[0], participantes_ajenos[1], creado),
        )
        con.execute(
            """INSERT INTO mensajes_amigos (id, conversacion_id, autor_id, contenido, creado)
               VALUES (?, ?, ?, ?, ?)""",
            ("mensaje-amigos-ajeno", "chat-amigos-ajeno",
             tercero["google_id"], contenido_adjunto_ajeno, creado),
        )

        # Este reporte antes bloqueaba el DELETE de usuarios por su clave foránea.
        con.execute(
            """INSERT INTO reportes_mensajes
               (id, reportador_id, chat_tipo, conversacion_id, mensaje_id, motivo, creado)
               VALUES (?, ?, 'viaje', ?, ?, 'spam', ?)""",
            ("reporte-a-borrar", objetivo["google_id"], "chat-de-viaje-propio", "mensaje-de-viaje-propio", creado),
        )
        con.execute(
            """INSERT INTO sesiones_ubicacion_chat
               (id, chat_tipo, conversacion_id, sender_id, destinatario_id,
                started_at, expires_at, status, created_at)
               VALUES (?, 'viaje', ?, ?, ?, ?, ?, 'active', ?)""",
            ("sesion-ubicacion-a-borrar", "chat-de-viaje-propio",
             objetivo["google_id"], tercero["google_id"], creado, salida, creado),
        )
        con.execute(
            """INSERT INTO ubicaciones_chat_mensajes
               (id, chat_tipo, conversacion_id, autor_id, tipo, contenido, creado)
               VALUES (?, 'viaje', ?, ?, 'location', ?, ?)""",
            ("ubicacion-mensaje-a-borrar", "chat-de-viaje-propio",
             objetivo["google_id"], "__RUTA_CHAT_LOCATION_V1__:test", creado),
        )
        con.execute(
            """INSERT INTO notificaciones
               (id, usuario_id, tipo, titulo, cuerpo, referencia_tipo, referencia_id, creado)
               VALUES (?, ?, 'mensaje', 'Ubicación', 'Ubicación compartida', 'ubicacion_chat', ?, ?)""",
            ("notificacion-sesion-a-borrar", tercero["google_id"], "sesion-ubicacion-a-borrar", creado),
        )
        con.execute(
            """INSERT INTO notificaciones
               (id, usuario_id, tipo, titulo, cuerpo, referencia_tipo, referencia_id, creado)
               VALUES (?, ?, 'mensaje', 'Ubicación', 'Punto compartido', 'ubicacion_chat', ?, ?)""",
            ("notificacion-mensaje-a-borrar", tercero["google_id"], "ubicacion-mensaje-a-borrar", creado),
        )
        con.execute(
            """INSERT INTO tokens_push (token, usuario_id, plataforma, creado, actualizado)
               VALUES (?, ?, 'ios', ?, ?)""",
            ("ExpoPushToken[device-token-a-borrar]", objetivo["google_id"], creado, creado),
        )
        # Un paquete ajeno en el viaje propio debe dejar aviso si el conductor borra la cuenta.
        con.execute(
            """INSERT INTO paquetes
               (id, usuario_id, viaje_id, viaje_resumen, descripcion, tamano, peso_kg,
                destinatario, telefono_dest, estado, creado, sena_seguridad,
                estado_pago_sena, metodo_pago_sena)
               VALUES (?, ?, ?, ?, ?, 'chico', 1.0, ?, ?, 'pendiente', ?, 1000, 'pagada', 'mercadopago')""",
            ("paquete-ajeno-a-borrar-con-viaje", tercero["google_id"], "viaje-propio-a-borrar",
             "Villa María → Leones", "Documentos", "Destinatario", "3511234567",
             int(ahora.timestamp())),
        )
        con.execute(
            """INSERT INTO pagos_sena_confirmados
               (id, pago_id, paquete_id, confirmado_en)
               VALUES (?, ?, ?, ?)""",
            ("ledger-sena-a-borrar", "pago-externo-a-borrar",
             "paquete-ajeno-a-borrar-con-viaje", creado),
        )

    # El viaje de otra persona usa un evento creado por la cuenta eliminada.
    _crear_viaje(
        "viaje-ajeno-a-conservar",
        tercero["google_id"],
        creado,
        salida,
        origen_tipo="evento",
        origen="Evento personal",
        origen_evento_id="evento-de-cuenta-a-borrar",
    )

    # La cuenta borrada tiene una reserva aceptada que ocupaba todos los asientos de un viaje ajeno.
    with db.conexion() as con:
        con.execute(
            "UPDATE viajes SET asientos_disponibles = 0, estado = 'completo' WHERE id = ?",
            ("viaje-ajeno-a-conservar",),
        )
        con.execute(
            """INSERT INTO solicitudes_reserva
               (id, viaje_id, pasajero_id, cantidad_asientos, estado, creado, actualizado)
               VALUES (?, ?, ?, 3, 'aceptada', ?, ?)""",
            ("reserva-aceptada-a-devolver", "viaje-ajeno-a-conservar",
             objetivo["google_id"], creado, creado),
        )
        con.execute(
            """INSERT INTO confirmaciones_cobro
               (id, viaje_id, solicitud_id, pasajero_id, conductor_id,
                asiento_numero, importe, confirmado_en)
               VALUES (?, ?, ?, ?, ?, 1, 1200, ?)""",
            ("confirmacion-cobro-a-borrar", "viaje-ajeno-a-conservar",
             "reserva-aceptada-a-devolver", objetivo["google_id"],
             tercero["google_id"], creado),
        )
        con.execute(
            """INSERT INTO solicitudes_asientos_activos
               (viaje_id, solicitud_id, asiento_id)
               VALUES (?, ?, ?)""",
            ("viaje-ajeno-a-conservar", "reserva-aceptada-a-devolver", "seat-1"),
        )
        con.execute(
            """INSERT INTO calificaciones
               (id, viaje_id, autor_id, destinatario_id, rol_destinatario, puntaje, comentario, creado)
               VALUES (?, ?, ?, ?, 'conductor', 5, '', ?)""",
            ("calificacion-a-borrar", "viaje-ajeno-a-conservar",
             objetivo["google_id"], tercero["google_id"], creado),
        )

    usuario = db.obtener_usuario(objetivo["google_id"])
    token = crear_token_propio(usuario)
    headers = {"Authorization": "Bearer " + token}
    with TestClient(main.app) as cliente:
        with db.conexion() as con:
            con.execute(
                """INSERT INTO tickets_soporte
                   (id, usuario_id, nombre, email, tipo, asunto, descripcion,
                    estado, prioridad, origen, notas_internas, creado, actualizado,
                    respuesta_usuario, motivo_estado)
                   VALUES (?, ?, ?, ?, 'problema', 'Consulta privada',
                    'Detalle personal de prueba', 'nuevo', 'normal', 'mobile', '',
                    ?, ?, '', '')""",
                ("ticket-a-borrar", objetivo["google_id"], objetivo["nombre"],
                 objetivo["email"], creado, creado),
            )
            con.execute(
                """INSERT INTO historial_tickets_soporte
                   (id, ticket_id, estado_anterior, estado_nuevo,
                    respuesta_usuario, motivo_estado, actor_id, actor_tipo, creado)
                   VALUES (?, ?, NULL, 'nuevo', '', '', ?, 'usuario', ?)""",
                ("historial-ticket-a-borrar", "ticket-a-borrar",
                 objetivo["google_id"], creado),
            )
            con.execute(
                """INSERT INTO actividad_sistema
                   (id, usuario_id, metodo, ruta, accion, estado_http, creado,
                    actor_tipo, actor_identificador)
                   VALUES (?, ?, 'POST', '/mobile/soporte/tickets',
                           'Ticket creado', 201, ?, 'usuario', ?)""",
                ("actividad-a-anonimizar", objetivo["google_id"], creado,
                 objetivo["google_id"]),
            )
        respuesta = cliente.delete("/me", headers=headers)
        assert respuesta.status_code == 200, respuesta.text
        assert respuesta.json()["ok"] is True
        # El JWT ya no debe autorizar acceso cuando el usuario dejó de existir.
        assert cliente.get("/me", headers=headers).status_code == 401

    assert db.obtener_usuario(objetivo["google_id"]) is None
    assert db.obtener_usuario(tercero["google_id"]) is not None

    with db.conexion() as con:
        # El viaje queda como comprobante anonimizado porque contenía una seña
        # pagada de un paquete de otra persona.
        viaje_resguardado = con.execute(
            "SELECT origen, destino FROM viajes WHERE id = ?",
            ("viaje-propio-a-borrar",),
        ).fetchone()
        assert viaje_resguardado is not None
        assert viaje_resguardado["origen"] == "Viaje anonimizado"
        assert viaje_resguardado["destino"] == "Viaje anonimizado"
        assert con.execute("SELECT COUNT(*) FROM solicitudes_reserva WHERE id = ?", ("reserva-sobre-viaje-propio",)).fetchone()[0] == 0
        assert con.execute("SELECT COUNT(*) FROM paradas_viaje WHERE id = ?", ("parada-viaje-a-borrar",)).fetchone()[0] == 0
        # La confirmación se conserva como evidencia financiera; la reserva queda cancelada y sin datos de encuentro.
        assert con.execute("SELECT COUNT(*) FROM confirmaciones_cobro WHERE id = ?", ("confirmacion-cobro-a-borrar",)).fetchone()[0] == 1
        reserva_financiera = con.execute(
            """SELECT estado, punto_encuentro, pasajeros_json, asientos_ids
               FROM solicitudes_reserva WHERE id = ?""",
            ("reserva-aceptada-a-devolver",),
        ).fetchone()
        assert reserva_financiera is not None
        assert reserva_financiera["estado"] == "cancelada"
        assert reserva_financiera["punto_encuentro"] is None
        assert reserva_financiera["pasajeros_json"] is None
        assert reserva_financiera["asientos_ids"] is None
        assert con.execute(
            "SELECT COUNT(*) FROM solicitudes_asientos_activos WHERE solicitud_id = ?",
            ("reserva-aceptada-a-devolver",),
        ).fetchone()[0] == 0
        # Pagos conserva el ledger de la seña y anonimiza el envío relacionado.
        assert con.execute("SELECT COUNT(*) FROM pagos_sena_confirmados WHERE id = ?", ("ledger-sena-a-borrar",)).fetchone()[0] == 1
        paquete_anonimizado = con.execute(
            """SELECT estado, estado_pago_sena, viaje_resumen, descripcion,
                      destinatario, telefono_dest
               FROM paquetes WHERE id = ?""",
            ("paquete-ajeno-a-borrar-con-viaje",),
        ).fetchone()
        assert paquete_anonimizado is not None
        assert paquete_anonimizado["estado"] == "cancelado"
        assert paquete_anonimizado["estado_pago_sena"] == "pagada"
        assert paquete_anonimizado["viaje_resumen"] == "Viaje anonimizado"
        assert paquete_anonimizado["descripcion"] == "Envío anonimizado"
        assert paquete_anonimizado["destinatario"] == "Datos protegidos"
        assert paquete_anonimizado["telefono_dest"] == ""
        assert con.execute("SELECT COUNT(*) FROM conversaciones WHERE id = ?", ("chat-de-viaje-propio",)).fetchone()[0] == 0
        assert con.execute("SELECT COUNT(*) FROM mensajes WHERE id = ?", ("mensaje-de-viaje-propio",)).fetchone()[0] == 0
        assert con.execute("SELECT COUNT(*) FROM metodos_pago WHERE id = ?", ("pago-a-borrar",)).fetchone()[0] == 0
        assert con.execute("SELECT COUNT(*) FROM reportes_mensajes WHERE id = ?", ("reporte-a-borrar",)).fetchone()[0] == 0
        assert con.execute("SELECT COUNT(*) FROM sesiones_ubicacion_chat WHERE id = ?", ("sesion-ubicacion-a-borrar",)).fetchone()[0] == 0
        assert con.execute("SELECT COUNT(*) FROM ubicaciones_chat_mensajes WHERE id = ?", ("ubicacion-mensaje-a-borrar",)).fetchone()[0] == 0
        assert con.execute("SELECT COUNT(*) FROM notificaciones WHERE id IN (?, ?)", ("notificacion-sesion-a-borrar", "notificacion-mensaje-a-borrar")).fetchone()[0] == 0
        assert con.execute("SELECT COUNT(*) FROM tokens_push WHERE token = ?", ("ExpoPushToken[device-token-a-borrar]",)).fetchone()[0] == 0
        assert con.execute("SELECT COUNT(*) FROM calificaciones WHERE id = ?", ("calificacion-a-borrar",)).fetchone()[0] == 0
        assert con.execute(
            "SELECT COUNT(*) FROM solicitudes_reserva WHERE pasajero_id = ? AND estado != 'cancelada'",
            (objetivo["google_id"],),
        ).fetchone()[0] == 0
        viaje_conservado = con.execute(
            "SELECT origen_tipo, origen, origen_evento_id, asientos_disponibles, asientos_totales, estado FROM viajes WHERE id = ?",
            ("viaje-ajeno-a-conservar",),
        ).fetchone()
        assert viaje_conservado is not None
        assert viaje_conservado["origen_tipo"] == "lugar"
        assert viaje_conservado["origen"] == "Evento personal"
        assert viaje_conservado["origen_evento_id"] is None
        assert viaje_conservado["asientos_disponibles"] == viaje_conservado["asientos_totales"] == 3
        assert viaje_conservado["estado"] == "publicado"
        aviso = con.execute(
            "SELECT 1 FROM notificaciones WHERE usuario_id = ? AND titulo = 'Viaje eliminado'",
            (tercero["google_id"],),
        ).fetchone()
        assert aviso is not None
        assert con.execute("SELECT COUNT(*) FROM eventos WHERE id = ?", ("evento-de-cuenta-a-borrar",)).fetchone()[0] == 0
        assert con.execute(
            "SELECT COUNT(*) FROM actividades_usuario WHERE usuario_id = ?",
            (objetivo["google_id"],),
        ).fetchone()[0] == 0
        assert con.execute(
            "SELECT COUNT(*) FROM solicitudes_idempotencia WHERE usuario_id = ?",
            (objetivo["google_id"],),
        ).fetchone()[0] == 0
        viaje_financiero = con.execute(
            """SELECT vehiculo_id, vehiculo_marca_modelo_snapshot,
                      vehiculo_anio_snapshot, vehiculo_patente_snapshot,
                      vehiculo_color_snapshot, vehiculo_foto_snapshot,
                      vehiculo_version_snapshot
               FROM viajes WHERE id = 'viaje-propio-a-borrar'"""
        ).fetchone()
        assert viaje_financiero is not None
        assert tuple(viaje_financiero) == (None,) * 7

        # Escanea cada tabla que asocia registros a usuarios y comprueba que
        # ninguna conserva valores personales de la cuenta eliminada.
        datos_personales = (
            "eliminar-cuenta@example.com",
            "Cuenta de prueba",
            "3511234567",
            "identidad/cuenta-que-se-elimina/perfil/avatar.jpg",
            "identidad/cuenta-que-se-elimina/vehiculo/auto.jpg",
            "identidad/cuenta-que-se-elimina/vehiculo/auto-historico.jpg",
            "identidad/cuenta-que-se-elimina/vehiculo/ford.jpg",
            "identidad/cuenta-que-se-elimina/licencia/licencia.jpg",
        )
        tablas = con.execute(
            """SELECT name FROM sqlite_master
               WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"""
        ).fetchall()
        for tabla in tablas:
            nombre_tabla = tabla["name"]
            columnas = {
                fila["name"]
                for fila in con.execute(f'PRAGMA table_info("{nombre_tabla}")')
            }
            if not columnas.intersection({
                "usuario_id", "google_id", "conductor_id", "pasajero_id",
                "autor_id", "destinatario_id", "actor_identificador",
            }):
                continue
            filas = con.execute(f'SELECT * FROM "{nombre_tabla}"').fetchall()
            for fila in filas:
                for valor in tuple(fila):
                    if isinstance(valor, str):
                        for dato_personal in datos_personales:
                            assert dato_personal.casefold() not in valor.casefold(), (
                                f"PII de la cuenta permanece en {nombre_tabla}"
                            )
        assert con.execute("SELECT COUNT(*) FROM solicitudes_viaje WHERE id = ?", ("solicitud-publicada-a-borrar",)).fetchone()[0] == 0
        assert con.execute("SELECT COUNT(*) FROM tickets_soporte WHERE id = ?", ("ticket-a-borrar",)).fetchone()[0] == 0
        assert con.execute("SELECT COUNT(*) FROM historial_tickets_soporte WHERE ticket_id = ?", ("ticket-a-borrar",)).fetchone()[0] == 0
        actividad = con.execute(
            "SELECT usuario_id, actor_identificador FROM actividad_sistema WHERE id = ?",
            ("actividad-a-anonimizar",),
        ).fetchone()
        assert actividad is not None
        assert actividad["usuario_id"] is None
        assert actividad["actor_identificador"] is None

    raiz_media = Path(os.environ["PRIVATE_MEDIA_LOCAL_DIR"])
    assert not (raiz_media / "viajes/chat-de-viaje-propio/foto.jpg").exists()
    assert not (raiz_media / "viajes/chat-de-viaje-propio/foto_mini.jpg").exists()
    assert not (raiz_media / "amigos/chat-amigos-a-borrar/documento.pdf").exists()
    assert not (raiz_media / "identidad/cuenta-que-se-elimina/perfil/avatar.jpg").exists()
    assert not (raiz_media / "identidad/cuenta-que-se-elimina/vehiculo/auto.jpg").exists()
    assert not (raiz_media / "identidad/cuenta-que-se-elimina/vehiculo/ford.jpg").exists()
    assert not (raiz_media / "identidad/cuenta-que-se-elimina/vehiculo/auto-historico.jpg").exists()
    assert not (raiz_media / "identidad/cuenta-que-se-elimina/licencia/licencia.jpg").exists()
    assert (raiz_media / "amigos/chat-amigos-ajeno/documento.pdf").is_file()


if __name__ == "__main__":
    test_eliminar_cuenta_borra_datos_y_conserva_viajes_ajenos()
    print("OK: la cuenta se elimina y los viajes de terceros se conservan sin referencias colgantes.")
