# Archivo: backend/test_seed_demo.py
# Responsabilidad: Verifica el comportamiento de «test seed demo».
# Diseño de sistemas: Test Pyramid / Arrange-Act-Assert.
# Principio SOLID: SRP: un comportamiento observable por prueba.
# @ruta-compartida-doc:v1:start
# @ruta-compartida-doc:v1:end

from __future__ import annotations

import importlib
import os
import runpy
import sqlite3
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path


SCRIPT_SEED = Path(__file__).resolve().with_name("seed_demo.py")


def verificar_conteos(ruta_db: Path) -> tuple[int, ...]:
    """Cuenta las entidades demo para detectar duplicados en cualquier módulo."""
    tablas = (
        ("usuarios", "google_id"),
        ("viajes", "id"),
        ("eventos", "id"),
        ("solicitudes_reserva", "id"),
        ("conversaciones", "id"),
        ("conversaciones_amigos", "id"),
        ("mensajes", "id"),
        ("mensajes_amigos", "id"),
        ("notificaciones", "id"),
        ("paradas_viaje", "id"),
        ("calificaciones", "id"),
        ("paquetes", "id"),
        ("amistades", "id"),
        ("invitaciones_amigos", "id"),
    )
    conteos: list[int] = []
    with sqlite3.connect(ruta_db) as con:
        for tabla, columna in tablas:
            prefijo = "local-demo-%" if tabla == "usuarios" else "demo-%"
            conteos.append(int(con.execute(
                f"SELECT COUNT(*) FROM {tabla} WHERE {columna} LIKE ?",
                (prefijo,),
            ).fetchone()[0]))

    usuarios, viajes, eventos = conteos[:3]
    if usuarios < 10 or viajes < 12 or eventos < 3:
        raise AssertionError(
            f"Seed incompleto: usuarios={usuarios}, viajes={viajes}, eventos={eventos}."
        )
    return tuple(conteos)

def verificar_correos_demo_cifrados(ruta_db: Path) -> None:
    """Comprueba que los correos de las cuentas demo estén cifrados en todas las tablas de identidad."""
    from modulos.identidad.cifrado_correo import correo_legible

    with sqlite3.connect(ruta_db) as con:
        con.row_factory = sqlite3.Row
        usuarios = con.execute(
            "SELECT email, email_hash FROM usuarios WHERE google_id LIKE 'local-demo-%'"
        ).fetchall()
        credenciales = con.execute(
            "SELECT email, email_hash FROM credenciales WHERE usuario_id LIKE 'local-demo-%'"
        ).fetchall()

    for tabla, filas in (("usuarios", usuarios), ("credenciales", credenciales)):
        if not filas:
            raise AssertionError(f"No hay correos demo en {tabla}.")
        for fila in filas:
            if not str(fila["email"]).startswith("enc:v1:") or not fila["email_hash"]:
                raise AssertionError(f"Hay un correo demo sin cifrar en {tabla}.")
            if not correo_legible(fila["email"]).endswith("@rutacompartida.demo"):
                raise AssertionError(f"El correo demo cifrado no se pudo recuperar desde {tabla}.")


