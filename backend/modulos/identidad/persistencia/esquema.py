# Archivo: backend/modulos/identidad/persistencia/esquema.py
"""Esquema de persistencia y migraciones propiedad de Identidad."""
from __future__ import annotations

from ..cifrado_correo import migrar_tabla_correos


def _ampliar_check_tipo_vehiculo_camion(con, tabla: str) -> None:
    """Amplía el CHECK editando el esquema, sin reconstruir tablas con FK."""
    import re

    fila = con.execute(
        "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?",
        (tabla,),
    ).fetchone()
    if not fila or not fila[0]:
        raise RuntimeError(f"No existe el esquema SQL de la tabla {tabla}.")

    sql_original = str(fila[0])
    if "'camion'" in sql_original:
        return

    patron = re.compile(
        r"CHECK\s*\(\s*tipo_vehiculo\s+IN\s*\(\s*"
        r"'auto'\s*,\s*'colectivo'\s*,\s*'trafic'\s*"
        r"\)\s*\)",
        re.IGNORECASE,
    )
    coincidencia = patron.search(sql_original)
    if not coincidencia:
        raise RuntimeError(
            f"No se encontró el CHECK esperado de tipo_vehiculo en {tabla}. "
            "No se modificó el esquema."
        )

    sql_nuevo = (
        sql_original[:coincidencia.start()]
        + "CHECK (tipo_vehiculo IN ('auto', 'colectivo', 'trafic', 'camion'))"
        + sql_original[coincidencia.end():]
    )

    version_anterior = int(
        con.execute("PRAGMA schema_version").fetchone()[0]
    )
    con.execute("PRAGMA writable_schema = ON")
    try:
        cursor = con.execute(
            "UPDATE sqlite_master SET sql = ? "
            "WHERE type = 'table' AND name = ?",
            (sql_nuevo, tabla),
        )
        if cursor.rowcount != 1:
            raise RuntimeError(
                f"No se pudo actualizar exactamente una definición de {tabla}."
            )
        # Obliga a SQLite a volver a leer el CREATE TABLE actualizado.
        con.execute(f"PRAGMA schema_version = {version_anterior + 1}")
    finally:
        con.execute("PRAGMA writable_schema = OFF")

    verificacion = con.execute(
        "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?",
        (tabla,),
    ).fetchone()
    if not verificacion or "'camion'" not in str(verificacion[0]):
        raise RuntimeError(
            f"La definición de {tabla} no quedó actualizada correctamente."
        )


