# Archivo: backend/test_soporte_panel_emails_cifrados.py
"""Regresiones de privacidad para emails cifrados en los paneles de Soporte."""
from __future__ import annotations

from contextlib import contextmanager
from datetime import datetime, timezone

from modulos.identidad.cifrado_correo import preparar_correo
from modulos.soporte.casos_uso.usuarios_panel import GestorUsuariosPanel
from modulos.soporte.casos_uso.catalogos_panel import GestorCatalogosPanel
from modulos.soporte.casos_uso.reservas_panel import GestorReservasPanel
from modulos.soporte.casos_uso.conductores_seguridad import GestorConductoresSeguridad
from modulos.soporte.casos_uso.actividad_panel import GestorActividadPanel


def _conexion(monkeypatch, con):
    monkeypatch.setenv(
        "JWT_SECRET",
        "test-only-jwt-secret-not-for-production-0123456789-abcdef",
    )
    monkeypatch.setenv("EMAIL_ENCRYPTION_KEY_K1", "clave-cifrado-paneles-k1")
    monkeypatch.setenv("EMAIL_LOOKUP_KEY_K1", "clave-busqueda-paneles-k1")

    esquema = """
        CREATE TEMP TABLE usuarios (
            google_id TEXT PRIMARY KEY, email TEXT, email_hash TEXT,
            nombre TEXT, telefono TEXT, ciudad TEXT, nombre_confirmado INTEGER
        );
        CREATE TEMP TABLE roles_usuario (usuario_id TEXT, rol TEXT);
        CREATE TEMP TABLE viajes (
            id TEXT, conductor_id TEXT, origen TEXT, destino TEXT,
            fecha_salida TEXT, estado TEXT
        );
        CREATE TEMP TABLE solicitudes_reserva (
            id TEXT, viaje_id TEXT, pasajero_id TEXT,
            cantidad_asientos INTEGER, asientos_ids TEXT, estado TEXT,
            creado TEXT, actualizado TEXT, metodo_pago TEXT
        );
        CREATE TEMP TABLE tickets_soporte (
            id TEXT, usuario_id TEXT, email TEXT
        );
        CREATE TEMP TABLE eventos (
            id TEXT, nombre TEXT, ubicacion TEXT, fecha_inicio TEXT,
            descripcion TEXT, imagen_url TEXT, icono TEXT, creado TEXT,
            es_demo INTEGER, creador_id TEXT
        );
        CREATE TEMP TABLE metodos_pago (
            id TEXT, usuario_id TEXT, tipo TEXT, finalidad TEXT,
            titular TEXT, marca TEXT, ultimos4 TEXT, principal INTEGER, creado TEXT
        );
        CREATE TEMP TABLE paquetes (
            id TEXT, usuario_id TEXT, viaje_id TEXT, viaje_resumen TEXT,
            descripcion TEXT, tamano TEXT, peso_kg REAL, estado TEXT,
            sena_seguridad REAL, estado_pago_sena TEXT, metodo_pago_sena TEXT,
            creado TEXT, pago_sena_id TEXT
        );
        CREATE TEMP TABLE licencias_conducir (
            usuario_id TEXT, nombre_completo TEXT, estado TEXT, vencimiento TEXT,
            motivo TEXT, validada_en TEXT, imagen TEXT,
            revision_manual_por TEXT, revision_manual_en TEXT,
            revision_manual_motivo TEXT
        );
        CREATE TEMP TABLE pagos_sena_excedentes (
            id TEXT, pago_id TEXT, paquete_id TEXT, importe_centavos INTEGER,
            moneda_codigo TEXT, estado_conciliacion TEXT, registrado_en TEXT
        );
        CREATE TEMP TABLE pagos_sena_reintegros (
            id TEXT, pago_id TEXT, paquete_id TEXT, importe_centavos INTEGER,
            moneda_codigo TEXT, motivo TEXT, estado TEXT, registrado_en TEXT,
            resuelto_en TEXT, referencia_reintegro TEXT, solicitado_por TEXT,
            solicitado_en TEXT, estado_proveedor TEXT, lease_token TEXT,
            lease_hasta INTEGER NOT NULL DEFAULT 0, ultimo_error TEXT,
            detalle_estado TEXT
        );
        CREATE TEMP TABLE reportes_mensajes (
            id TEXT, autor_id TEXT, chat_tipo TEXT, mensaje_id TEXT, creado TEXT
        );
        CREATE TEMP TABLE mensajes (id TEXT, autor_id TEXT, contenido TEXT);
        CREATE TEMP TABLE mensajes_amigos (id TEXT, autor_id TEXT, contenido TEXT);
        CREATE TEMP TABLE revisiones_reportes (
            reporte_id TEXT, estado TEXT
        );
        CREATE TEMP TABLE usuarios_bloqueados (
            bloqueador_id TEXT, bloqueado_id TEXT, creado TEXT
        );
        CREATE TEMP TABLE calificaciones (
            destinatario_id TEXT, rol_destinatario TEXT, puntaje INTEGER, creado TEXT
        );
        CREATE TEMP TABLE actividades_usuario (
            id TEXT, creado TEXT, usuario_id TEXT, tipo TEXT, detalle TEXT, referencia_id TEXT
        );
        CREATE TEMP TABLE actividad_sistema (
            id TEXT, creado TEXT, usuario_id TEXT, metodo TEXT, ruta TEXT,
            accion TEXT, estado_http INTEGER, actor_tipo TEXT, actor_identificador TEXT
        );
        CREATE TEMP TABLE notificaciones (
            id TEXT, usuario_id TEXT, tipo TEXT, titulo TEXT, cuerpo TEXT,
            referencia_tipo TEXT, referencia_id TEXT, leida INTEGER, creado TEXT
        );
        """
    for sentencia in esquema.split(";"):
        if sentencia.strip():
            con.execute(sentencia)

    correos = {
        "u1": "ana@example.com",
        "u2": "beto@example.com",
    }
    for usuario_id, email in correos.items():
        cifrado, indice = preparar_correo(email)
        con.execute(
            """INSERT INTO usuarios (
                google_id, email, email_hash, nombre, telefono, ciudad, nombre_confirmado
            ) VALUES (?, ?, ?, ?, ?, ?, 1)""",
            (
                usuario_id, cifrado, indice,
                "Ana Pérez" if usuario_id == "u1" else "Beto Gómez",
                "3511112222", "Leones",
            ),
        )

    con.execute("INSERT INTO roles_usuario VALUES ('u1', 'conductor')")
    con.execute("INSERT INTO roles_usuario VALUES ('u2', 'pasajero')")
    con.execute(
        """INSERT INTO viajes (id, conductor_id, origen, destino, fecha_salida, estado)
           VALUES ('v1', 'u1', 'Leones', 'Villa María',
                   '2099-01-01T10:00:00+00:00', 'publicado')"""
    )
    con.execute(
        """INSERT INTO solicitudes_reserva (
            id, viaje_id, pasajero_id, cantidad_asientos, asientos_ids,
            estado, creado, actualizado, metodo_pago
        ) VALUES (
            'r1', 'v1', 'u2', 1, '["seat-1"]', 'pendiente',
            '2026-11-01', '2026-11-02', 'efectivo'
        )"""
    )
    # El email histórico del ticket puede diferir del actual; la atribución
    # del contador debe seguir perteneciendo al usuario_id estable.
    con.execute(
        "INSERT INTO tickets_soporte VALUES ('t1', 'u1', 'contacto-anterior@example.com')"
    )
    con.execute(
        """INSERT INTO metodos_pago VALUES (
            'm1', 'u1', 'tarjeta', 'pago', 'Ana Pérez',
            'Visa', '4242', 1, '2026-11-01'
        )"""
    )
    con.execute(
        """INSERT INTO paquetes VALUES (
            'p1', 'u1', 'v1', 'Leones → Villa María', 'Libros',
            'chico', 2, 'pendiente', 1000, 'pagada', 'mercadopago', '2026-11-01', NULL
        )"""
    )
    con.execute(
        """INSERT INTO licencias_conducir (
            usuario_id, nombre_completo, estado, vencimiento, motivo,
            validada_en, imagen
        ) VALUES ('u1', 'Ana Pérez', 'validada', '2099-01-01', '',
                  '2026-01-01', NULL)"""
    )
    con.execute(
        """INSERT INTO pagos_sena_excedentes VALUES (
            'x1', 'pago-extra', 'p1', 10000, 'ARS',
            'reintegro_pendiente', '2026-11-01'
        )"""
    )
    con.execute(
        """INSERT INTO pagos_sena_reintegros (
            id, pago_id, paquete_id, importe_centavos, moneda_codigo,
            motivo, estado, registrado_en
        ) VALUES (
            're1', 'pago-extra', 'p1', 10000, 'ARS',
            'pago_excedente', 'pendiente', '2026-11-01'
        )"""
    )
    con.execute(
        """INSERT INTO actividades_usuario VALUES (
            'a1', '2026-11-01', 'u1', 'viaje_publicado', 'Publicó un viaje', 'v1'
        )"""
    )
    con.execute(
        """INSERT INTO actividad_sistema VALUES (
            'a2', '2026-11-02', 'u1', 'POST', '/mobile/soporte/tickets',
            'Creó un reclamo', 201, 'usuario', 'u1'
        )"""
    )
    con.execute(
        """INSERT INTO notificaciones VALUES (
            'n1', 'u1', 'mensaje', 'Nuevo mensaje', 'Tenés un mensaje nuevo',
            'mensaje', 'm1', 0, '2026-11-03'
        )"""
    )
    return con