def verificar_viaje_bell_ville_disponible(ruta_db: Path) -> None:
    """El seed debe dejar el viaje de Bell Ville futuro, publicado y con plazas libres."""
    with sqlite3.connect(ruta_db) as con:
        viaje = con.execute(
            """SELECT estado, fecha_salida, asientos_totales, asientos_disponibles
               FROM viajes WHERE id = 'demo-viaje-vm-bell-ville'"""
        ).fetchone()
        reserva = con.execute(
            """SELECT estado, cantidad_asientos FROM solicitudes_reserva
               WHERE id = 'demo-reserva-pendiente'
                 AND viaje_id = 'demo-viaje-vm-bell-ville'"""
        ).fetchone()
        reservas_demo_adicionales = int(con.execute(
            """SELECT COUNT(*) FROM solicitudes_reserva
               WHERE viaje_id = 'demo-viaje-vm-bell-ville'
                 AND id != 'demo-reserva-pendiente'
                 AND pasajero_id LIKE 'local-demo-%'
                 AND estado IN ('pendiente', 'aceptada')"""
        ).fetchone()[0])

        asientos_normalizados = int(con.execute(
            """SELECT COUNT(*) FROM solicitudes_asientos_activos
               WHERE solicitud_id = 'demo-reserva-pendiente'
                 AND viaje_id = 'demo-viaje-vm-bell-ville'"""
        ).fetchone()[0])

    if not viaje:
        raise AssertionError("No se sembró demo-viaje-vm-bell-ville.")
    estado, fecha_salida, asientos_totales, asientos_disponibles = viaje
    salida = datetime.fromisoformat(fecha_salida.replace("Z", "+00:00"))
    if salida.tzinfo is None:
        salida = salida.replace(tzinfo=timezone.utc)
    if estado != "publicado":
        raise AssertionError(f"El viaje Bell Ville no está publicado: estado={estado}.")
    if salida <= datetime.now(timezone.utc):
        raise AssertionError(f"El viaje Bell Ville no está en el futuro: salida={fecha_salida}.")
    if int(asientos_totales) != 4 or int(asientos_disponibles) != 2:
        raise AssertionError(
            f"Bell Ville tiene una solicitud activa de dos plazas y debería dejar 2/4 disponibles; "
            f"tiene {asientos_disponibles}/{asientos_totales}."
        )
    if not reserva or reserva[0] != "pendiente" or int(reserva[1]) != 2:
        raise AssertionError(f"La solicitud demo de Bell Ville no quedó estable: {reserva!r}.")
    if asientos_normalizados != int(reserva[1]):
        raise AssertionError(
            "La solicitud demo no tiene una asignación normalizada por cada asiento."
        )
    if reservas_demo_adicionales:
        raise AssertionError(
            f"Quedaron {reservas_demo_adicionales} reservas activas extra de cuentas demo en Bell Ville."
        )
    # El contador persistido ya descuenta las plazas activas; no se vuelven a
    # descontar al validar el resultado del seed.
    plazas_libres = int(asientos_disponibles)
    if plazas_libres != int(asientos_totales) - int(reserva[1]):
        raise AssertionError(
            f"Bell Ville no refleja las plazas bloqueadas: {plazas_libres} libres."
        )


def verificar_viajes_demo_reservables(ruta_db: Path) -> None:
    """Los recorridos destinados a la búsqueda empiezan publicados y con lugares libres."""
    ids = (
        "demo-viaje-busqueda-vm-cordoba",
        "demo-viaje-busqueda-vm-leones",
        "demo-viaje-busqueda-leones-cordoba",
        "demo-viaje-busqueda-cordoba-vm",
    )
    marcadores = ", ".join("?" for _ in ids)
    with sqlite3.connect(ruta_db) as con:
        filas = con.execute(
            f"""SELECT id, estado, fecha_salida, precio_por_asiento,
                       asientos_totales, asientos_disponibles
                FROM viajes WHERE id IN ({marcadores})""",
            ids,
        ).fetchall()
        reservas_activas = int(con.execute(
            f"""SELECT COUNT(*) FROM solicitudes_reserva
                WHERE viaje_id IN ({marcadores}) AND estado IN ('pendiente', 'aceptada')""",
            ids,
        ).fetchone()[0])

    por_id = {fila[0]: fila for fila in filas}
    faltantes = sorted(set(ids) - set(por_id))
    if faltantes:
        raise AssertionError("Faltan viajes listos para reservar: " + ", ".join(faltantes))
    ahora = datetime.now(timezone.utc)
    for viaje_id, estado, fecha_salida, precio, total, disponibles in filas:
        salida = datetime.fromisoformat(str(fecha_salida).replace("Z", "+00:00"))
        if salida.tzinfo is None:
            salida = salida.replace(tzinfo=timezone.utc)
        if estado != "publicado" or salida <= ahora or float(precio) <= 0:
            raise AssertionError(
                f"{viaje_id} no es un viaje futuro, publicado y con precio: "
                f"estado={estado}, salida={fecha_salida}, precio={precio}."
            )
        if int(total) < 1 or int(disponibles) != int(total):
            raise AssertionError(
                f"{viaje_id} debe iniciar con todos sus lugares libres: {disponibles}/{total}."
            )
    if reservas_activas:
        raise AssertionError(
            f"Los viajes de búsqueda deben iniciar sin reservas activas; hay {reservas_activas}."
        )