def crear_tablas_base(con) -> None:
    """baseIdentidad."""
    con.execute(
        """CREATE TABLE IF NOT EXISTS usuarios (
            google_id TEXT PRIMARY KEY,
            email     TEXT NOT NULL,
            nombre    TEXT,
            foto      TEXT,
            creado    TEXT,
            token_version INTEGER NOT NULL DEFAULT 0,
            eliminada_en TEXT)"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS credenciales (
            email      TEXT PRIMARY KEY,
            salt       BLOB NOT NULL,
            hash       BLOB NOT NULL,
            usuario_id TEXT NOT NULL REFERENCES usuarios(google_id))"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS registros_pendientes (
            email TEXT PRIMARY KEY,
            google_id TEXT NOT NULL,
            nombre TEXT NOT NULL,
            foto TEXT,
            salt BLOB NOT NULL,
            hash BLOB NOT NULL,
            codigo_hash TEXT NOT NULL,
            expira INTEGER NOT NULL,
            intentos INTEGER NOT NULL DEFAULT 0,
            reenvios INTEGER NOT NULL DEFAULT 0,
            creado INTEGER NOT NULL,
            creado_iso TEXT,
            fecha_nacimiento TEXT
        )"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS tokens_recuperacion_contrasena (
            email TEXT PRIMARY KEY,
            token_hash TEXT NOT NULL UNIQUE,
            expira INTEGER NOT NULL,
            creado INTEGER NOT NULL
        )"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS limites_autenticacion (
            clave TEXT PRIMARY KEY,
            intentos INTEGER NOT NULL,
            ventana_inicio INTEGER NOT NULL,
            actualizado INTEGER NOT NULL
        )"""
    )
    con.execute(
        "CREATE INDEX IF NOT EXISTS idx_limites_autenticacion_actualizado "
        "ON limites_autenticacion (actualizado)"
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS mantenimiento_limites_autenticacion (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            ultima_limpieza INTEGER NOT NULL
        )"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS sesiones_refresh (
            id TEXT PRIMARY KEY,
            familia_id TEXT NOT NULL,
            usuario_id TEXT NOT NULL REFERENCES usuarios(google_id) ON DELETE CASCADE,
            token_hash TEXT NOT NULL UNIQUE,
            token_version INTEGER NOT NULL,
            creado_en INTEGER NOT NULL,
            expira_en INTEGER NOT NULL,
            revocado_en INTEGER,
            rotacion_en INTEGER,
            gracia_hasta INTEGER,
            token_reemplazo_hash TEXT
        )"""
    )
    _migrar_columnas_sesiones_refresh(con)
    _crear_indice_expiracion_refresh(con)
    con.execute(
        "CREATE INDEX IF NOT EXISTS idx_sesiones_refresh_familia "
        "ON sesiones_refresh (familia_id, revocado_en)"
    )
    con.execute(
        "CREATE INDEX IF NOT EXISTS idx_sesiones_refresh_usuario "
        "ON sesiones_refresh (usuario_id, revocado_en)"
    )

    # Cola durable de borrado de objetos privados: sobrevive a fallos de Storage.
    con.execute(
        """CREATE TABLE IF NOT EXISTS eliminaciones_storage_pendientes (
            id TEXT PRIMARY KEY,
            ruta TEXT NOT NULL UNIQUE,
            creado INTEGER NOT NULL,
            proximo_intento INTEGER NOT NULL,
            intentos INTEGER NOT NULL DEFAULT 0,
            ultimo_error TEXT
        )"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS identidades_externas (
            proveedor TEXT NOT NULL
                CHECK (proveedor IN ('apple', 'google')),
            subject_hash TEXT NOT NULL,
            usuario_id TEXT NOT NULL,
            creado TEXT NOT NULL,
            PRIMARY KEY (proveedor, subject_hash),
            UNIQUE (proveedor, usuario_id)
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_identidades_externas_usuario
           ON identidades_externas (usuario_id)"""
    )

    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_eliminaciones_storage_pendientes
           ON eliminaciones_storage_pendientes (proximo_intento, creado)"""
    )

    # Migración liviana: columnas de perfil agregadas después.
    existentes = {f["name"] for f in con.execute("PRAGMA table_info(usuarios)")}
    for columna, tipo in (
        ("telefono", "TEXT"),
        ("ciudad", "TEXT"),
        ("bio", "TEXT"),
        ("fecha_nacimiento", "TEXT"),
        ("nombre_confirmado", "INTEGER NOT NULL DEFAULT 0"),
        ("creado", "TEXT"),
        ("token_version", "INTEGER NOT NULL DEFAULT 0"),
        ("eliminada_en", "TEXT"),
        ("email_conflicto", "INTEGER NOT NULL DEFAULT 0"),
    ):
        if columna not in existentes:
            con.execute(f"ALTER TABLE usuarios ADD COLUMN {columna} {tipo}")

    # El correo solo se guarda cifrado; el HMAC permite búsquedas exactas sin texto legible.
    migrar_tabla_correos(con, "usuarios", unica=False)
    migrar_tabla_correos(con, "credenciales")
    migrar_tabla_correos(con, "registros_pendientes")
    migrar_tabla_correos(con, "tokens_recuperacion_contrasena")
    columnas_registros = {
        fila["name"] for fila in con.execute("PRAGMA table_info(registros_pendientes)")
    }
    if "creado_iso" not in columnas_registros:
        con.execute("ALTER TABLE registros_pendientes ADD COLUMN creado_iso TEXT")
    if "fecha_nacimiento" not in columnas_registros:
        con.execute("ALTER TABLE registros_pendientes ADD COLUMN fecha_nacimiento TEXT")

