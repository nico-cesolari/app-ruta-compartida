# Archivo: backend/test_api.py
# Responsabilidad: Verifica el comportamiento de «test api» con pruebas automáticas.
# Diseño de sistemas: Test Pyramid / Arrange-Act-Assert.
# Principio SOLID: SRP: cada prueba se concentra en un escenario observable.
# @ruta-compartida-doc:v1:start
# @ruta-compartida-doc:v1:end

"""Pruebas rápidas de la API. Correr:  python -m pytest test_api.py  (o python test_api.py)"""
import os
import tempfile
import math
import uuid
from datetime import datetime, timedelta, timezone

os.environ.setdefault("GOOGLE_CLIENT_ID", "web-client-id")
os.environ.setdefault("JWT_SECRET", "x" * 32)
os.environ["DB_PATH"] = os.path.join(tempfile.mkdtemp(), "test.db")

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
from modulos.identidad.cifrado_correo import indice_correo

def _usuario_id_por_correo(con, email: str) -> str:
    """Resuelve una cuenta por su índice HMAC, nunca por el correo cifrado."""
    fila = con.execute(
        "SELECT usuario_id FROM credenciales WHERE email_hash = ?",
        (indice_correo(email),),
    ).fetchone()
    if not fila:
        raise AssertionError(f"No existe una credencial para {email!r}.")
    return str(fila["usuario_id"])


# Este script usa TestClient sin entrar al contexto lifespan; inicializa su DB aislada igual que APP_ENV=test.
main.db.inicializar()

c = TestClient(main.app)

# Adaptador de correo determinista: las pruebas confirman el código sin SMTP.
_codigos_verificacion_prueba: dict[str, str] = {}


def _capturar_codigo_verificacion(email: str, codigo: str) -> bool:
    _codigos_verificacion_prueba[email] = codigo
    return True


main.correo.enviar_codigo_verificacion = _capturar_codigo_verificacion


def _registrar(
    email: str,
    password: str = "RutaCompartidaTest2026!",
    nombre_licencia: str = "Persona de prueba",
    fecha_nacimiento: str = "1990-01-01",
):
    respuesta = c.post(
        "/auth/register",
        json={
            "email": email,
            "password": password,
            "fecha_nacimiento": fecha_nacimiento,
        },
    )
    if respuesta.status_code != 202:
        return respuesta
    codigo = _codigos_verificacion_prueba.pop(email)
    confirmacion = c.post("/auth/register/confirmar", json={"email": email, "codigo": codigo})
    if confirmacion.status_code == 201:
        with main.db.conexion() as con:
            usuario_id = _usuario_id_por_correo(con, email)
            if usuario_id:
                for rol in ("pasajero", "conductor"):
                    con.execute(
                        "INSERT OR IGNORE INTO roles_usuario (usuario_id, rol) VALUES (?, ?)",
                        (usuario_id, rol),
                    )
        if usuario_id:
            ahora = datetime.now(timezone.utc).isoformat()
            main.db.guardar_licencia_conducir({
                "usuario_id": usuario_id,
                "imagen": "documento-de-prueba",
                "estado": "validada",
                "vencimiento": "2099-12-31",
                "motivo": "",
                "validada_en": ahora,
                "nombre_completo": nombre_licencia,
                "consentimiento_analisis_ia": False,
                "consentimiento_analisis_ia_en": None,
                "consentimiento_analisis_ia_version": None,
            })
            patente_prueba = "ZZ" + uuid.uuid4().hex[:5].upper()
            main.db.guardar_perfil_conductor({
                "usuario_id": usuario_id,
                "marca_modelo": "Toyota Corolla",
                "anio": 2022,
                "patente": patente_prueba,
                "color": "Blanco",
                "foto_vehiculo": "foto-de-prueba",
                "creado": ahora,
                "actualizado": ahora,
            })
            # La autorización actual del rol Conductor consulta la flota vigente,
            # no solo la ficha histórica perfiles_conductor.
            with main.db.conexion() as con:
                con.execute(
                    """INSERT OR IGNORE INTO vehiculos_conductor
                       (id, usuario_id, marca_modelo, marca, modelo, version,
                        tipo_vehiculo, asientos_pasajeros, anio, patente, color,
                        foto_vehiculo, estado, estado_patente, es_principal,
                        creado, actualizado, revision)
                       VALUES (?, ?, 'Toyota Corolla', 'Toyota', 'Corolla', NULL,
                               'auto', 4, 2022, ?, 'Blanco', 'foto-de-prueba',
                               'activo', 'verificada', 1, ?, ?, 1)""",
                    (
                        "vehiculo-prueba-" + usuario_id,
                        usuario_id,
                        patente_prueba,
                        ahora,
                        ahora,
                    ),
                )
    return confirmacion

def _login():
    r = _registrar("ana@test.com", nombre_licencia="Ana Pérez")
    assert r.status_code == 201, r.text
    return {"Authorization": "Bearer " + r.json()["token"]}