def verificar_horarios_encuentro_coherentes(ruta_db: Path) -> None:
    """Cada hora de encuentro sale de la salida persistida del viaje menos su margen."""
    esperados = {
        ("demo-reserva-aceptada", 0): 15,
        ("demo-reserva-mateo-pendiente-trigo-franco", 0): 20,
        ("demo-reserva-mateo-pendiente-trigo-franco", 1): 10,
        ("demo-reserva-mateo-pendiente-trigo-sofia", 0): 15,
        ("demo-reserva-mateo-pendiente-leones", 0): 15,
        ("demo-reserva-mateo-aceptada-bruno", 0): 20,
        ("demo-reserva-mateo-aceptada-bruno", 1): 10,
    }
    with sqlite3.connect(ruta_db) as con:
        con.row_factory = sqlite3.Row
        filas = con.execute(
            """SELECT e.solicitud_id, e.pasajero_indice, e.hora_encuentro,
                      v.fecha_salida
               FROM solicitudes_encuentros_pasajeros e
               JOIN solicitudes_reserva s ON s.id = e.solicitud_id
               JOIN viajes v ON v.id = s.viaje_id
               WHERE e.solicitud_id IN (
                 'demo-reserva-aceptada',
                 'demo-reserva-mateo-pendiente-trigo-franco',
                 'demo-reserva-mateo-pendiente-trigo-sofia',
                 'demo-reserva-mateo-pendiente-leones',
                 'demo-reserva-mateo-aceptada-bruno'
               )"""
        ).fetchall()

    vistos: set[tuple[str, int]] = set()
    zona_argentina = timezone(timedelta(hours=-3))
    for fila in filas:
        clave = (str(fila["solicitud_id"]), int(fila["pasajero_indice"]))
        minutos_antes = esperados.get(clave)
        if minutos_antes is None:
            continue
        salida = datetime.fromisoformat(
            str(fila["fecha_salida"]).replace("Z", "+00:00")
        )
        if salida.tzinfo is None:
            salida = salida.replace(tzinfo=timezone.utc)
        hora_esperada = (
            salida.astimezone(zona_argentina) - timedelta(minutes=minutos_antes)
        ).strftime("%H:%M")
        if str(fila["hora_encuentro"]) != hora_esperada:
            raise AssertionError(
                f"Encuentro desfasado en {clave}: {fila['hora_encuentro']} "
                f"no coincide con {hora_esperada} (salida {fila['fecha_salida']})."
            )
        vistos.add(clave)

    faltantes = sorted(set(esperados) - vistos)
    if faltantes:
        raise AssertionError("Faltan encuentros demo: " + ", ".join(map(str, faltantes)))


def verificar_paquete_demo_disponible(ruta_db: Path) -> None:
    """El seed debe crear un paquete que pueda solicitarse y pagar su seña."""
    with sqlite3.connect(ruta_db) as con:
        paquete = con.execute(
            """SELECT p.estado, p.estado_pago_sena, p.metodo_pago_sena,
                      v.acepta_paquetes, v.estado, v.fecha_salida
               FROM paquetes p JOIN viajes v ON v.id = p.viaje_id
               WHERE p.id = 'demo-paquete-pendiente'"""
        ).fetchone()

    if not paquete:
        raise AssertionError("No se sembró demo-paquete-pendiente.")
    estado, estado_pago, metodo, acepta_paquetes, estado_viaje, fecha_salida = paquete
    if estado != "pendiente_pago" or estado_pago != "pendiente" or metodo != "mercadopago":
        raise AssertionError(
            "El paquete demo debe quedar esperando una seña real: "
            f"estado={estado!r}, pago={estado_pago!r}, método={metodo!r}."
        )
    salida = datetime.fromisoformat(fecha_salida.replace("Z", "+00:00"))
    if salida.tzinfo is None:
        salida = salida.replace(tzinfo=timezone.utc)
    if not acepta_paquetes or estado_viaje != "publicado" or salida <= datetime.now(timezone.utc):
        raise AssertionError(
            "El viaje del paquete demo debe estar publicado, aceptar paquetes y salir en el futuro."
        )


