# Archivo: backend/modulos/viajes/persistencia/esquema.py
"""Esquema de persistencia y migraciones propiedad de Viajes."""
from __future__ import annotations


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


def crear_tablas_viajes(con) -> None:
    """viajes."""
    con.execute(
        """CREATE TABLE IF NOT EXISTS eventos (
            id TEXT PRIMARY KEY,
            creador_id TEXT NOT NULL REFERENCES usuarios(google_id),
            nombre TEXT NOT NULL,
            ubicacion TEXT NOT NULL,
            fecha_inicio TEXT,
            descripcion TEXT NOT NULL DEFAULT '',
            creado TEXT NOT NULL,
            es_demo INTEGER NOT NULL DEFAULT 0 CHECK (es_demo IN (0, 1)),
            estado_moderacion TEXT NOT NULL DEFAULT 'aprobado',
            moderado_por TEXT,
            moderado_en TEXT)"""
    )
    # URL opcional para una portada propia; eventos antiguos usan imagen de respaldo.
    columnas_eventos = {f["name"] for f in con.execute("PRAGMA table_info(eventos)")}
    if "imagen_url" not in columnas_eventos:
        con.execute("ALTER TABLE eventos ADD COLUMN imagen_url TEXT")
    if "icono" not in columnas_eventos:
        con.execute("ALTER TABLE eventos ADD COLUMN icono TEXT")
    if "es_demo" not in columnas_eventos:
        con.execute("ALTER TABLE eventos ADD COLUMN es_demo INTEGER NOT NULL DEFAULT 0 CHECK (es_demo IN (0, 1))")
    if "estado_moderacion" not in columnas_eventos:
        con.execute(
            "ALTER TABLE eventos ADD COLUMN estado_moderacion TEXT NOT NULL DEFAULT 'aprobado'"
        )
    if "moderado_por" not in columnas_eventos:
        con.execute("ALTER TABLE eventos ADD COLUMN moderado_por TEXT")
    if "moderado_en" not in columnas_eventos:
        con.execute("ALTER TABLE eventos ADD COLUMN moderado_en TEXT")

    con.execute(
        """CREATE TABLE IF NOT EXISTS viajes (
            id TEXT PRIMARY KEY,
            conductor_id TEXT NOT NULL REFERENCES usuarios(google_id),
            fecha_salida TEXT NOT NULL,
            fecha_salida_local TEXT,
            origen_tipo TEXT NOT NULL CHECK (origen_tipo IN ('lugar', 'evento')),
            origen TEXT NOT NULL,
            origen_evento_id TEXT REFERENCES eventos(id),
            destino_tipo TEXT NOT NULL CHECK (destino_tipo IN ('lugar', 'evento')),
            destino TEXT NOT NULL,
            destino_evento_id TEXT REFERENCES eventos(id),
            asientos_totales INTEGER NOT NULL CHECK (asientos_totales > 0),
            asientos_disponibles INTEGER NOT NULL CHECK (
                asientos_disponibles >= 0 AND asientos_disponibles <= asientos_totales),
            precio_por_asiento REAL NOT NULL DEFAULT 0 CHECK (precio_por_asiento >= 0),
            precio_por_asiento_centavos INTEGER NOT NULL DEFAULT 0 CHECK (precio_por_asiento_centavos >= 0),
            moneda_precio_codigo TEXT NOT NULL DEFAULT 'ARS',
            descripcion TEXT NOT NULL DEFAULT '',
            acepta_paquetes INTEGER NOT NULL DEFAULT 0 CHECK (acepta_paquetes IN (0, 1)),
            acepta_mascotas INTEGER NOT NULL DEFAULT 0 CHECK (acepta_mascotas IN (0, 1)),
            condiciones_mascotas TEXT NOT NULL DEFAULT '',
            acepta_bebes INTEGER NOT NULL DEFAULT 0 CHECK (acepta_bebes IN (0, 1)),
            condiciones_bebes TEXT NOT NULL DEFAULT '',
            tipo_vehiculo TEXT NOT NULL DEFAULT 'auto' CHECK (tipo_vehiculo IN ('auto', 'colectivo', 'trafic', 'camion')),
            estado TEXT NOT NULL DEFAULT 'publicado' CHECK (
                estado IN ('publicado', 'completo', 'cancelado', 'finalizado')),
            creado TEXT NOT NULL,
            es_demo INTEGER NOT NULL DEFAULT 0 CHECK (es_demo IN (0, 1)),
            asientos_no_disponibles TEXT NOT NULL DEFAULT '[]',
            asientos_ocupados_conductor TEXT NOT NULL DEFAULT '[]',
            CHECK ((origen_tipo = 'evento' AND origen_evento_id IS NOT NULL)
                OR (origen_tipo = 'lugar' AND origen_evento_id IS NULL)),
            CHECK ((destino_tipo = 'evento' AND destino_evento_id IS NOT NULL)
                OR (destino_tipo = 'lugar' AND destino_evento_id IS NULL)))"""
    )
    _ampliar_check_tipo_vehiculo_camion(con, "viajes")

    # Último punto GPS, ruta estimada y estado de seguimiento por viaje.
    con.execute(
        """CREATE TABLE IF NOT EXISTS seguimiento_viajes (
            viaje_id TEXT PRIMARY KEY REFERENCES viajes(id),
            latitud REAL,
            longitud REAL,
            rumbo REAL,
            velocidad REAL,
            precision_m REAL,
            actualizado TEXT,
            iniciado TEXT NOT NULL,
            finalizado TEXT,
            eta_segundos INTEGER,
            distancia_restante_m REAL,
            polyline TEXT,
            ruta_actualizada TEXT
        )"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS paradas_viaje (
            id TEXT PRIMARY KEY,
            viaje_id TEXT NOT NULL REFERENCES viajes(id) ON DELETE CASCADE,
            conductor_id TEXT NOT NULL REFERENCES usuarios(google_id),
            orden INTEGER NOT NULL,
            nombre TEXT NOT NULL,
            latitud REAL,
            longitud REAL,
            estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'completada')),
            creado TEXT NOT NULL,
            actualizado TEXT NOT NULL,
            UNIQUE (viaje_id, orden)
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_paradas_viaje_orden
           ON paradas_viaje (viaje_id, orden)"""
    )
    # Guardar también la fecha del calendario local que el conductor ingresó.
    columnas_viajes = {f["name"] for f in con.execute("PRAGMA table_info(viajes)")}
    # Snapshot del vehículo elegido: editar o retirar el vehículo no altera viajes previos.
    for columna, tipo in (
        ("vehiculo_id", "TEXT"),
        ("vehiculo_marca_modelo_snapshot", "TEXT"),
        ("vehiculo_anio_snapshot", "INTEGER"),
        ("vehiculo_patente_snapshot", "TEXT"),
        ("vehiculo_color_snapshot", "TEXT"),
        ("vehiculo_foto_snapshot", "TEXT"),
        # Nullable para viajes anteriores: no inventamos una versión histórica.
        ("vehiculo_version_snapshot", "TEXT"),
    ):
        if columna not in columnas_viajes:
            con.execute(f"ALTER TABLE viajes ADD COLUMN {columna} {tipo}")
    con.execute(
        """UPDATE viajes
           SET vehiculo_id = 'legacy-' || conductor_id,
               vehiculo_marca_modelo_snapshot = (
                   SELECT p.marca_modelo FROM perfiles_conductor p
                   WHERE p.usuario_id = viajes.conductor_id
               ),
               vehiculo_anio_snapshot = (
                   SELECT p.anio FROM perfiles_conductor p
                   WHERE p.usuario_id = viajes.conductor_id
               ),
               vehiculo_patente_snapshot = (
                   SELECT p.patente FROM perfiles_conductor p
                   WHERE p.usuario_id = viajes.conductor_id
               ),
               vehiculo_color_snapshot = (
                   SELECT p.color FROM perfiles_conductor p
                   WHERE p.usuario_id = viajes.conductor_id
               ),
               vehiculo_foto_snapshot = (
                   SELECT p.foto_vehiculo FROM perfiles_conductor p
                   WHERE p.usuario_id = viajes.conductor_id
               )
           WHERE vehiculo_id IS NULL
             AND EXISTS (
                 SELECT 1 FROM perfiles_conductor p
                 WHERE p.usuario_id = viajes.conductor_id
             )"""
    )
    for columna in ("origen_latitud", "origen_longitud", "destino_latitud", "destino_longitud"):
        if columna not in columnas_viajes:
            con.execute(f"ALTER TABLE viajes ADD COLUMN {columna} REAL")
    if "fecha_salida_local" not in columnas_viajes:
        con.execute("ALTER TABLE viajes ADD COLUMN fecha_salida_local TEXT")
    if "precio_por_asiento_centavos" not in columnas_viajes:
        con.execute(
            "ALTER TABLE viajes ADD COLUMN precio_por_asiento_centavos INTEGER NOT NULL DEFAULT 0"
        )
    if "moneda_precio_codigo" not in columnas_viajes:
        con.execute(
            "ALTER TABLE viajes ADD COLUMN moneda_precio_codigo TEXT NOT NULL DEFAULT 'ARS'"
        )
    con.execute(
        """UPDATE viajes SET moneda_precio_codigo = 'ARS'
           WHERE moneda_precio_codigo IS NULL OR TRIM(moneda_precio_codigo) = ''"""
    )
    if "acepta_mascotas" not in columnas_viajes:
        con.execute("ALTER TABLE viajes ADD COLUMN acepta_mascotas INTEGER NOT NULL DEFAULT 0")
    if "condiciones_mascotas" not in columnas_viajes:
        con.execute("ALTER TABLE viajes ADD COLUMN condiciones_mascotas TEXT NOT NULL DEFAULT ''")
    if "acepta_bebes" not in columnas_viajes:
        con.execute("ALTER TABLE viajes ADD COLUMN acepta_bebes INTEGER NOT NULL DEFAULT 0")
    if "condiciones_bebes" not in columnas_viajes:
        con.execute("ALTER TABLE viajes ADD COLUMN condiciones_bebes TEXT NOT NULL DEFAULT ''")
    if "tipo_vehiculo" not in columnas_viajes:
        con.execute("ALTER TABLE viajes ADD COLUMN tipo_vehiculo TEXT NOT NULL DEFAULT 'auto' CHECK (tipo_vehiculo IN ('auto', 'colectivo', 'trafic', 'camion'))")
    if "es_demo" not in columnas_viajes:
        con.execute("ALTER TABLE viajes ADD COLUMN es_demo INTEGER NOT NULL DEFAULT 0 CHECK (es_demo IN (0, 1))")
    # El conductor define uno o más métodos de pago aceptados para el viaje.
    if "metodos_pago" not in columnas_viajes:
        con.execute("""ALTER TABLE viajes ADD COLUMN metodos_pago TEXT NOT NULL DEFAULT '["efectivo"]'""")
    if "layout_asientos" not in columnas_viajes:
        con.execute("ALTER TABLE viajes ADD COLUMN layout_asientos TEXT")
    if "asientos_no_disponibles" not in columnas_viajes:
        con.execute("ALTER TABLE viajes ADD COLUMN asientos_no_disponibles TEXT NOT NULL DEFAULT '[]'")
    if "asientos_ocupados_conductor" not in columnas_viajes:
        con.execute("ALTER TABLE viajes ADD COLUMN asientos_ocupados_conductor TEXT NOT NULL DEFAULT '[]'")
    layout_asientos_default = '[{"id":"driver","etiqueta":"Conductor","rol":"conductor","x":15,"y":15,"width":30,"height":23},{"id":"front_right","etiqueta":"Acompañante","rol":"pasajero","x":55,"y":15,"width":30,"height":23},{"id":"rear_left","etiqueta":"Trasero izquierdo","rol":"pasajero","x":7,"y":51,"width":26,"height":23},{"id":"rear_middle","etiqueta":"Trasero central","rol":"pasajero","x":37,"y":51,"width":26,"height":23},{"id":"rear_right","etiqueta":"Trasero derecho","rol":"pasajero","x":67,"y":51,"width":26,"height":23}]'
    con.execute(
        """UPDATE viajes SET layout_asientos = ?
           WHERE layout_asientos IS NULL OR trim(layout_asientos) = ''""",
        (layout_asientos_default,),
    )
    con.execute(
        """UPDATE viajes SET fecha_salida_local = substr(fecha_salida, 1, 10)
           WHERE fecha_salida_local IS NULL"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_viajes_fecha_estado
           ON viajes (fecha_salida, estado)"""
    )
    # La prevención de solapamientos limita candidatos por fecha de salida.
    # El índice permite resolver esa ventana sin recorrer todo el historial.
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_viajes_fecha_salida_id
           ON viajes (fecha_salida, id)"""
    )
    # La búsqueda pública filtra primero por estado y fecha, y desempata por id.
    # Este índice evita recorrer viajes de otros estados y satisface el orden estable.
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_viajes_publicados_fecha_id
           ON viajes (estado, fecha_salida, id)"""
    )
    # La búsqueda habitual excluye viajes completos: este índice parcial
    # reduce páginas y mantiene el orden de paginación por fecha/id.
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_viajes_publicados_disponibles_fecha
           ON viajes (fecha_salida, id)
           WHERE estado = 'publicado' AND asientos_disponibles > 0"""
    )
    # El filtro de calendario usa exactamente esta expresión; indexarla evita
    # aplicar substr/coalesce fila por fila sobre todos los viajes publicados.
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_viajes_publicados_fecha_local
           ON viajes (
               estado,
               substr(coalesce(fecha_salida_local, fecha_salida), 1, 10),
               fecha_salida,
               id
           )"""
    )
    # Los detalles de viaje calculan el historial finalizado del conductor.
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_viajes_conductor_estado
           ON viajes (conductor_id, estado)"""
    )
    # Los listados del conductor recorren activos y cerrados por fecha/id con keyset.
    # Este índice evita ordenar el historial completo en cada página.
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_viajes_conductor_fecha_id
           ON viajes (conductor_id, fecha_salida, id)"""
    )
    # El historial prioriza viajes activos. El índice parcial evita recorrer
    # viajes finalizados/cancelados cuando el conductor tiene mucho historial.
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_viajes_conductor_activos_fecha_id
           ON viajes (conductor_id, fecha_salida, id)
           WHERE estado IN ('publicado', 'completo')"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_viajes_origen_destino
           ON viajes (origen, destino)"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS solicitudes_reserva (
            id TEXT PRIMARY KEY,
            viaje_id TEXT NOT NULL REFERENCES viajes(id),
            pasajero_id TEXT NOT NULL REFERENCES usuarios(google_id),
            cantidad_asientos INTEGER NOT NULL CHECK (cantidad_asientos > 0),
            estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (
                estado IN ('pendiente', 'aceptada', 'rechazada', 'cancelada')),
            creado TEXT NOT NULL,
            actualizado TEXT NOT NULL)"""
    )
    columnas_solicitudes_reserva = {
        f["name"]
        for f in con.execute("PRAGMA table_info(solicitudes_reserva)")
    }

    # Agrega las columnas opcionales sin repetir ALTER TABLE.
    columnas_reserva = (
        ("punto_encuentro", "TEXT"),
        ("punto_encuentro_actualizado", "TEXT"),
        ("punto_encuentro_latitud", "REAL"),
        ("punto_encuentro_longitud", "REAL"),
        ("conductor_cerca_notificada_en", "TEXT"),
        ("conductor_afuera_notificada_en", "TEXT"),
        ("motivo_rechazo", "TEXT"),
        ("motivo_cancelacion", "TEXT"),
        ("cancelada_por", "TEXT"),
        ("pasajeros_json", "TEXT"),
        ("metodo_pago", "TEXT"),
        ("asientos_ids", "TEXT"),
        ("propuesta_cantidad_asientos", "INTEGER"),
        ("propuesta_asientos_ids", "TEXT"),
        ("propuesta_vencimiento", "TEXT"),
        ("viaja_con_mascota", "INTEGER NOT NULL DEFAULT 0"),
        ("cantidad_mascotas", "INTEGER NOT NULL DEFAULT 0"),
        ("detalle_mascotas", "TEXT NOT NULL DEFAULT ''"),
        ("viaja_con_bebe", "INTEGER NOT NULL DEFAULT 0"),
        ("cantidad_bebes", "INTEGER NOT NULL DEFAULT 0"),
        ("detalle_bebes", "TEXT NOT NULL DEFAULT ''"),
        ("confirmo_condiciones_bebe", "INTEGER NOT NULL DEFAULT 0"),
    )

    for columna, declaracion in columnas_reserva:
        if columna not in columnas_solicitudes_reserva:
            con.execute(
                f"ALTER TABLE solicitudes_reserva ADD COLUMN {columna} {declaracion}"
            )
            columnas_solicitudes_reserva.add(columna)

    # Cada pasajero tiene su propio punto y horario de encuentro.
    con.execute(
        """CREATE TABLE IF NOT EXISTS solicitudes_encuentros_pasajeros (
            solicitud_id TEXT NOT NULL
                REFERENCES solicitudes_reserva(id) ON DELETE CASCADE,
            pasajero_indice INTEGER NOT NULL
                CHECK (pasajero_indice >= 0 AND pasajero_indice < 60),
            punto_encuentro TEXT NOT NULL DEFAULT '',
            hora_encuentro TEXT,
            latitud REAL,
            longitud REAL,
            actualizado TEXT NOT NULL,
            PRIMARY KEY (solicitud_id, pasajero_indice),
            CHECK ((latitud IS NULL) = (longitud IS NULL))
        )"""
    )

    con.execute(
        """CREATE UNIQUE INDEX IF NOT EXISTS idx_reserva_activa_pasajero_viaje
           ON solicitudes_reserva (viaje_id, pasajero_id)
           WHERE estado IN ('pendiente', 'aceptada')"""
    )
    # Cada asiento activo pertenece a una única solicitud por viaje. La FK compuesta
    # también impide asociar accidentalmente una solicitud a otro viaje.
    con.execute(
        """CREATE UNIQUE INDEX IF NOT EXISTS idx_solicitudes_reserva_id_viaje
           ON solicitudes_reserva (id, viaje_id)"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS solicitudes_asientos_activos (
            viaje_id TEXT NOT NULL,
            solicitud_id TEXT NOT NULL,
            asiento_id TEXT NOT NULL CHECK (TRIM(asiento_id) <> ''),
            PRIMARY KEY (viaje_id, asiento_id),
            UNIQUE (solicitud_id, asiento_id),
            FOREIGN KEY (solicitud_id, viaje_id)
                REFERENCES solicitudes_reserva(id, viaje_id) ON DELETE CASCADE
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_reservas_viaje_estado
           ON solicitudes_reserva (viaje_id, estado, creado)"""
    )
    # La autorización de detalles comprueba si la cuenta tiene una reserva
    # del viaje; este índice resuelve esa relación sin recorrer reservas del mismo viaje.
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_reservas_viaje_pasajero
           ON solicitudes_reserva (viaje_id, pasajero_id)"""
    )
    # El panel del conductor lista todas las solicitudes de un viaje ordenadas
    # por fecha. Este índice evita ordenar la tabla completa en cada consulta.
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_reservas_viaje_fecha_id
           ON solicitudes_reserva (viaje_id, creado DESC, id DESC)"""
    )
    # El historial del pasajero se consulta por propietario y fecha descendente.
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_reservas_pasajero_creado
           ON solicitudes_reserva (pasajero_id, creado DESC, id DESC)"""
    )
    # La limpieza solo toca estados cerrados: un índice parcial evita recorrer
    # las solicitudes pendientes y aceptadas de cada pasajero.
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_reservas_pasajero_cerradas
           ON solicitudes_reserva (pasajero_id)
           WHERE estado IN ('cancelada', 'rechazada')"""
    )
    # Confirmación manual de cobros: se conserva quién confirmó, cuándo y el importe.
    # Cada asiento de una solicitud tiene un registro independiente e idempotente.
    con.execute(
        """CREATE TABLE IF NOT EXISTS confirmaciones_cobro (
            id TEXT PRIMARY KEY,
            viaje_id TEXT NOT NULL REFERENCES viajes(id) ON DELETE CASCADE,
            solicitud_id TEXT NOT NULL REFERENCES solicitudes_reserva(id) ON DELETE CASCADE,
            pasajero_id TEXT NOT NULL REFERENCES usuarios(google_id),
            conductor_id TEXT NOT NULL REFERENCES usuarios(google_id),
            asiento_numero INTEGER NOT NULL CHECK (asiento_numero > 0),
            importe REAL NOT NULL CHECK (importe >= 0),
            importe_centavos INTEGER NOT NULL DEFAULT 0 CHECK (importe_centavos >= 0),
            moneda_codigo TEXT NOT NULL DEFAULT 'ARS',
            confirmado_en TEXT NOT NULL,
            UNIQUE (solicitud_id, asiento_numero)
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_confirmaciones_cobro_viaje
           ON confirmaciones_cobro (viaje_id, confirmado_en)"""
    )
    columnas_confirmaciones = {
        fila["name"] for fila in con.execute("PRAGMA table_info(confirmaciones_cobro)")
    }
    if "importe_centavos" not in columnas_confirmaciones:
        con.execute(
            "ALTER TABLE confirmaciones_cobro ADD COLUMN importe_centavos INTEGER NOT NULL DEFAULT 0"
        )
    if "moneda_codigo" not in columnas_confirmaciones:
        con.execute(
            "ALTER TABLE confirmaciones_cobro ADD COLUMN moneda_codigo TEXT NOT NULL DEFAULT 'ARS'"
        )
    con.execute(
        """UPDATE confirmaciones_cobro
           SET moneda_codigo = COALESCE(
               (SELECT NULLIF(v.moneda_precio_codigo, '')
                FROM viajes v WHERE v.id = confirmaciones_cobro.viaje_id),
               'ARS'
           )
           WHERE moneda_codigo IS NULL OR TRIM(moneda_codigo) = ''"""
    )
    # Diferencia los cobros manuales históricos de las órdenes QR verificadas.
    columnas_confirmaciones = {
        fila["name"] for fila in con.execute("PRAGMA table_info(confirmaciones_cobro)")
    }
    for columna, declaracion in (
        ("metodo_confirmacion", "TEXT NOT NULL DEFAULT 'manual'"),
        ("referencia_proveedor", "TEXT"),
        ("solicitud_pago_qr_id", "TEXT"),
        ("estado_pago", "TEXT NOT NULL DEFAULT 'pagado'"),
        ("estado_pago_actualizado_en", "TEXT"),

    ):
        if columna not in columnas_confirmaciones:
            con.execute(
                f"ALTER TABLE confirmaciones_cobro ADD COLUMN {columna} {declaracion}"
            )
    con.execute(
        """CREATE UNIQUE INDEX IF NOT EXISTS idx_confirmaciones_cobro_proveedor
           ON confirmaciones_cobro (referencia_proveedor)
           WHERE referencia_proveedor IS NOT NULL"""
    )
    con.execute(
        """CREATE UNIQUE INDEX IF NOT EXISTS idx_confirmaciones_cobro_qr_solicitud
           ON confirmaciones_cobro (solicitud_pago_qr_id)
           WHERE solicitud_pago_qr_id IS NOT NULL"""
    )

def crear_tablas_calificaciones(con) -> None:
    """calificaciones."""
    con.execute(
        """CREATE TABLE IF NOT EXISTS calificaciones (
            id TEXT PRIMARY KEY,
            viaje_id TEXT NOT NULL REFERENCES viajes(id),
            autor_id TEXT NOT NULL REFERENCES usuarios(google_id),
            destinatario_id TEXT NOT NULL REFERENCES usuarios(google_id),
            rol_destinatario TEXT NOT NULL CHECK (rol_destinatario IN ('conductor', 'pasajero')),
            puntaje INTEGER NOT NULL CHECK (puntaje BETWEEN 1 AND 5),
            comentario TEXT NOT NULL DEFAULT '',
            creado TEXT NOT NULL,
            UNIQUE (viaje_id, autor_id, destinatario_id),
            CHECK (autor_id <> destinatario_id)
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_calificaciones_destinatario_puntaje
           ON calificaciones (destinatario_id, rol_destinatario, puntaje)"""
    )
    # El índice cubierto contiene el prefijo del índice antiguo y además puntaje.
    # Se elimina el duplicado para reducir escrituras y espacio en cada calificación.
    con.execute("DROP INDEX IF EXISTS idx_calificaciones_destinatario")


"""Esquema de solicitudes de viaje publicadas por pasajeros."""

def crear_tablas_solicitudes_viaje(con) -> None:
    con.execute(
        """CREATE TABLE IF NOT EXISTS solicitudes_viaje (
            id TEXT PRIMARY KEY,
            pasajero_id TEXT NOT NULL REFERENCES usuarios(google_id) ON DELETE CASCADE,
            origen TEXT NOT NULL,
            destino TEXT NOT NULL,
            fecha_salida TEXT NOT NULL,
            estado TEXT NOT NULL DEFAULT 'activa'
                CHECK (estado IN ('activa', 'cerrada', 'cancelada')),
            creado TEXT NOT NULL
        )"""
    )
    con.execute(
        "CREATE INDEX IF NOT EXISTS idx_solicitudes_viaje_estado_fecha "
        "ON solicitudes_viaje (estado, fecha_salida)"
    )
    # Acelera la consulta del historial de alertas de cada pasajero.
    con.execute(
        "CREATE INDEX IF NOT EXISTS idx_solicitudes_viaje_pasajero_creado "
        "ON solicitudes_viaje (pasajero_id, creado)"
    )
    columnas = {
        fila["name"] for fila in con.execute("PRAGMA table_info(solicitudes_viaje)")
    }
    for columna, tipo in (
        ("origen_latitud", "REAL"),
        ("origen_longitud", "REAL"),
        ("destino_latitud", "REAL"),
        ("destino_longitud", "REAL"),
        ("evento_id", "TEXT"),
        ("evento_nombre", "TEXT"),
        ("evento_ubicacion", "TEXT"),
        ("hora_salida", "TEXT"),
        ("cantidad_pasajeros", "INTEGER NOT NULL DEFAULT 1"),
        ("codigo_compartir", "TEXT"),
    ):
        if columna not in columnas:
            con.execute(f"ALTER TABLE solicitudes_viaje ADD COLUMN {columna} {tipo}")
            columnas.add(columna)
    con.execute(
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_solicitudes_viaje_codigo_compartir "
        "ON solicitudes_viaje (codigo_compartir) WHERE codigo_compartir IS NOT NULL"
    )
    con.execute(
        "CREATE INDEX IF NOT EXISTS idx_solicitudes_viaje_evento "
        "ON solicitudes_viaje (evento_id, estado, fecha_salida)"
    )



def crear_tablas_pasajeros_guardados(con) -> None:
    """Crea la libreta de pasajeros que administra el módulo Viajes."""
    con.execute(
        """CREATE TABLE IF NOT EXISTS pasajeros_guardados (
            id TEXT PRIMARY KEY,
            propietario_id TEXT NOT NULL REFERENCES usuarios(google_id) ON DELETE CASCADE,
            usuario_id TEXT REFERENCES usuarios(google_id),
            nombre TEXT NOT NULL,
            apellido TEXT NOT NULL DEFAULT '',
            fecha_nacimiento TEXT,
            nacionalidad TEXT,
            genero TEXT,
            creado TEXT NOT NULL,
            actualizado TEXT NOT NULL
        )"""
    )
    con.execute(
        """CREATE INDEX IF NOT EXISTS idx_pasajeros_guardados_propietario
           ON pasajeros_guardados (propietario_id, actualizado DESC)"""
    )