def test_perfil_pagos_y_paquetes():
    h = _login()
    main.db.guardar_usuario({
        "google_id": "conductor-paquete-prueba",
        "email": "conductor-paquete-prueba@example.com",
        "nombre": "Conductor de prueba",
        "foto": None,
    })
    with main.db.conexion() as con:
        usuario_id = _usuario_id_por_correo(con, "ana@test.com",)
        con.execute(
            "INSERT OR IGNORE INTO roles_usuario (usuario_id, rol) VALUES (?, 'pasajero')",
            (usuario_id,),
        )
        salida_paquete = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
        creado_paquete = datetime.now(timezone.utc).isoformat()
        con.execute(
            """INSERT INTO viajes
               (id, conductor_id, fecha_salida, fecha_salida_local, origen_tipo, origen,
                destino_tipo, destino, asientos_totales, asientos_disponibles,
                precio_por_asiento, descripcion, acepta_paquetes, metodos_pago, estado, creado)
               VALUES (?, ?, ?, ?, 'lugar', 'Villa María', 'lugar', 'Córdoba',
                       3, 3, 1200, '', 1, ?, 'publicado', ?)""",
            ("viaje-paquete-prueba", "conductor-paquete-prueba", salida_paquete,
             salida_paquete[:10], '["efectivo"]', creado_paquete),
        )
    r = c.put("/me", json={"nombre": "Ana Pérez", "telefono": "381555", "ciudad": "Tucumán"}, headers=h)
    assert r.status_code == 200 and r.json()["nombre"] == "Ana Pérez"
    assert c.put("/me", json={"foto": "http://malo.com/x.png"}, headers=h).status_code == 422

    r = c.post("/me/metodos-pago", json={"tipo": "tarjeta", "titular": "ANA", "ultimos4": "4242", "marca": "Visa"}, headers=h)
    assert r.json()[0]["principal"] == 1
    assert c.post("/me/metodos-pago", json={"tipo": "tarjeta", "titular": "A", "ultimos4": "12345"}, headers=h).status_code == 422
    r = c.post("/me/metodos-pago", json={"tipo": "efectivo", "titular": "Efectivo", "ultimos4": "0000"}, headers=h)
    segundo = next(m for m in r.json() if m["principal"] == 0)
    r = c.post(f"/me/metodos-pago/{segundo['id']}/principal", headers=h)
    assert next(m for m in r.json() if m["id"] == segundo["id"])["principal"] == 1

    p = c.post("/paquetes", json={
        "viaje_id": "viaje-paquete-prueba", "viaje_resumen": "Villa María → Córdoba", "descripcion": "Libros", "tamano": "chico",
        "peso_kg": 2, "destinatario": "Juan", "telefono_dest": "3811234", "metodo_pago_sena": "mercadopago"}, headers=h)
    assert p.status_code == 201, p.text
    assert p.json()["estado"] == "pendiente_pago"
    r = c.post(f"/paquetes/{p.json()['id']}/cancelar", headers=h)
    assert r.json()[0]["estado"] == "cancelado"


def test_bienvenida_solo_al_crear_cuenta(monkeypatch):
    enviados = []
    monkeypatch.setattr(main.correo, "enviar_bienvenida", lambda d, n: enviados.append(d))
    r = _registrar("nuevo@test.com")
    assert r.status_code == 201 and enviados == ["nuevo@test.com"]
    # login posterior: no se manda nada más
    c.post("/auth/login", json={"email": "nuevo@test.com", "password": "123456"})
    assert enviados == ["nuevo@test.com"]
    # registro duplicado: tampoco
    assert _registrar("nuevo@test.com").status_code == 409
    assert len(enviados) == 1


def test_correo_sin_smtp_no_rompe(monkeypatch):
    monkeypatch.delenv("SMTP_HOST", raising=False)
    assert main.correo.enviar_bienvenida("a@b.com", "Ana") is False