def verificar_matriz_escenarios(ruta_db: Path) -> None:
    """Comprueba estados de viaje/reserva y variantes de mascotas, bebés y paradas."""
    with sqlite3.connect(ruta_db) as con:
        estados_viaje = dict(con.execute(
            "SELECT id, estado FROM viajes WHERE id LIKE 'demo-viaje-%'"
        ).fetchall())
        estados_reserva = {
            fila[0] for fila in con.execute(
                "SELECT DISTINCT estado FROM solicitudes_reserva WHERE id LIKE 'demo-reserva-%'"
            ).fetchall()
        }
        opciones = con.execute(
            """SELECT acepta_mascotas, acepta_bebes, tipo_vehiculo
               FROM viajes WHERE id IN ('demo-viaje-mascotas', 'demo-viaje-familia', 'demo-viaje-trafic')
               ORDER BY id"""
        ).fetchall()
        detalle_mascota = con.execute(
            """SELECT viaja_con_mascota, cantidad_mascotas FROM solicitudes_reserva
               WHERE id = 'demo-reserva-mascota'"""
        ).fetchone()
        detalle_bebe = con.execute(
            """SELECT viaja_con_bebe, cantidad_bebes, confirmo_condiciones_bebe
               FROM solicitudes_reserva WHERE id = 'demo-reserva-bebe'"""
        ).fetchone()
        paradas = int(con.execute(
            "SELECT COUNT(*) FROM paradas_viaje WHERE viaje_id = 'demo-viaje-mascotas'"
        ).fetchone()[0])
        calificaciones = int(con.execute(
            "SELECT COUNT(*) FROM calificaciones WHERE id = 'demo-calificacion-finalizada'"
        ).fetchone()[0])
        viaje_sin_gps = con.execute(
            """SELECT origen_latitud, origen_longitud, destino_latitud, destino_longitud
               FROM viajes WHERE id = 'demo-viaje-sin-coordenadas'"""
        ).fetchone()

    esperados = {
        "demo-viaje-completo": "completo",
        "demo-viaje-cancelado": "cancelado",
        "demo-viaje-finalizado": "finalizado",
        "demo-viaje-mascotas": "publicado",
        "demo-viaje-familia": "publicado",
    }
    for viaje_id, estado in esperados.items():
        if estados_viaje.get(viaje_id) != estado:
            raise AssertionError(
                f"Escenario {viaje_id}: se esperaba {estado}, se obtuvo {estados_viaje.get(viaje_id)!r}."
            )
    if not {"pendiente", "aceptada", "rechazada", "cancelada"}.issubset(estados_reserva):
        raise AssertionError(f"Faltan estados de reserva demo: {estados_reserva!r}.")
    if len(opciones) != 3 or not any(int(fila[0]) == 1 for fila in opciones) or not any(int(fila[1]) == 1 for fila in opciones):
        raise AssertionError("No se sembraron variantes de aceptación de mascotas y bebés.")
    if not detalle_mascota or tuple(map(int, detalle_mascota)) != (1, 1):
        raise AssertionError(f"Falta el detalle de mascota en la reserva: {detalle_mascota!r}.")
    if not detalle_bebe or tuple(map(int, detalle_bebe)) != (1, 1, 1):
        raise AssertionError(f"Falta la confirmación de condiciones para bebé: {detalle_bebe!r}.")
    if paradas < 1 or calificaciones < 1:
        raise AssertionError("Faltan paradas o calificaciones del historial demo.")
    if viaje_sin_gps is None or any(valor is not None for valor in viaje_sin_gps):
        raise AssertionError("El viaje sin GPS debe conservarse sin coordenadas para probar la vista de lista.")


def verificar_script_arranque_envia_fecha_nacimiento() -> None:
    """El verificador de iniciar_todo debe reutilizar la fecha guardada en la cuenta demo."""
    script = SCRIPT_SEED.parents[1] / "iniciar_todo.sh"
    contenido = script.read_text(encoding="utf-8")
    bloque = contenido.split("<<'PYSEEDAPI'", 1)[1].split("\nPYSEEDAPI", 1)[0]
    if 'SELECT fecha_nacimiento FROM usuarios' not in bloque:
        raise AssertionError("El verificador de inicio no consulta la fecha de nacimiento demo.")
    if '"fecha_nacimiento": usuario_demo["fecha_nacimiento"]' not in bloque:
        raise AssertionError("El verificador de inicio no envía fecha_nacimiento al login.")