def crear_tablas_conductor(con) -> None:
    """rolesConductor."""
    con.execute(
        """CREATE TABLE IF NOT EXISTS roles_usuario (
            usuario_id TEXT NOT NULL REFERENCES usuarios(google_id),
            rol TEXT NOT NULL CHECK (rol IN ('conductor', 'pasajero')),
            habilitado_en TEXT,
            PRIMARY KEY (usuario_id, rol))"""
    )
    columnas_roles = {fila["name"] for fila in con.execute("PRAGMA table_info(roles_usuario)")}
    if "habilitado_en" not in columnas_roles:
        con.execute("ALTER TABLE roles_usuario ADD COLUMN habilitado_en TEXT")
    # Los usuarios existentes reciben el rol básico de pasajero.
    con.execute(
        """INSERT OR IGNORE INTO roles_usuario (usuario_id, rol)
           SELECT google_id, 'pasajero' FROM usuarios WHERE eliminada_en IS NULL"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS licencias_conducir (
            usuario_id TEXT PRIMARY KEY REFERENCES usuarios(google_id),
            imagen TEXT NOT NULL,
            estado TEXT NOT NULL CHECK (estado IN ('pendiente', 'validada', 'vencida', 'rechazada')),
            vencimiento TEXT,
            motivo TEXT NOT NULL DEFAULT '',
            validada_en TEXT NOT NULL,
            consentimiento_analisis_ia INTEGER NOT NULL DEFAULT 0,
            consentimiento_analisis_ia_en TEXT,
            consentimiento_analisis_ia_version TEXT,
            revision_manual_por TEXT,
            revision_manual_en TEXT,
            revision_manual_motivo TEXT
        )"""
    )
    columnas_licencia = {f["name"] for f in con.execute("PRAGMA table_info(licencias_conducir)")}
    for columna, tipo in (
        ("nombre_completo", "TEXT"),
        ("consentimiento_analisis_ia", "INTEGER NOT NULL DEFAULT 0"),
        ("consentimiento_analisis_ia_en", "TEXT"),
        ("consentimiento_analisis_ia_version", "TEXT"),
        ("revision_manual_por", "TEXT"),
        ("revision_manual_en", "TEXT"),
        ("revision_manual_motivo", "TEXT"),
    ):
        if columna not in columnas_licencia:
            con.execute(f"ALTER TABLE licencias_conducir ADD COLUMN {columna} {tipo}")
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_licencias_estado_vencimiento
           ON licencias_conducir (estado, vencimiento)"""
    )
    # Las licencias guardadas antes de la extracción del nombre deben revalidarse antes de conducir.
    con.execute(
        """DELETE FROM roles_usuario
           WHERE rol = 'conductor'
             AND usuario_id NOT IN (
                SELECT usuario_id FROM licencias_conducir
                WHERE nombre_completo IS NOT NULL AND trim(nombre_completo) != ''
             )"""
    )
    # Perfil del vehículo guardado entre cambios de rol.
    con.execute(
        """CREATE TABLE IF NOT EXISTS perfiles_conductor (
            usuario_id TEXT PRIMARY KEY REFERENCES usuarios(google_id),
            marca_modelo TEXT NOT NULL,
            marca TEXT,
            modelo TEXT,
            version TEXT,
            anio INTEGER NOT NULL,
            patente TEXT NOT NULL,
            color TEXT NOT NULL DEFAULT '',
            foto_vehiculo TEXT NOT NULL,
            creado TEXT NOT NULL,
            actualizado TEXT NOT NULL,
            revision INTEGER NOT NULL DEFAULT 1
        )"""
    )
    columnas_perfil = {
        fila["name"] for fila in con.execute("PRAGMA table_info(perfiles_conductor)")
    }
    for columna in ("marca", "modelo", "version"):
        if columna not in columnas_perfil:
            con.execute(f"ALTER TABLE perfiles_conductor ADD COLUMN {columna} TEXT")
    if "revision" not in columnas_perfil:
        con.execute(
            "ALTER TABLE perfiles_conductor ADD COLUMN revision INTEGER NOT NULL DEFAULT 1"
        )
    # La tabla singleton queda como compatibilidad histórica; la unicidad vigente
    # de patentes pertenece a la flota y solo aplica a vehículos activos.
    con.execute("DROP INDEX IF EXISTS idx_perfiles_conductor_patente")

    # Relación uno-a-muchos: cada conductor puede registrar varios vehículos.
    con.execute(
        """CREATE TABLE IF NOT EXISTS vehiculos_conductor (
            id TEXT PRIMARY KEY,
            usuario_id TEXT NOT NULL REFERENCES usuarios(google_id) ON DELETE CASCADE,
            marca_modelo TEXT NOT NULL,
            marca TEXT,
            modelo TEXT,
            version TEXT,
            tipo_vehiculo TEXT NOT NULL DEFAULT 'auto'
                CHECK (tipo_vehiculo IN ('auto', 'colectivo', 'trafic', 'camion')),
            asientos_pasajeros INTEGER NOT NULL DEFAULT 4
                CHECK (asientos_pasajeros BETWEEN 1 AND 60),
            anio INTEGER NOT NULL,
            patente TEXT NOT NULL,
            color TEXT NOT NULL DEFAULT '',
            foto_vehiculo TEXT NOT NULL,
            estado TEXT NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'baja')),
            estado_patente TEXT NOT NULL DEFAULT 'verificada'
                CHECK (estado_patente IN ('verificada', 'pendiente_verificacion')),
            es_principal INTEGER NOT NULL DEFAULT 0 CHECK (es_principal IN (0, 1)),
            creado TEXT NOT NULL,
            actualizado TEXT NOT NULL,
            revision INTEGER NOT NULL DEFAULT 1
        )"""
    )
    columnas_vehiculos = {
        fila["name"] for fila in con.execute("PRAGMA table_info(vehiculos_conductor)")
    }
    if "tipo_vehiculo" not in columnas_vehiculos:
        con.execute(
            """ALTER TABLE vehiculos_conductor
               ADD COLUMN tipo_vehiculo TEXT NOT NULL DEFAULT 'auto'
               CHECK (tipo_vehiculo IN ('auto', 'colectivo', 'trafic', 'camion'))"""
        )
    if "asientos_pasajeros" not in columnas_vehiculos:
        con.execute(
            """ALTER TABLE vehiculos_conductor
               ADD COLUMN asientos_pasajeros INTEGER NOT NULL DEFAULT 4
               CHECK (asientos_pasajeros BETWEEN 1 AND 60)"""
        )
    if "estado_patente" not in columnas_vehiculos:
        con.execute(
            """ALTER TABLE vehiculos_conductor
               ADD COLUMN estado_patente TEXT NOT NULL DEFAULT 'verificada'
               CHECK (estado_patente IN ('verificada', 'pendiente_verificacion'))"""
        )
    _ampliar_check_tipo_vehiculo_camion(con, "vehiculos_conductor")

    con.execute("DROP INDEX IF EXISTS idx_vehiculos_conductor_patente_activa")
    con.execute(
        """CREATE UNIQUE INDEX IF NOT EXISTS idx_vehiculos_conductor_patente_verificada
           ON vehiculos_conductor (patente)
           WHERE estado = 'activo' AND estado_patente = 'verificada'"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_vehiculos_conductor_patente_revision
           ON vehiculos_conductor (patente, estado, estado_patente)"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_vehiculos_conductor_estado
           ON vehiculos_conductor (usuario_id, estado, es_principal, actualizado)"""
    )
    con.execute(
        """CREATE UNIQUE INDEX IF NOT EXISTS idx_vehiculos_conductor_principal_unico
           ON vehiculos_conductor (usuario_id)
           WHERE estado = 'activo' AND es_principal = 1"""
    )
    # Migración idempotente: conserva el vehículo único de los conductores existentes.
    con.execute(
        """INSERT OR IGNORE INTO vehiculos_conductor
           (id, usuario_id, marca_modelo, marca, modelo, version, tipo_vehiculo,
            anio, patente, color, foto_vehiculo, estado, es_principal,
            creado, actualizado, revision)
           SELECT 'legacy-' || usuario_id, usuario_id, marca_modelo, marca, modelo,
                  version, 'auto', anio, patente, color, foto_vehiculo, 'activo', 1,
                  creado, actualizado, revision
           FROM perfiles_conductor"""
    )





def _migrar_columnas_sesiones_refresh(con) -> None:
    """Agrega campos de gracia en bases existentes, sin alterar sesiones vigentes."""
    columnas = {
        fila["name"]
        for fila in con.execute("PRAGMA table_info(sesiones_refresh)").fetchall()
    }
    for columna, tipo in (
        ("rotacion_en", "INTEGER"),
        ("gracia_hasta", "INTEGER"),
        ("token_reemplazo_hash", "TEXT"),
    ):
        if columna not in columnas:
            con.execute(f"ALTER TABLE sesiones_refresh ADD COLUMN {columna} {tipo}")



def _crear_indice_expiracion_refresh(con) -> None:
    """Acelera la depuración de tokens vencidos sin escanear toda la familia."""
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_sesiones_refresh_expira_en
           ON sesiones_refresh (expira_en)"""
    )