def test_punto_encuentro_se_guarda_por_reserva_y_lo_ve_el_pasajero():
    conductor = _registrar("conductor-encuentro@test.com")
    pasajero = _registrar("pasajero-encuentro@test.com")
    assert conductor.status_code == 201 and pasajero.status_code == 201
    h_conductor = {"Authorization": "Bearer " + conductor.json()["token"]}
    h_pasajero = {"Authorization": "Bearer " + pasajero.json()["token"]}

    with main.db.conexion() as con:
        conductor_id = _usuario_id_por_correo(con, "conductor-encuentro@test.com",)
        pasajero_id = _usuario_id_por_correo(con, "pasajero-encuentro@test.com",)
        con.execute("INSERT OR IGNORE INTO roles_usuario (usuario_id, rol) VALUES (?, 'conductor')", (conductor_id,))
        # La misma cuenta puede probar el caso de intentar reservar su propio viaje.
        con.execute("INSERT OR IGNORE INTO roles_usuario (usuario_id, rol) VALUES (?, 'pasajero')", (conductor_id,))
        con.execute("INSERT OR IGNORE INTO roles_usuario (usuario_id, rol) VALUES (?, 'pasajero')", (pasajero_id,))
        salida = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
        creado = datetime.now(timezone.utc).isoformat()
        con.execute(
            """INSERT INTO viajes
               (id, conductor_id, fecha_salida, fecha_salida_local, origen_tipo, origen,
                destino_tipo, destino, asientos_totales, asientos_disponibles,
                precio_por_asiento, descripcion, acepta_paquetes, metodos_pago, estado, creado)
               VALUES (?, ?, ?, ?, 'lugar', 'Bell Ville', 'lugar', 'Villa María',
                       3, 3, 1200, '', 0, ?, 'publicado', ?)""",
            ("viaje-punto-encuentro", conductor_id, salida, salida[:10], '["efectivo","transferencia"]', creado),
        )

    reserva = c.post(
        "/viajes/viaje-punto-encuentro/solicitudes",
        json={"cantidad_asientos": 1, "asientos_ids": ["front_right"], "metodo_pago": "transferencia"},
        headers=h_pasajero,
    )
    assert reserva.status_code == 201
    assert reserva.json()["metodo_pago"] == "transferencia"
    assert reserva.json()["cantidad_asientos"] == 1
    assert reserva.json()["asientos_ids"] == ["front_right"]
    solicitud_id = reserva.json()["id"]

    # Una solicitud activa duplicada para el mismo viaje debe devolver un error legible.
    duplicada = c.post(
        "/viajes/viaje-punto-encuentro/solicitudes",
        json={"cantidad_asientos": 1, "asientos_ids": ["rear_left"], "metodo_pago": "transferencia"},
        headers=h_pasajero,
    )
    assert duplicada.status_code == 409
    assert "solicitud pendiente o aceptada" in duplicada.json()["detail"].lower()

    # El conductor no puede reservar su propio viaje.
    propia = c.post(
        "/viajes/viaje-punto-encuentro/solicitudes",
        json={"cantidad_asientos": 1, "asientos_ids": ["rear_left"], "metodo_pago": "transferencia"},
        headers=h_conductor,
    )
    assert propia.status_code == 400
    assert "propio viaje" in propia.json()["detail"].lower()

    # Un viaje publicado cuya salida ya pasó no admite nuevas solicitudes.
    with main.db.conexion() as con:
        salida_pasada = (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat()
        creado_pasado = datetime.now(timezone.utc).isoformat()
        con.execute(
            """INSERT INTO viajes
               (id, conductor_id, fecha_salida, fecha_salida_local, origen_tipo, origen,
                destino_tipo, destino, asientos_totales, asientos_disponibles,
                precio_por_asiento, descripcion, acepta_paquetes, metodos_pago, estado, creado)
               VALUES (?, ?, ?, ?, 'lugar', 'Bell Ville', 'lugar', 'Villa María',
                       3, 3, 1200, '', 0, ?, 'publicado', ?)""",
            ("viaje-salida-pasada", conductor_id, salida_pasada, salida_pasada[:10],
             '["efectivo","transferencia"]', creado_pasado),
        )
    viaje_salido = c.post(
        "/viajes/viaje-salida-pasada/solicitudes",
        json={"cantidad_asientos": 1, "asientos_ids": ["front_right"], "metodo_pago": "transferencia"},
        headers=h_pasajero,
    )
    assert viaje_salido.status_code == 409
    assert "ya no acepta reservas" in viaje_salido.json()["detail"].lower()

    viaje_con_pendiente = c.get("/viajes/viaje-punto-encuentro", headers=h_pasajero)
    assert viaje_con_pendiente.status_code == 200
    assert viaje_con_pendiente.json()["asientos_bloqueados"] == ["front_right"]
    assert viaje_con_pendiente.json()["asientos_ocupados"] == []
    assert viaje_con_pendiente.json()["asientos_disponibles"] == 2

    otro_pasajero = _registrar("pasajero-encuentro-2@test.com")
    assert otro_pasajero.status_code == 201
    h_otro = {"Authorization": "Bearer " + otro_pasajero.json()["token"]}
    with main.db.conexion() as con:
        otro_id = _usuario_id_por_correo(con, "pasajero-encuentro-2@test.com",)
        con.execute("INSERT OR IGNORE INTO roles_usuario (usuario_id, rol) VALUES (?, 'pasajero')", (otro_id,))
    asiento_repetido = c.post(
        "/viajes/viaje-punto-encuentro/solicitudes",
        json={"cantidad_asientos": 1, "asientos_ids": ["front_right"], "metodo_pago": "transferencia"},
        headers=h_otro,
    )
    assert asiento_repetido.status_code == 409
    assert "asiento" in asiento_repetido.json()["detail"].lower()

    exceso_pendiente = c.post(
        "/viajes/viaje-punto-encuentro/solicitudes",
        json={
            "cantidad_asientos": 3,
            "asientos_ids": ["rear_left", "rear_middle", "rear_right"],
            "metodo_pago": "transferencia",
        },
        headers=h_otro,
    )
    assert exceso_pendiente.status_code == 409
    assert "disponibles" in exceso_pendiente.json()["detail"].lower()

    asiento_inexistente = c.post(
        "/viajes/viaje-punto-encuentro/solicitudes",
        json={"cantidad_asientos": 1, "asientos_ids": ["middle_front"], "metodo_pago": "transferencia"},
        headers=h_otro,
    )
    assert asiento_inexistente.status_code == 422
    assert "no existe" in asiento_inexistente.json()["detail"].lower()

    cantidad_despareja = c.post(
        "/viajes/viaje-punto-encuentro/solicitudes",
        json={"cantidad_asientos": 2, "asientos_ids": ["rear_left"], "metodo_pago": "transferencia"},
        headers=h_otro,
    )
    assert cantidad_despareja.status_code == 422
    assert "cantidad" in cantidad_despareja.json()["detail"].lower()

    asientos_duplicados = c.post(
        "/viajes/viaje-punto-encuentro/solicitudes",
        json={"cantidad_asientos": 2, "asientos_ids": ["rear_left", "rear_left"], "metodo_pago": "transferencia"},
        headers=h_otro,
    )
    assert asientos_duplicados.status_code == 422
    assert "más de una vez" in asientos_duplicados.json()["detail"].lower()

    metodo_rechazado = c.post(
        "/viajes/viaje-punto-encuentro/solicitudes",
        json={"cantidad_asientos": 1, "metodo_pago": "mercadopago"},
        headers=h_pasajero,
    )
    assert metodo_rechazado.status_code == 422
    no_autorizado = c.put(
        f"/solicitudes/{solicitud_id}/punto-encuentro",
        json={"punto_encuentro": "Terminal"},
        headers=h_pasajero,
    )
    assert no_autorizado.status_code == 403

    decision = c.post(
        "/solicitudes/decision-masiva",
        json={"solicitud_ids": [solicitud_id], "accion": "aceptar"},
        headers=h_conductor,
    )
    assert decision.status_code == 200, decision.text
    assert decision.json()["resultados"][0]["ok"]
    viaje_aceptado = c.get("/viajes/viaje-punto-encuentro", headers=h_pasajero)
    assert viaje_aceptado.json()["asientos_ocupados"] == ["front_right"]
    assert "front_right" in viaje_aceptado.json()["asientos_bloqueados"]

    guardado = c.put(
        f"/solicitudes/{solicitud_id}/punto-encuentro",
        json={"punto_encuentro": "Terminal, puerta principal"},
        headers=h_conductor,
    )
    assert guardado.status_code == 200
    assert guardado.json()["punto_encuentro"] == "Terminal, puerta principal"
    mis_reservas = c.get("/mis-solicitudes", headers=h_pasajero)
    solicitud = next(x for x in mis_reservas.json()["solicitudes"] if x["id"] == solicitud_id)
    assert solicitud["punto_encuentro"] == "Terminal, puerta principal"
    assert solicitud["punto_encuentro_actualizado"]
    assert solicitud["metodo_pago"] == "transferencia"
    assert solicitud["asientos_ids"] == ["front_right"]

def test_solicitud_pendiente_se_puede_modificar_y_luego_se_bloquea():
    conductor = _registrar("conductor-editar@test.com")
    pasajero = _registrar("pasajero-editar@test.com")
    otro = _registrar("otro-editar@test.com")
    assert conductor.status_code == 201 and pasajero.status_code == 201 and otro.status_code == 201
    h_conductor = {"Authorization": "Bearer " + conductor.json()["token"]}
    h_pasajero = {"Authorization": "Bearer " + pasajero.json()["token"]}
    h_otro = {"Authorization": "Bearer " + otro.json()["token"]}

    with main.db.conexion() as con:
        conductor_id = _usuario_id_por_correo(con, "conductor-editar@test.com",)
        pasajero_id = _usuario_id_por_correo(con, "pasajero-editar@test.com",)
        otro_id = _usuario_id_por_correo(con, "otro-editar@test.com",)
        con.execute(
            "INSERT OR IGNORE INTO roles_usuario (usuario_id, rol) VALUES (?, 'conductor')",
            (conductor_id,),
        )
        con.execute(
            "INSERT OR IGNORE INTO roles_usuario (usuario_id, rol) VALUES (?, 'pasajero')",
            (pasajero_id,),
        )
        con.execute(
            "INSERT OR IGNORE INTO roles_usuario (usuario_id, rol) VALUES (?, 'pasajero')",
            (otro_id,),
        )
        salida = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
        creado = datetime.now(timezone.utc).isoformat()
        con.execute(
            """INSERT INTO viajes
               (id, conductor_id, fecha_salida, fecha_salida_local, origen_tipo, origen,
                destino_tipo, destino, asientos_totales, asientos_disponibles,
                precio_por_asiento, descripcion, acepta_paquetes, metodos_pago, estado, creado)
               VALUES (?, ?, ?, ?, 'lugar', 'Bell Ville', 'lugar', 'Villa María',
                       4, 4, 1500, '', 0, ?, 'publicado', ?)""",
            ("viaje-editar-solicitud", conductor_id, salida, salida[:10],
             '["efectivo","transferencia"]', creado),
        )

    creada = c.post(
        "/viajes/viaje-editar-solicitud/solicitudes",
        json={"cantidad_asientos": 1, "asientos_ids": ["front_right"], "metodo_pago": "efectivo"},
        headers=h_pasajero,
    )
    assert creada.status_code == 201
    solicitud_id = creada.json()["id"]

    modificada = c.put(
        f"/solicitudes/{solicitud_id}",
        json={
            "cantidad_asientos": 2,
            "asientos_ids": ["rear_left", "rear_middle"],
            "metodo_pago": "transferencia",
        },
        headers=h_pasajero,
    )
    assert modificada.status_code == 200
    assert modificada.json()["cantidad_asientos"] == 2
    assert modificada.json()["asientos_ids"] == ["rear_left", "rear_middle"]
    assert modificada.json()["metodo_pago"] == "transferencia"

    ajena = c.put(
        f"/solicitudes/{solicitud_id}",
        json={"cantidad_asientos": 1, "asientos_ids": ["front_right"], "metodo_pago": "efectivo"},
        headers=h_otro,
    )
    assert ajena.status_code == 403

    with main.db.conexion() as con:
        con.execute(
            "UPDATE solicitudes_reserva SET estado = 'aceptada' WHERE id = ?",
            (solicitud_id,),
        )
    confirmada = c.put(
        f"/solicitudes/{solicitud_id}",
        json={"cantidad_asientos": 1, "asientos_ids": ["front_right"], "metodo_pago": "efectivo"},
        headers=h_pasajero,
    )
    assert confirmada.status_code == 409



def test_cancelar_reserva_libera_el_asiento_y_permite_solicitarlo_de_nuevo():
    conductor = _registrar("conductor-asiento-libre@test.com")
    pasajero = _registrar("pasajero-asiento-libre@test.com")
    pasajero_nuevo = _registrar("pasajero-asiento-libre-2@test.com")
    assert conductor.status_code == 201 and pasajero.status_code == 201 and pasajero_nuevo.status_code == 201
    h_conductor = {"Authorization": "Bearer " + conductor.json()["token"]}
    h_pasajero = {"Authorization": "Bearer " + pasajero.json()["token"]}
    h_pasajero_nuevo = {"Authorization": "Bearer " + pasajero_nuevo.json()["token"]}

    with main.db.conexion() as con:
        conductor_id = _usuario_id_por_correo(con, "conductor-asiento-libre@test.com",)
        pasajero_id = _usuario_id_por_correo(con, "pasajero-asiento-libre@test.com",)
        pasajero_nuevo_id = _usuario_id_por_correo(con, "pasajero-asiento-libre-2@test.com",)
        for usuario_id, rol in (
            (conductor_id, "conductor"),
            (pasajero_id, "pasajero"),
            (pasajero_nuevo_id, "pasajero"),
        ):
            con.execute(
                "INSERT OR IGNORE INTO roles_usuario (usuario_id, rol) VALUES (?, ?)",
                (usuario_id, rol),
            )
        salida = (datetime.now(timezone.utc) + timedelta(days=4)).isoformat()
        creado = datetime.now(timezone.utc).isoformat()
        con.execute(
            """INSERT INTO viajes
               (id, conductor_id, fecha_salida, fecha_salida_local, origen_tipo, origen,
                destino_tipo, destino, asientos_totales, asientos_disponibles,
                precio_por_asiento, descripcion, acepta_paquetes, metodos_pago, estado, creado)
               VALUES (?, ?, ?, ?, 'lugar', 'Bell Ville', 'lugar', 'Villa María',
                       4, 4, 1500, '', 0, ?, 'publicado', ?)""",
            (
                "viaje-liberar-asiento",
                conductor_id,
                salida,
                salida[:10],
                '["efectivo","transferencia"]',
                creado,
            ),
        )

    ruta_viaje = "/viajes/viaje-liberar-asiento"
    body = {"cantidad_asientos": 1, "asientos_ids": ["front_right"], "metodo_pago": "transferencia"}

    primera = c.post(f"{ruta_viaje}/solicitudes", json=body, headers=h_pasajero)
    assert primera.status_code == 201
    primera_id = primera.json()["id"]
    bloqueado = c.get(ruta_viaje, headers=h_pasajero).json()
    assert "front_right" in bloqueado["asientos_bloqueados"]
    assert bloqueado["asientos_disponibles"] == 3

    cancelada_pendiente = c.post(f"/solicitudes/{primera_id}/cancelar", headers=h_pasajero)
    assert cancelada_pendiente.status_code == 200
    libre_tras_pendiente = c.get(ruta_viaje, headers=h_pasajero).json()
    assert "front_right" not in libre_tras_pendiente["asientos_bloqueados"]
    assert libre_tras_pendiente["asientos_disponibles"] == 4

    segunda = c.post(f"{ruta_viaje}/solicitudes", json=body, headers=h_pasajero)
    assert segunda.status_code == 201
    segunda_id = segunda.json()["id"]
    assert segunda.json()["asientos_ids"] == ["front_right"]

    decision = c.post(
        "/solicitudes/decision-masiva",
        json={"solicitud_ids": [segunda_id], "accion": "aceptar"},
        headers=h_conductor,
    )
    assert decision.status_code == 200 and decision.json()["resultados"][0]["ok"]
    ocupada = c.get(ruta_viaje, headers=h_pasajero).json()
    assert "front_right" in ocupada["asientos_ocupados"]
    assert "front_right" in ocupada["asientos_bloqueados"]
    assert ocupada["asientos_disponibles"] == 3

    cancelada_aceptada = c.post(f"/solicitudes/{segunda_id}/cancelar", headers=h_pasajero)
    assert cancelada_aceptada.status_code == 200
    libre_tras_aceptada = c.get(ruta_viaje, headers=h_pasajero).json()
    assert "front_right" not in libre_tras_aceptada["asientos_ocupados"]
    assert "front_right" not in libre_tras_aceptada["asientos_bloqueados"]
    assert libre_tras_aceptada["asientos_disponibles"] == 4

    tercera = c.post(f"{ruta_viaje}/solicitudes", json=body, headers=h_pasajero_nuevo)
    assert tercera.status_code == 201
    assert tercera.json()["asientos_ids"] == ["front_right"]
    vuelto_a_bloquear = c.get(ruta_viaje, headers=h_pasajero_nuevo).json()
    assert "front_right" in vuelto_a_bloquear["asientos_bloqueados"]
    assert vuelto_a_bloquear["asientos_disponibles"] == 3


def test_rutas_protegidas_y_google_invalido():
    assert c.get("/paquetes").status_code in (401, 403)
    assert c.put("/solicitudes/demo/punto-encuentro", json={"punto_encuentro": "Terminal"}).status_code in (401, 403)
    assert c.post("/auth/google", json={"id_token": "token-invalido-" + "x" * 64}).status_code in (401, 503)


def test_distribucion_asientos_segun_capacidad_y_modelo():
    for cantidad in (1, 2, 3, 4, 5, 8, 12):
        layout = main.viajes_api.generar_layout_asientos(cantidad, "Toyota Corolla")
        pasajeros = [asiento for asiento in layout if asiento["rol"] != "conductor"]
        conductores = [asiento for asiento in layout if asiento["rol"] == "conductor"]
        assert len(pasajeros) == cantidad
        assert len(conductores) == 1
        assert len({asiento["id"] for asiento in layout}) == len(layout)

    assert main.viajes_api.clasificar_tipo_vehiculo("Renault Trafic") == "utilitario"
    assert main.viajes_api.clasificar_tipo_vehiculo("Mercedes Sprinter") == "utilitario"
    assert main.viajes_api.clasificar_tipo_vehiculo("Chevrolet Spin") == "utilitario"
    assert main.viajes_api.clasificar_tipo_vehiculo("Transporte escolar") == "transporte"
    assert main.viajes_api.clasificar_tipo_vehiculo("Toyota Corolla") == "auto"

    plazas_trafic = main.viajes_api.generar_layout_asientos(8, "Renault Trafic")
    plazas_bus = main.viajes_api.generar_layout_asientos(16, "Transporte escolar")
    assert sum(asiento["rol"] != "conductor" for asiento in plazas_trafic) == 8
    assert sum(asiento["rol"] != "conductor" for asiento in plazas_bus) == 16
    assert any(asiento["id"] == "rear_middle_left" for asiento in plazas_bus)

    # Todos los asientos delanteros quedan debajo del parabrisas.
    plazas_auto = main.viajes_api.generar_layout_asientos(4, "Toyota Corolla")
    asiento_auto_estandar = next(asiento for asiento in plazas_auto if asiento["id"] == "rear_left")
    assert asiento_auto_estandar["width"] == 25.5
    delanteros = [asiento for asiento in plazas_auto if asiento["id"] in ("driver", "front_right")]
    assert len(delanteros) == 2
    assert all(0 < asiento["y"] <= 44.5 and asiento["width"] == 25.5 and asiento["y"] + asiento["height"] < 64 for asiento in delanteros), f"Delanteros: {delanteros!r}"

    # Las filas traseras permanecen rectas, cuadradas y dentro de la zona de cabina.
    for cantidad, modelo in ((4, "Toyota Corolla"), (5, "Toyota Corolla"), (8, "Toyota Corolla"),
                             (10, "Transporte escolar"), (12, "Renault Trafic")):
        layout = main.viajes_api.generar_layout_asientos(cantidad, modelo)
        tipo = main.viajes_api.clasificar_tipo_vehiculo(modelo)
        columnas = 4 if tipo == "transporte" else 3
        filas = math.ceil((cantidad - 1) / columnas)
        aspecto = main.viajes_api.calcular_aspecto_vehiculo(tipo, filas)
        delanteros_modelo = [asiento for asiento in layout if asiento["id"] in ("driver", "front_right")]
        traseros = [asiento for asiento in layout if asiento["id"].startswith("rear")]
        limite_delantero = max(asiento["y"] + asiento["height"] for asiento in delanteros_modelo)
        assert len(traseros) == cantidad - 1
        ancho_maximo = 17.5 if tipo == "transporte" else 25.5
        assert all(0 < asiento["width"] <= ancho_maximo for asiento in traseros)
        assert all(asiento["x"] >= 0 and asiento["x"] + asiento["width"] <= 100 for asiento in traseros)
        assert all(asiento["y"] > limite_delantero and asiento["y"] + asiento["height"] <= 100 for asiento in traseros)
        assert all(asiento["height"] > 0 for asiento in traseros)
        assert len({round(asiento["height"], 3) for asiento in traseros}) == 1
        assert len({round(asiento["y"], 3) for asiento in traseros}) == filas


if __name__ == "__main__":
    test_perfil_pagos_y_paquetes()
    test_cancelar_reserva_libera_el_asiento_y_permite_solicitarlo_de_nuevo()
    test_rutas_protegidas_y_google_invalido()
    test_distribucion_asientos_segun_capacidad_y_modelo()
    print("OK")



def test_solicitud_reserva_rechaza_viaje_completo_propio_duplicado_y_pasado():
    sufijo = uuid.uuid4().hex[:10]

    def crear_cuenta(rol):
        email = f"{rol}-{sufijo}@test.com"
        respuesta = _registrar(email)
        assert respuesta.status_code == 201
        with main.db.conexion() as con:
            usuario_id = _usuario_id_por_correo(con, email,)
        return email, usuario_id, {"Authorization": "Bearer " + respuesta.json()["token"]}

    _, conductor_id, h_conductor = crear_cuenta("conductor")
    _, pasajero_id, h_pasajero = crear_cuenta("pasajero")
    _, otro_pasajero_id, h_otro = crear_cuenta("otro-pasajero")
    ahora = datetime.now(timezone.utc)
    creado = ahora.isoformat()
    salida_futura = (ahora + timedelta(days=3)).isoformat()
    salida_pasada = (ahora - timedelta(hours=2)).isoformat()

    def insertar_viaje(viaje_id, propietario_id, salida, plazas=1):
        with main.db.conexion() as con:
            con.execute(
                """INSERT INTO viajes
                   (id, conductor_id, fecha_salida, fecha_salida_local, origen_tipo, origen,
                    destino_tipo, destino, asientos_totales, asientos_disponibles,
                    precio_por_asiento, descripcion, acepta_paquetes, metodos_pago, estado, creado)
                   VALUES (?, ?, ?, ?, 'lugar', 'Bell Ville', 'lugar', 'Villa María',
                           ?, ?, 1500, '', 0, ?, 'publicado', ?)""",
                (
                    viaje_id, propietario_id, salida, salida[:10], plazas, plazas,
                    '["efectivo","transferencia"]', creado,
                ),
            )

    insertar_viaje("viaje-completo-" + sufijo, conductor_id, salida_futura, plazas=1)
    ruta_completa = "/viajes/viaje-completo-" + sufijo + "/solicitudes"
    cuerpo = {
        "cantidad_asientos": 1,
        "asientos_ids": ["front_right"],
        "metodo_pago": "transferencia",
    }

    primera = c.post(ruta_completa, json=cuerpo, headers=h_pasajero)
    assert primera.status_code == 201

    duplicada = c.post(ruta_completa, json=cuerpo, headers=h_pasajero)
    assert duplicada.status_code == 409
    assert "solicitud" in duplicada.json()["detail"].lower()

    sin_plazas = c.post(ruta_completa, json=cuerpo, headers=h_otro)
    assert sin_plazas.status_code == 409
    assert "disponibles" in sin_plazas.json()["detail"].lower()

    viaje_propio_id = "viaje-propio-" + sufijo
    insertar_viaje(viaje_propio_id, pasajero_id, salida_futura, plazas=1)
    propio = c.post(
        f"/viajes/{viaje_propio_id}/solicitudes",
        json=cuerpo,
        headers=h_pasajero,
    )
    assert propio.status_code == 400
    assert "propio viaje" in propio.json()["detail"].lower()

    viaje_pasado_id = "viaje-pasado-" + sufijo
    insertar_viaje(viaje_pasado_id, conductor_id, salida_pasada, plazas=1)
    pasado = c.post(
        f"/viajes/{viaje_pasado_id}/solicitudes",
        json=cuerpo,
        headers=h_otro,
    )
    assert pasado.status_code == 409
    assert "ya no acepta reservas" in pasado.json()["detail"].lower()


def test_perfil_publico_no_expone_datos_privados_y_restringe_terceros():
    sufijo = uuid.uuid4().hex[:10]
    email = f"perfil-publico-{sufijo}@test.com"
    registro = _registrar(email, nombre_licencia="Ana Pérez")
    assert registro.status_code == 201
    cabecera = {"Authorization": "Bearer " + registro.json()["token"]}
    with main.db.conexion() as con:
        usuario_id = _usuario_id_por_correo(con, email,)

    actualizacion = c.put(
        "/me",
        json={"nombre": "Ana Pérez", "ciudad": "Bell Ville", "bio": "Viajes compartidos"},
        headers=cabecera,
    )
    assert actualizacion.status_code == 200

    propio = c.get(f"/usuarios/{usuario_id}/perfil-publico", headers=cabecera)
    assert propio.status_code == 200
    datos = propio.json()
    assert datos["usuario_id"] == usuario_id
    assert datos["nombre"] == "Ana Pérez"
    assert datos["ciudad"] == "Bell Ville"
    assert "email" not in datos
    assert "telefono" not in datos
    assert "fecha_nacimiento" not in datos
    assert "licencia" not in datos
    assert "patente" not in datos
    assert "metodos_pago" not in datos
    assert "latitud" not in datos and "longitud" not in datos

    email_otro = f"perfil-externo-{sufijo}@test.com"
    externo = _registrar(email_otro)
    assert externo.status_code == 201
    cabecera_externo = {"Authorization": "Bearer " + externo.json()["token"]}
    sin_relacion = c.get(f"/usuarios/{usuario_id}/perfil-publico", headers=cabecera_externo)
    assert sin_relacion.status_code == 403


def test_politica_mascotas_y_bebes_en_publicacion_y_reserva():
    sufijo = uuid.uuid4().hex[:10]
    conductor = _registrar(f"conductor-companeros-{sufijo}@test.com")
    pasajero = _registrar(f"pasajero-companeros-{sufijo}@test.com")
    assert conductor.status_code == 201 and pasajero.status_code == 201
    h_pasajero = {"Authorization": "Bearer " + pasajero.json()["token"]}

    with main.db.conexion() as con:
        conductor_id = _usuario_id_por_correo(con, f"conductor-companeros-{sufijo}@test.com",)
        pasajero_id = _usuario_id_por_correo(con, f"pasajero-companeros-{sufijo}@test.com",)
        con.execute("INSERT OR IGNORE INTO roles_usuario (usuario_id, rol) VALUES (?, 'conductor')", (conductor_id,))
        con.execute("INSERT OR IGNORE INTO roles_usuario (usuario_id, rol) VALUES (?, 'pasajero')", (pasajero_id,))
        salida = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
        creado = datetime.now(timezone.utc).isoformat()
        viaje_id = "viaje-companeros-" + sufijo
        con.execute(
            """INSERT INTO viajes
               (id, conductor_id, fecha_salida, fecha_salida_local, origen_tipo, origen,
                destino_tipo, destino, asientos_totales, asientos_disponibles,
                precio_por_asiento, descripcion, acepta_paquetes, tipo_vehiculo, metodos_pago,
                acepta_mascotas, condiciones_mascotas, acepta_bebes, condiciones_bebes, estado, creado)
               VALUES (?, ?, ?, ?, 'lugar', 'Bell Ville', 'lugar', 'Villa María',
                       3, 3, 1200, '', 0, 'auto', ?, 0, '', 1,
                       'Coordinar la sillita y el espacio antes de salir.', 'publicado', ?)""",
            (viaje_id, conductor_id, salida, salida[:10], '["efectivo","transferencia"]', creado),
        )

    detalle_viaje = c.get(f"/viajes/{viaje_id}", headers=h_pasajero)
    assert detalle_viaje.status_code == 200
    assert detalle_viaje.json()["acepta_mascotas"] is False
    assert detalle_viaje.json()["acepta_bebes"] is True

    mascota_rechazada = c.post(
        f"/viajes/{viaje_id}/solicitudes",
        json={
            "cantidad_asientos": 1,
            "asientos_ids": ["front_right"],
            "metodo_pago": "transferencia",
            "viaja_con_mascota": True,
            "cantidad_mascotas": 1,
            "detalle_mascotas": "Perro pequeño en transportadora",
        },
        headers=h_pasajero,
    )
    assert mascota_rechazada.status_code == 409
    assert "no acepta mascotas" in mascota_rechazada.json()["detail"].lower()

    reserva_bebe = c.post(
        f"/viajes/{viaje_id}/solicitudes",
        json={
            "cantidad_asientos": 1,
            "asientos_ids": ["front_right"],
            "metodo_pago": "transferencia",
            "viaja_con_bebe": True,
            "cantidad_bebes": 1,
            "detalle_bebes": "Bebé de 10 meses; sillita infantil coordinada.",
            "confirmo_condiciones_bebe": True,
        },
        headers=h_pasajero,
    )
    assert reserva_bebe.status_code == 201
    assert reserva_bebe.json()["viaja_con_bebe"] is True
    assert reserva_bebe.json()["cantidad_bebes"] == 1
    assert reserva_bebe.json()["detalle_bebes"] == "Bebé de 10 meses; sillita infantil coordinada."
    assert reserva_bebe.json()["confirmo_condiciones_bebe"] is True


def test_confirmacion_cobro_persistente_por_asiento_y_conductor():
    sufijo = uuid.uuid4().hex[:10]
    def crear_cuenta(nombre):
        respuesta = _registrar(f"{nombre}-{sufijo}@test.com")
        assert respuesta.status_code == 201
        token = {"Authorization": "Bearer " + respuesta.json()["token"]}
        with main.db.conexion() as con:
            usuario_id = _usuario_id_por_correo(con, f"{nombre}-{sufijo}@test.com",)
        return usuario_id, token

    conductor_id, h_conductor = crear_cuenta("conductor-cobro")
    pasajero_id, _ = crear_cuenta("pasajero-cobro")
    otro_conductor_id, h_otro = crear_cuenta("otro-conductor-cobro")
    viaje_id = "viaje-cobro-" + sufijo
    solicitud_id = "solicitud-cobro-" + sufijo
    ahora = datetime.now(timezone.utc).isoformat()
    salida = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()

    with main.db.conexion() as con:
        con.execute("INSERT OR IGNORE INTO roles_usuario (usuario_id, rol) VALUES (?, 'conductor')", (conductor_id,))
        con.execute("INSERT OR IGNORE INTO roles_usuario (usuario_id, rol) VALUES (?, 'conductor')", (otro_conductor_id,))
        con.execute(
            """INSERT INTO viajes
               (id, conductor_id, fecha_salida, fecha_salida_local, origen_tipo, origen,
                destino_tipo, destino, asientos_totales, asientos_disponibles,
                precio_por_asiento, descripcion, acepta_paquetes, metodos_pago, estado, creado)
               VALUES (?, ?, ?, ?, 'lugar', 'Bell Ville', 'lugar', 'Villa María',
                       2, 0, 1500, '', 0, '["efectivo"]', 'completo', ?)""",
            (viaje_id, conductor_id, salida, salida[:10], ahora),
        )
        con.execute(
            """INSERT INTO solicitudes_reserva
               (id, viaje_id, pasajero_id, cantidad_asientos, estado, creado, actualizado)
               VALUES (?, ?, ?, 2, 'aceptada', ?, ?)""",
            (solicitud_id, viaje_id, pasajero_id, ahora, ahora),
        )

    primer_asiento = c.post(
        f"/viajes/{viaje_id}/cobros/{solicitud_id}/confirmar",
        headers=h_conductor,
    )
    assert primer_asiento.status_code == 200
    primer_resultado = primer_asiento.json()
    assert primer_resultado["estado"] == "pagado"
    assert primer_resultado["importe"] == 1500
    assert primer_resultado["confirmado_por"] == conductor_id
    assert primer_resultado["repetido"] is False

    repetido = c.post(
        f"/viajes/{viaje_id}/cobros/{solicitud_id}/confirmar",
        headers=h_conductor,
    )
    assert repetido.status_code == 200
    assert repetido.json()["id"] == primer_resultado["id"]
    assert repetido.json()["confirmado_en"] == primer_resultado["confirmado_en"]
    assert repetido.json()["repetido"] is True

    acompanante = c.post(
        f"/viajes/{viaje_id}/cobros/{solicitud_id}:asiento:2/confirmar",
        headers=h_conductor,
    )
    assert acompanante.status_code == 200
    assert acompanante.json()["pasajero_id"] == solicitud_id + ":asiento:2"

    no_es_propietario = c.post(
        f"/viajes/{viaje_id}/cobros/{solicitud_id}/confirmar",
        headers=h_otro,
    )
    assert no_es_propietario.status_code == 404

    with main.db.conexion() as con:
        confirmaciones = con.execute(
            """SELECT asiento_numero, pasajero_id, conductor_id, importe
               FROM confirmaciones_cobro WHERE viaje_id = ? ORDER BY asiento_numero""",
            (viaje_id,),
        ).fetchall()
    assert len(confirmaciones) == 2
    assert [fila["asiento_numero"] for fila in confirmaciones] == [1, 2]
    assert all(fila["pasajero_id"] == pasajero_id for fila in confirmaciones)
    assert all(fila["conductor_id"] == conductor_id for fila in confirmaciones)
    assert all(fila["importe"] == 1500 for fila in confirmaciones)

    # El endpoint del QR reconstruye el estado desde la persistencia, no desde el teléfono.
    with main.db.conexion() as con:
        con.execute(
            """INSERT INTO metodos_pago
               (id, usuario_id, tipo, titular, ultimos4, marca, principal, creado, finalidad)
               VALUES (?, ?, 'mercadopago', ?, '0000', 'Mercado Pago', 1, ?, 'cobro')""",
            ("metodo-cobro-" + sufijo, conductor_id,
             "https://link.mercadopago.com.ar/ruta-compartida-test", int(datetime.now(timezone.utc).timestamp())),
        )
    qr = c.post(f"/viajes/{viaje_id}/qr-cobro", headers=h_conductor)
    assert qr.status_code == 200
    assert qr.json()["estados_pago"] == {
        solicitud_id: "pagado",
        solicitud_id + ":asiento:2": "pagado",
    }