def verificar_fechas_nacimiento_demo(ruta_db: Path) -> None:
    """Todas las cuentas creadas por el seed tienen una fecha ficticia persistida."""
    with sqlite3.connect(ruta_db) as con:
        filas = con.execute(
            "SELECT google_id, fecha_nacimiento FROM usuarios WHERE google_id LIKE 'local-demo-%'"
        ).fetchall()
    if len(filas) < 10 or any(not fila[1] for fila in filas):
        raise AssertionError("Hay cuentas demo sin fecha_nacimiento para autenticar por API.")

    # Estos siete usuarios se crean desde escenarios.py sin fecha explícita.
    ids_escenarios = {
        "local-demo-conductor-mascotas",
        "local-demo-conductor-familia",
        "local-demo-conductor-trafic",
        "local-demo-pasajero-tres",
        "local-demo-pasajero-cuatro",
        "local-demo-pasajero-cinco",
        "local-demo-pasajero-seis",
    }
    por_id = {fila[0]: fila[1] for fila in filas}
    faltantes = sorted(
        usuario_id for usuario_id in ids_escenarios
        if not por_id.get(usuario_id)
    )
    if faltantes:
        raise AssertionError(
            "Los usuarios de escenarios no recibieron fecha_nacimiento: "
            + ", ".join(faltantes)
        )