def _abrir(con):
    @contextmanager
    def abrir():
        yield con
    return abrir


def _autorizar(_token):
    return {"sub": "admin-pruebas"}


def test_todos_los_paneles_descifran_y_buscan_email_por_indice(
    conexion_integracion, monkeypatch,
) -> None:
    con = _conexion(monkeypatch, conexion_integracion)
    abrir = _abrir(con)

    usuario = GestorUsuariosPanel(
        abrir_conexion=abrir, autorizar_admin=_autorizar,
    ).listar("ana@example.com", 50, 0, "token")
    ana = usuario["items"][0]
    assert usuario["total"] == 1
    assert ana["email"] == "ana@example.com"
    assert ana["reclamos"] == 1
    assert "email_hash" not in ana

    catalogos = GestorCatalogosPanel(
        abrir_conexion=abrir, autorizar_admin=_autorizar,
    )
    resultados_catalogos = (
        catalogos.listar_metodos_pago("ana@example.com", 50, 0, "token"),
        catalogos.listar_paquetes("ana@example.com", 50, 0, "token"),
        catalogos.listar_licencias("ana@example.com", 50, 0, "token"),
        catalogos.listar_pagos_sena_excedentes("ana@example.com", 50, 0, "token"),
        catalogos.listar_pagos_sena_reintegros("ana@example.com", 50, 0, "token"),
    )
    assert all(resultado["total"] == 1 for resultado in resultados_catalogos)
    for resultado in resultados_catalogos:
        assert resultado["items"][0]["email"] == "ana@example.com"
        assert "email_hash" not in resultado["items"][0]

    reservas = GestorReservasPanel(
        abrir_conexion=abrir, autorizar_admin=_autorizar,
    ).listar("beto@example.com", 50, 0, "token")
    assert reservas["total"] == 1
    assert reservas["items"][0]["pasajero_email"] == "beto@example.com"
    assert "pasajero_email_hash" not in reservas["items"][0]

    seguridad = GestorConductoresSeguridad(
        abrir_conexion=abrir,
        autorizar_admin=_autorizar,
        reloj=lambda: datetime(2026, 11, 27, tzinfo=timezone.utc),
    ).listar("ana@example.com", "todas", 50, 0, "token")
    assert seguridad["total"] == 1
    assert seguridad["items"][0]["email"] == "ana@example.com"
    assert "email_hash" not in seguridad["items"][0]

    actividad = GestorActividadPanel(
        abrir_conexion=abrir, autorizar_admin=_autorizar,
    )
    resultado_actividad = actividad.listar_actividad(
        "ana@example.com", 50, 0, "token",
    )
    assert resultado_actividad["total"] == 2
    assert all(fila["email"] == "ana@example.com" for fila in resultado_actividad["items"])
    assert all("email_hash" not in fila for fila in resultado_actividad["items"])

    resultado_notificaciones = actividad.listar_notificaciones(
        "ana@example.com", 50, 0, "token",
    )
    assert resultado_notificaciones["total"] == 1
    assert resultado_notificaciones["items"][0]["email"] == "ana@example.com"
    assert "email_hash" not in resultado_notificaciones["items"][0]
