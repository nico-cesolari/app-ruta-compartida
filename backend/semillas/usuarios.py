# Archivo: backend/semillas/usuarios.py
"""Persistencia de las cuentas, credenciales, vehículos y cobros demo."""
from __future__ import annotations

import hashlib
import sqlite3
from datetime import timedelta

from .configuracion import AHORA, CONTRASENA_DEMO, IMAGEN_DEMO, ITERACIONES_HASH
from .fechas import iso
from .datos import DatosDemo, FECHA_NACIMIENTO_DEMO
from modulos.identidad.cifrado_correo import preparar_correo

def crear_hash_demo(usuario_id: str) -> tuple[bytes, bytes]:
    # Salt reproducible solo para cuentas de demostración, para que reejecutar
    # el seed no produzca un salt nuevo e invalide las credenciales de prueba.
    salt = hashlib.sha256(("ruta-compartida-demo:" + usuario_id).encode()).digest()[:16]
    hash_password = hashlib.pbkdf2_hmac(
        "sha256", CONTRASENA_DEMO.encode(), salt, ITERACIONES_HASH
    )
    return salt, hash_password

def guardar_usuario_demo(con: sqlite3.Connection, usuario: dict, roles: list[str]) -> None:
    correo_cifrado, correo_hash = preparar_correo(usuario["email"])
    con.execute(
        """INSERT INTO usuarios
           (google_id, email, email_hash, nombre, foto, fecha_nacimiento, nombre_confirmado, ciudad)
           VALUES (:google_id, :email, :email_hash, :nombre, :foto, :fecha_nacimiento, 1, :ciudad)
           ON CONFLICT(google_id) DO UPDATE SET
             email = excluded.email, email_hash = excluded.email_hash,
             nombre = excluded.nombre, foto = excluded.foto,
             fecha_nacimiento = COALESCE(usuarios.fecha_nacimiento, excluded.fecha_nacimiento),
             ciudad = COALESCE(excluded.ciudad, usuarios.ciudad),
             nombre_confirmado = 1""",
        {
            **usuario,
            "email": correo_cifrado,
            "email_hash": correo_hash,
            # Los usuarios auxiliares de escenarios también necesitan completar
            # el dato exigido por el endpoint de login.
            "fecha_nacimiento": usuario.get("fecha_nacimiento") or FECHA_NACIMIENTO_DEMO,
            "ciudad": usuario.get("ciudad"),
        },
    )
    salt, hash_password = crear_hash_demo(usuario["google_id"])
    con.execute(
        """INSERT INTO credenciales (email, email_hash, salt, hash, usuario_id)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(email_hash) DO UPDATE SET
             email = excluded.email, salt = excluded.salt,
             hash = excluded.hash, usuario_id = excluded.usuario_id""",
        (correo_cifrado, correo_hash, salt, hash_password, usuario["google_id"]),
    )
    con.execute("DELETE FROM roles_usuario WHERE usuario_id = ?", (usuario["google_id"],))
    for rol in roles:
        con.execute(
            "INSERT OR IGNORE INTO roles_usuario (usuario_id, rol) VALUES (?, ?)",
            (usuario["google_id"], rol),
        )

def guardar_conductor_demo(
    con: sqlite3.Connection,
    usuario_id: str,
    marca_modelo: str,
    anio: int,
    patente: str,
    color: str,
    foto_vehiculo: str = IMAGEN_DEMO,
) -> None:
    ahora = iso(AHORA)
    con.execute(
        """INSERT INTO perfiles_conductor
           (usuario_id, marca_modelo, anio, patente, color, foto_vehiculo, creado, actualizado)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(usuario_id) DO UPDATE SET
             marca_modelo = excluded.marca_modelo, anio = excluded.anio,
             patente = excluded.patente, color = excluded.color,
             foto_vehiculo = excluded.foto_vehiculo, actualizado = excluded.actualizado""",
        (usuario_id, marca_modelo, anio, patente, color, foto_vehiculo, ahora, ahora),
    )
    fila_usuario = con.execute("SELECT nombre FROM usuarios WHERE google_id = ?", (usuario_id,)).fetchone()
    nombre_legal_demo = fila_usuario["nombre"] if fila_usuario else ""
    con.execute(
        """INSERT INTO licencias_conducir
           (usuario_id, imagen, estado, vencimiento, motivo, validada_en, nombre_completo)
           VALUES (?, ?, 'validada', ?, 'Licencia ficticia de demostración', ?, ?)
           ON CONFLICT(usuario_id) DO UPDATE SET
             imagen = excluded.imagen, estado = 'validada',
             vencimiento = excluded.vencimiento, motivo = excluded.motivo,
             validada_en = excluded.validada_en, nombre_completo = excluded.nombre_completo""",
        (usuario_id, IMAGEN_DEMO, (AHORA + timedelta(days=365)).date().isoformat(), ahora, nombre_legal_demo),
    )

def guardar_metodo_cobro_demo(con: sqlite3.Connection, usuario_id: str, alias: str, metodo_id: str) -> None:
    con.execute(
        """INSERT INTO metodos_pago
           (id, usuario_id, tipo, titular, ultimos4, marca, principal, creado, finalidad)
           VALUES (?, ?, 'mercadopago', ?, '', NULL, 1, ?, 'cobro')
           ON CONFLICT(id) DO UPDATE SET titular = excluded.titular, principal = 1""",
        (metodo_id, usuario_id, alias, int(AHORA.timestamp())),
    )

 
def sembrar_cuentas(con: sqlite3.Connection, datos: DatosDemo) -> None:
    """Crea las cuentas demo, sus vehículos y los enlaces de cobro."""
    conductor = datos.conductor
    conductora = datos.conductora
    pasajero = datos.pasajero
    pasajero_dos = datos.pasajero_dos
    guardar_usuario_demo(con, conductor, ["conductor"])
    guardar_usuario_demo(con, conductora, ["conductor"])
    guardar_usuario_demo(con, pasajero, ["pasajero"])
    guardar_usuario_demo(con, pasajero_dos, ["pasajero"])

    guardar_conductor_demo(
        con, conductor["google_id"], "Toyota Corolla", 2022, "AB123CD", "Blanco",
        "https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=900&auto=format&q=85",
    )
    guardar_conductor_demo(
        con, conductora["google_id"], "Volkswagen Polo", 2023, "AC456DE", "Gris",
        "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=900&auto=format&q=85",
    )
    guardar_metodo_cobro_demo(
        con, conductor["google_id"], "https://link.mercadopago.com.ar/demo-conductor",
        "demo-cobro-conductor",
    )
    guardar_metodo_cobro_demo(
        con, conductora["google_id"], "https://link.mercadopago.com.ar/demo-conductora",
        "demo-cobro-conductora",
    )