def verificar_viajes_visibles_por_api(probar_reserva: bool = False) -> None:
    """Comprueba la búsqueda móvil y, opcionalmente, crea una reserva real de prueba."""
    # Evita que el test dependa de credenciales de Google o JWT del entorno del desarrollador.
    os.environ["GOOGLE_CLIENT_ID"] = os.environ.get("GOOGLE_CLIENT_ID") or "web-client-id"
    os.environ["JWT_SECRET"] = os.environ.get("JWT_SECRET") or ("x" * 32)
    api = importlib.import_module("app")
    import db

    with db.conexion() as con:
        pasajero_demo = con.execute(
            "SELECT fecha_nacimiento FROM usuarios WHERE google_id = ?",
            ("local-demo-pasajero",),
        ).fetchone()
        conductor_demo = con.execute(
            "SELECT fecha_nacimiento FROM usuarios WHERE google_id = ?",
            ("local-demo-conductor",),
        ).fetchone()
    if not pasajero_demo or not pasajero_demo["fecha_nacimiento"]:
        raise AssertionError("El pasajero demo no tiene fecha_nacimiento persistida.")
    if not conductor_demo or not conductor_demo["fecha_nacimiento"]:
        raise AssertionError("El conductor demo no tiene fecha_nacimiento persistida.")

    from fastapi.testclient import TestClient

    with TestClient(api.app) as cliente:
        login = cliente.post(
            "/mobile/auth/login",
            json={
                "email": "pasajero@rutacompartida.demo",
                "password": "RutaDemo2026!",
                "fecha_nacimiento": pasajero_demo["fecha_nacimiento"],
            },
        )
        if login.status_code != 200:
            raise AssertionError(
                f"El login demo falló: HTTP {login.status_code} {login.text}"
            )
        token = login.json().get("token") or login.json().get("access_token")
        if not token:
            raise AssertionError("El login demo no devolvió un token.")

        respuesta = cliente.get(
            "/mobile/viajes",
            headers={"Authorization": f"Bearer {token}"},
        )
        if respuesta.status_code != 200:
            raise AssertionError(
                f"La API móvil falló: HTTP {respuesta.status_code} {respuesta.text}"
            )
        viajes = respuesta.json().get("viajes", [])
        recibidos = {
            str(viaje.get("id", ""))
            for viaje in viajes
            if str(viaje.get("id", "")).startswith("demo-viaje-")
        }
        esperados = {
            "demo-viaje-vm-cordoba",
            "demo-viaje-trigo-ida",
            "demo-viaje-trigo-vuelta",
            "demo-viaje-vm-bell-ville",
            "demo-viaje-leones-cordoba",
            "demo-viaje-cordoba-leones",
            "demo-viaje-leones-villa-maria",
            "demo-viaje-leones-bell-ville",
            "demo-viaje-bell-ville-leones",
            "demo-viaje-leones-rosario",
            "demo-viaje-villa-maria-leones",
            "demo-viaje-busqueda-vm-cordoba",
            "demo-viaje-busqueda-vm-leones",
            "demo-viaje-busqueda-leones-cordoba",
            "demo-viaje-busqueda-cordoba-vm",
        }
        faltantes = sorted(esperados - recibidos)
        if faltantes:
            raise AssertionError(
                "La API móvil no muestra estos viajes demo: " + ", ".join(faltantes)
            )

        if probar_reserva:
            reserva = cliente.post(
                "/mobile/viajes/demo-viaje-busqueda-vm-cordoba/solicitudes",
                headers={
                    "Authorization": f"Bearer {token}",
                    "Idempotency-Key": "seed-demo-reserva-smoke-test",
                },
                json={
                    "cantidad_asientos": 1,
                    "motivo_viaje": "otro",
                },
            )
            if reserva.status_code != 201:
                raise AssertionError(
                    "El pasajero demo no pudo reservar un viaje de búsqueda: "
                    f"HTTP {reserva.status_code} {reserva.text}"
                )
            datos_reserva = reserva.json()
            if not datos_reserva.get("id") or datos_reserva.get("estado") != "pendiente":
                raise AssertionError(
                    "La reserva de prueba no quedó pendiente: " + str(datos_reserva)
                )

        # La API debe permitir solicitar un envío demo, pero no considerarlo listo
        # para trasladar hasta que Mercado Pago confirme la seña.
        respuesta_paquete = cliente.post(
            "/mobile/paquetes",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "viaje_id": "demo-viaje-vm-cordoba",
                "viaje_resumen": "Villa María → Córdoba · prueba",
                "descripcion": "Paquete de prueba automatizada",
                "tamano": "chico",
                "peso_kg": 1.0,
                "destinatario": "Destinatario Demo",
                "telefono_dest": "3515550101",
                "metodo_pago_sena": "mercadopago",
            },
        )
        if respuesta_paquete.status_code != 201:
            raise AssertionError(
                "La API móvil no permite solicitar un paquete demo: "
                f"HTTP {respuesta_paquete.status_code} {respuesta_paquete.text}"
            )
        datos_paquete = respuesta_paquete.json()
        if datos_paquete.get("estado") != "pendiente_pago" or datos_paquete.get("estado_pago_sena") != "pendiente":
            raise AssertionError(
                "El paquete nuevo debe esperar el pago de la seña; "
                f"se recibió estado={datos_paquete.get('estado')!r}, "
                f"pago={datos_paquete.get('estado_pago_sena')!r}."
            )
        # La cuenta del conductor debe recibir el envío, pero no puede moverlo
        # de estado mientras la seña siga pendiente.
        login_conductor = cliente.post(
            "/mobile/auth/login",
            json={
                "email": "conductor@rutacompartida.demo",
                "password": "RutaDemo2026!",
                "fecha_nacimiento": conductor_demo["fecha_nacimiento"],
            },
        )
        if login_conductor.status_code != 200:
            raise AssertionError(
                "El login del conductor demo falló: "
                f"HTTP {login_conductor.status_code} {login_conductor.text}"
            )
        token_conductor = login_conductor.json().get("token") or login_conductor.json().get("access_token")
        if not token_conductor:
            raise AssertionError("El login del conductor demo no devolvió un token.")
        headers_conductor = {"Authorization": f"Bearer {token_conductor}"}
        id_paquete = str(datos_paquete["id"])

        recibidos = cliente.get("/mobile/paquetes/recibidos", headers=headers_conductor)
        if recibidos.status_code != 200:
            raise AssertionError(
                "El conductor no puede consultar sus envíos: "
                f"HTTP {recibidos.status_code} {recibidos.text}"
            )
        if id_paquete not in {str(p.get("id")) for p in recibidos.json()}:
            raise AssertionError("El envío solicitado no aparece en los envíos recibidos del conductor.")

        intento_sin_sena = cliente.post(
            f"/mobile/paquetes/{id_paquete}/estado",
            headers=headers_conductor,
            json={"estado": "aceptado"},
        )
        if intento_sin_sena.status_code != 409:
            raise AssertionError(
                "El backend debe impedir aceptar un paquete sin seña pagada; "
                f"respondió HTTP {intento_sin_sena.status_code}."
            )

        # Simula en la base de pruebas la confirmación validada de Mercado Pago;
        # no se hace ningún cobro real desde esta prueba automática.
        import db
        # El ledger trata los IDs del proveedor como globalmente únicos.
        # Cada ejecución usa un identificador exclusivo vinculado al paquete creado.
        pago_demo_id = f"pago-aprobado-de-prueba-{id_paquete}"
        if not db.confirmar_sena_paquete(id_paquete, pago_demo_id):
            raise AssertionError("No se pudo preparar la seña pagada para probar el flujo del conductor.")

        aceptar = cliente.post(
            f"/mobile/paquetes/{id_paquete}/estado",
            headers=headers_conductor,
            json={"estado": "aceptado"},
        )
        if aceptar.status_code != 200:
            raise AssertionError(
                "El conductor no pudo aceptar el envío con seña pagada: "
                f"HTTP {aceptar.status_code} {aceptar.text}"
            )
        estado_aceptado = next((p for p in aceptar.json() if str(p.get("id")) == id_paquete), None)
        if not estado_aceptado or estado_aceptado.get("estado") != "aceptado":
            raise AssertionError("El envío no quedó en estado aceptado después de verificar la seña.")

        entregar = cliente.post(
            f"/mobile/paquetes/{id_paquete}/estado",
            headers=headers_conductor,
            json={"estado": "entregado"},
        )
        if entregar.status_code != 200:
            raise AssertionError(
                "El conductor no pudo marcar el envío como entregado: "
                f"HTTP {entregar.status_code} {entregar.text}"
            )
        estado_entregado = next((p for p in entregar.json() if str(p.get("id")) == id_paquete), None)
        if not estado_entregado or estado_entregado.get("estado") != "entregado":
            raise AssertionError("El paquete no quedó en estado entregado.")


def main() -> None:
    # El cifrado de correos requiere un secreto de prueba antes de inicializar la base.
    os.environ.setdefault("JWT_SECRET", "test-only-jwt-secret-not-for-production-0123456789-abcdef")
    # Este test fuerza una base efímera y no hereda accidentalmente credenciales remotas.
    # Las variables vacías impiden que python-dotenv cargue una URI remota del .env local.
    os.environ["APP_ENV"] = "test"
    os.environ["DATABASE_URL"] = ""
    os.environ["SUPABASE_DB_URL"] = ""
    os.environ.pop("SEED_DEMO_ALLOW_REMOTE", None)

    with tempfile.TemporaryDirectory(prefix="ruta-compartida-seed-") as temporal:
        ruta_db = Path(temporal) / "ejemplos.db"
        os.environ["DB_PATH"] = str(ruta_db)

        runpy.run_path(str(SCRIPT_SEED), run_name="__main__")
        primer_conteo = verificar_conteos(ruta_db)
        verificar_correos_demo_cifrados(ruta_db)
        verificar_fechas_nacimiento_demo(ruta_db)
        verificar_viaje_bell_ville_disponible(ruta_db)
        verificar_paquete_demo_disponible(ruta_db)
        verificar_matriz_escenarios(ruta_db)
        verificar_viajes_demo_reservables(ruta_db)
        verificar_horarios_encuentro_coherentes(ruta_db)
        verificar_script_arranque_envia_fecha_nacimiento()
        verificar_viajes_visibles_por_api(probar_reserva=True)

        runpy.run_path(str(SCRIPT_SEED), run_name="__main__")
        segundo_conteo = verificar_conteos(ruta_db)
        verificar_correos_demo_cifrados(ruta_db)
        verificar_fechas_nacimiento_demo(ruta_db)
        verificar_viaje_bell_ville_disponible(ruta_db)
        verificar_paquete_demo_disponible(ruta_db)
        verificar_matriz_escenarios(ruta_db)
        verificar_viajes_demo_reservables(ruta_db)
        verificar_horarios_encuentro_coherentes(ruta_db)
        verificar_script_arranque_envia_fecha_nacimiento()
        verificar_viajes_visibles_por_api()

        if primer_conteo != segundo_conteo:
            raise AssertionError(
                f"La seed duplicó o alteró registros: {primer_conteo} → {segundo_conteo}."
            )

        print(
            "[OK] Seed persistido e idempotente: "
            f"{segundo_conteo[0]} usuarios, {segundo_conteo[1]} viajes, "
            f"{segundo_conteo[2]} eventos, {segundo_conteo[3]} reservas y "
            f"{segundo_conteo[8]} notificaciones. Todas las tablas demo conservaron sus conteos."
        )


if __name__ == "__main__":
    main()
