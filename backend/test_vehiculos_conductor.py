# Archivo: backend/test_vehiculos_conductor.py
"""Pruebas de la flota uno-a-muchos asociada a cada conductor."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager

import pytest

from modulos.identidad.errores import ErrorIdentidad
from modulos.identidad.persistencia import vehiculos


@pytest.fixture
def base_vehiculos(monkeypatch):
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys = ON")
    con.executescript(
        """
        CREATE TABLE usuarios (google_id TEXT PRIMARY KEY, eliminada_en TEXT);
        CREATE TABLE vehiculos_conductor (
            id TEXT PRIMARY KEY,
            usuario_id TEXT NOT NULL REFERENCES usuarios(google_id) ON DELETE CASCADE,
            marca_modelo TEXT NOT NULL,
            marca TEXT,
            modelo TEXT,
            version TEXT,
            tipo_vehiculo TEXT NOT NULL DEFAULT 'auto',
            anio INTEGER NOT NULL,
            patente TEXT NOT NULL,
            color TEXT NOT NULL DEFAULT '',
            foto_vehiculo TEXT NOT NULL,
            estado TEXT NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'baja')),
            estado_patente TEXT NOT NULL DEFAULT 'verificada',
            es_principal INTEGER NOT NULL DEFAULT 0 CHECK (es_principal IN (0, 1)),
            creado TEXT NOT NULL,
            actualizado TEXT NOT NULL,
            revision INTEGER NOT NULL DEFAULT 1
        );
        CREATE UNIQUE INDEX idx_vehiculos_patente_verificada
            ON vehiculos_conductor (patente)
            WHERE estado = 'activo' AND estado_patente = 'verificada';
        CREATE TABLE viajes (
            id TEXT PRIMARY KEY,
            conductor_id TEXT NOT NULL,
            vehiculo_id TEXT,
            estado TEXT NOT NULL
        );
        CREATE TABLE seguimiento_viajes (
            viaje_id TEXT PRIMARY KEY,
            iniciado TEXT,
            finalizado TEXT
        );
        INSERT INTO usuarios (google_id) VALUES ('conductor-1'), ('conductor-2');
        """
    )
    con.commit()

    @contextmanager
    def abrir_conexion():
        try:
            yield con
            con.commit()
        except Exception:
            con.rollback()
            raise

    monkeypatch.setattr(vehiculos, "conexion", abrir_conexion)
    # El fixture es SQLite aunque la suite también pueda ejecutar PostgreSQL.
    monkeypatch.setattr(vehiculos, "bloquear_recurso", lambda *_args: None)
    monkeypatch.setattr(vehiculos, "bloquear_recursos", lambda *_args: None)
    yield con
    con.close()


def test_edicion_conserva_la_foto_si_un_viaje_historico_la_referencia(monkeypatch):
    from modulos.identidad.casos_uso.vehiculos import GestorVehiculosConductor

    anterior = {
        "id": "vehiculo-1", "usuario_id": "conductor-1",
        "marca_modelo": "Toyota Corolla", "tipo_vehiculo": "auto",
        "anio": 2022, "patente": "AA123BB", "color": "Blanco",
        "foto_vehiculo": "storage/foto-anterior.jpg", "estado": "activo",
        "es_principal": True, "revision": 1,
    }
    eliminadas = []
    monkeypatch.setattr(
        vehiculos, "foto_referenciada_en_viajes", lambda _foto: True,
    )
    gestor = GestorVehiculosConductor(
        obtener=lambda _usuario, _id: anterior,
        actualizar=lambda _usuario, _id, datos, _revision: {
            **anterior, **datos, "foto_vehiculo": datos["foto_vehiculo"],
            "revision": 2,
        },
        guardar_imagen=lambda *_args: "storage/foto-nueva.jpg",
        eliminar_imagen=eliminadas.append,
        presentar_imagen=lambda ruta: ruta,
    )

    resultado = gestor.actualizar(
        "conductor-1",
        "vehiculo-1",
        {
            "marca_modelo": "Toyota Corolla",
            "tipo_vehiculo": "auto",
            "anio": 2022,
            "patente": "AA123BB",
            "color": "Blanco",
            "foto_vehiculo": "data:image/jpeg;base64,ZmFrZQ==",
        },
        revision=1,
    )

    assert resultado["foto_vehiculo"] == "storage/foto-nueva.jpg"
    assert eliminadas == []


def test_edicion_limpia_la_foto_anterior_si_ningun_viaje_la_referencia(monkeypatch):
    from modulos.identidad.casos_uso.vehiculos import GestorVehiculosConductor

    anterior = {
        "id": "vehiculo-1", "usuario_id": "conductor-1",
        "marca_modelo": "Toyota Corolla", "tipo_vehiculo": "auto",
        "anio": 2022, "patente": "AA123BB", "color": "Blanco",
        "foto_vehiculo": "storage/foto-anterior.jpg", "estado": "activo",
        "es_principal": True, "revision": 1,
    }
    eliminadas = []
    monkeypatch.setattr(
        vehiculos, "foto_referenciada_en_viajes", lambda _foto: False,
    )
    gestor = GestorVehiculosConductor(
        obtener=lambda _usuario, _id: anterior,
        actualizar=lambda _usuario, _id, datos, _revision: {
            **anterior, **datos, "foto_vehiculo": datos["foto_vehiculo"],
            "revision": 2,
        },
        guardar_imagen=lambda *_args: "storage/foto-nueva.jpg",
        eliminar_imagen=eliminadas.append,
        presentar_imagen=lambda ruta: ruta,
    )

    gestor.actualizar(
        "conductor-1",
        "vehiculo-1",
        {
            "marca_modelo": "Toyota Corolla",
            "tipo_vehiculo": "auto",
            "anio": 2022,
            "patente": "AA123BB",
            "color": "Blanco",
            "foto_vehiculo": "data:image/jpeg;base64,ZmFrZQ==",
        },
        revision=1,
    )

    assert eliminadas == ["storage/foto-anterior.jpg"]


def test_listado_de_flota_firma_fotos_privadas_en_un_solo_lote():
    from modulos.identidad.casos_uso.vehiculos import GestorVehiculosConductor

    rutas = ["storage/auto.jpg", "storage/trafic.jpg"]
    llamadas = []
    filas = [
        {
            "id": f"vehiculo-{indice}", "usuario_id": "conductor-1",
            "marca_modelo": "Vehículo", "foto_vehiculo": ruta,
            "estado": "activo", "es_principal": indice == 1,
        }
        for indice, ruta in enumerate(rutas, start=1)
    ]
    gestor = GestorVehiculosConductor(
        listar=lambda _usuario: filas,
        presentar_imagenes=lambda claves: (
            llamadas.append(claves)
            or {clave: f"https://firmada/{clave}" for clave in claves}
        ),
        presentar_imagen=lambda ruta: f"https://individual/{ruta}",
    )

    resultado = gestor.listar("conductor-1")

    assert llamadas == [rutas]
    assert [item["foto_vehiculo"] for item in resultado] == [
        f"https://firmada/{ruta}" for ruta in rutas
    ]


def datos_vehiculo(patente: str, marca_modelo: str = "Toyota Corolla") -> dict:
    return {
        "marca_modelo": marca_modelo,
        "marca": None,
        "modelo": None,
        "version": None,
        "tipo_vehiculo": "auto",
        "anio": 2022,
        "patente": patente,
        "color": "Blanco",
        "foto_vehiculo": "vehiculos/foto.jpg",
    }


def test_un_conductor_puede_asociar_varios_vehiculos_y_elegir_principal(base_vehiculos):
    primero = vehiculos.crear_vehiculo(
        "conductor-1", datos_vehiculo("AA123BB", "Toyota Corolla"),
    )
    segundo = vehiculos.crear_vehiculo(
        "conductor-1", datos_vehiculo("AB123CD", "Ford Focus"),
    )

    assert primero["es_principal"] == 1
    assert segundo["es_principal"] == 0
    assert len(vehiculos.listar_vehiculos("conductor-1")) == 2

    principal = vehiculos.establecer_vehiculo_principal(
        "conductor-1", segundo["id"],
    )
    lista = vehiculos.listar_vehiculos("conductor-1")
    primero_actualizado = next(item for item in lista if item["id"] == primero["id"])
    segundo_actualizado = next(item for item in lista if item["id"] == segundo["id"])

    assert principal["es_principal"] == 1
    assert primero_actualizado["es_principal"] == 0
    # Las dos filas cambian de revisión al cambiar la relación de principal.
    assert primero_actualizado["revision"] == primero["revision"] + 1
    assert segundo_actualizado["revision"] == segundo["revision"] + 1


def test_edicion_usa_revision_y_conserva_foto_si_no_se_reemplaza(base_vehiculos):
    original = vehiculos.crear_vehiculo(
        "conductor-1", datos_vehiculo("AA123BB"),
    )
    cambios = {
        **datos_vehiculo("AA123BB", "Toyota Corolla XEI"),
        "foto_vehiculo": None,
    }

    actualizado = vehiculos.actualizar_vehiculo(
        "conductor-1", original["id"], cambios, revision=1,
    )

    assert actualizado["marca_modelo"] == "Toyota Corolla XEI"
    assert actualizado["foto_vehiculo"] == "vehiculos/foto.jpg"
    assert actualizado["revision"] == 2

    with pytest.raises(ErrorIdentidad) as error:
        vehiculos.actualizar_vehiculo(
            "conductor-1", original["id"], cambios, revision=1,
        )
    assert error.value.codigo_http == 409


def test_un_conductor_no_puede_editar_ni_publicar_vehiculo_de_otro(base_vehiculos):
    propio = vehiculos.crear_vehiculo(
        "conductor-1", datos_vehiculo("AA123BB"),
    )

    with pytest.raises(ErrorIdentidad) as error_edicion:
        vehiculos.actualizar_vehiculo(
            "conductor-2", propio["id"], datos_vehiculo("AB123CD"), revision=1,
        )
    assert error_edicion.value.codigo_http == 404

    with pytest.raises(ErrorIdentidad) as error_publicacion:
        vehiculos.obtener_vehiculo_activo_para_publicacion(
            base_vehiculos, "conductor-2", propio["id"],
        )
    assert error_publicacion.value.codigo_http == 409


def test_baja_respeta_viajes_y_permite_quedar_sin_vehiculos_activos(base_vehiculos):
    principal = vehiculos.crear_vehiculo(
        "conductor-1", datos_vehiculo("AA123BB"),
    )
    segundo = vehiculos.crear_vehiculo(
        "conductor-1", datos_vehiculo("AB123CD", "Ford Focus"),
    )
    base_vehiculos.execute(
        "INSERT INTO viajes (id, conductor_id, vehiculo_id, estado) VALUES (?, ?, ?, ?)",
        ("viaje-1", "conductor-1", segundo["id"], "publicado"),
    )
    base_vehiculos.commit()

    with pytest.raises(ErrorIdentidad) as error:
        vehiculos.dar_de_baja_vehiculo("conductor-1", segundo["id"])
    assert error.value.codigo_http == 409

    base_vehiculos.execute(
        "UPDATE viajes SET estado = 'cancelado' WHERE id = 'viaje-1'",
    )
    base_vehiculos.commit()
    resultado = vehiculos.dar_de_baja_vehiculo("conductor-1", segundo["id"])

    assert resultado == {"ok": True, "estado": "baja"}
    lista = vehiculos.listar_vehiculos("conductor-1")
    assert next(item for item in lista if item["id"] == principal["id"])["es_principal"] == 1

    ultima_baja = vehiculos.dar_de_baja_vehiculo("conductor-1", principal["id"])
    assert ultima_baja == {"ok": True, "estado": "baja"}
    assert not [
        item for item in vehiculos.listar_vehiculos("conductor-1")
        if item["estado"] == "activo"
    ]


def test_reactivar_vehiculo_y_asignar_principal_solo_si_no_hay_otro_activo(base_vehiculos):
    primero = vehiculos.crear_vehiculo(
        "conductor-1", datos_vehiculo("AA123BB", "Toyota Corolla"),
    )
    segundo = vehiculos.crear_vehiculo(
        "conductor-1", datos_vehiculo("AB123CD", "Ford Focus"),
    )

    vehiculos.dar_de_baja_vehiculo("conductor-1", segundo["id"])
    restaurado = vehiculos.reactivar_vehiculo("conductor-1", segundo["id"])
    assert restaurado["estado"] == "activo"
    assert restaurado["es_principal"] == 0

    vehiculos.dar_de_baja_vehiculo("conductor-1", segundo["id"])
    vehiculos.dar_de_baja_vehiculo("conductor-1", primero["id"])
    restaurado_sin_activos = vehiculos.reactivar_vehiculo("conductor-1", primero["id"])
    assert restaurado_sin_activos["estado"] == "activo"
    assert restaurado_sin_activos["es_principal"] == 1


def test_patente_duplicada_deja_segundo_registro_pendiente_sin_bloquear_al_titular(
    base_vehiculos,
):
    titular = vehiculos.crear_vehiculo(
        "conductor-1", datos_vehiculo("AA123BB", "Toyota Corolla"),
    )

    disputa = vehiculos.crear_vehiculo(
        "conductor-2", datos_vehiculo("AA123BB", "Honda Civic"),
    )

    assert titular["estado_patente"] == "verificada"
    assert titular["estado"] == "activo"
    assert disputa["estado_patente"] == "pendiente_verificacion"
    assert disputa["estado"] == "activo"
    assert disputa["es_principal"] == 0
    assert vehiculos.obtener_vehiculo("conductor-1", titular["id"])["estado_patente"] == "verificada"
    titular_publicable = vehiculos.obtener_vehiculo_activo_para_publicacion(
        base_vehiculos, "conductor-1", titular["id"],
    )
    assert titular_publicable["patente"] == "AA123BB"


def test_patente_se_puede_reutilizar_despues_de_la_baja_del_vehiculo(base_vehiculos):
    original = vehiculos.crear_vehiculo(
        "conductor-1", datos_vehiculo("AA123BB"),
    )
    vehiculos.dar_de_baja_vehiculo("conductor-1", original["id"])

    nuevo_dueno = vehiculos.crear_vehiculo(
        "conductor-2", datos_vehiculo("AA123BB", "Toyota Corolla"),
    )

    assert nuevo_dueno["patente"] == "AA123BB"
    assert nuevo_dueno["estado"] == "activo"
    assert len(vehiculos.listar_vehiculos("conductor-1")) == 1
    assert vehiculos.listar_vehiculos("conductor-1")[0]["estado"] == "baja"


def test_reactivar_patente_en_conflicto_pasa_a_pendiente_y_no_bloquea_al_titular(
    base_vehiculos,
):
    antiguo = vehiculos.crear_vehiculo(
        "conductor-1", datos_vehiculo("AA123BB", "Toyota Corolla"),
    )
    vehiculos.dar_de_baja_vehiculo("conductor-1", antiguo["id"])
    titular = vehiculos.crear_vehiculo(
        "conductor-2", datos_vehiculo("AA123BB", "Honda Civic"),
    )

    reactivado = vehiculos.reactivar_vehiculo("conductor-1", antiguo["id"])

    assert reactivado["estado"] == "activo"
    assert reactivado["estado_patente"] == "pendiente_verificacion"
    assert reactivado["es_principal"] == 0
    assert vehiculos.obtener_vehiculo(
        "conductor-2", titular["id"],
    )["estado_patente"] == "verificada"




def test_publicacion_usa_la_categoria_del_vehiculo_elegido(base_vehiculos):
    datos = datos_vehiculo("AA123BB", "Renault Master")
    datos["tipo_vehiculo"] = "trafic"
    creado = vehiculos.crear_vehiculo("conductor-1", datos)

    resuelto = vehiculos.obtener_vehiculo_activo_para_publicacion(
        base_vehiculos, "conductor-1", creado["id"],
    )

    assert resuelto["tipo_vehiculo"] == "trafic"


def test_publicacion_resuelve_y_retorna_snapshot_del_vehiculo(base_vehiculos):
    creado = vehiculos.crear_vehiculo(
        "conductor-1", datos_vehiculo("AA123BB", "Toyota Corolla"),
    )

    resuelto = vehiculos.obtener_vehiculo_activo_para_publicacion(
        base_vehiculos, "conductor-1", creado["id"],
    )

    assert resuelto["id"] == creado["id"]
    assert resuelto["marca_modelo"] == "Toyota Corolla"
    assert resuelto["patente"] == "AA123BB"


def test_normalizacion_de_patente_se_aplica_tambien_en_el_caso_de_uso():
    from modulos.identidad.casos_uso.vehiculos import _normalizar

    assert _normalizar(datos_vehiculo("ab-123 cd"))["patente"] == "AB123CD"
    assert _normalizar(datos_vehiculo("abc 123"))["patente"] == "ABC123"


def test_caso_de_uso_rechaza_patentes_invalidas_aunque_no_pasaran_por_http():
    from modulos.identidad.casos_uso.vehiculos import _normalizar

    with pytest.raises(ErrorIdentidad) as error:
        _normalizar(datos_vehiculo("AB12-34"))

    assert error.value.codigo_http == 422


def test_fallo_al_verificar_foto_historica_no_invalida_una_edicion_confirmada():
    from modulos.identidad.casos_uso.vehiculos import GestorVehiculosConductor

    anterior = {
        "id": "vehiculo-1",
        "marca_modelo": "Toyota Corolla",
        "tipo_vehiculo": "auto",
        "anio": 2022,
        "patente": "AA123BB",
        "color": "Blanco",
        "foto_vehiculo": "storage/foto-anterior.jpg",
        "estado": "activo",
        "es_principal": True,
        "revision": 1,
    }
    eliminadas = []

    def falla_al_consultar_referencias(_ruta):
        raise RuntimeError("base de datos temporalmente no disponible")

    gestor = GestorVehiculosConductor(
        obtener=lambda _usuario, _id: anterior,
        actualizar=lambda _usuario, _id, datos, _revision: {
            **anterior,
            **datos,
            "foto_vehiculo": datos["foto_vehiculo"],
            "revision": 2,
        },
        guardar_imagen=lambda *_args: "storage/foto-nueva.jpg",
        eliminar_imagen=eliminadas.append,
        presentar_imagen=lambda ruta: ruta,
        foto_referenciada=falla_al_consultar_referencias,
    )

    resultado = gestor.actualizar(
        "conductor-1",
        "vehiculo-1",
        {
            **datos_vehiculo("AA123BB"),
            "foto_vehiculo": "data:image/jpeg;base64,ZmFrZQ==",
        },
        revision=1,
    )

    assert resultado["revision"] == 2
    assert resultado["foto_vehiculo"] == "storage/foto-nueva.jpg"
    # Ante la duda se conserva el archivo: nunca se borra una foto que podría
    # seguir siendo necesaria para un viaje histórico.
    assert eliminadas == []


def test_reactivar_vehiculo_utiliza_el_repositorio_inyectado():
    from modulos.identidad.casos_uso.vehiculos import GestorVehiculosConductor

    llamadas = []
    gestor = GestorVehiculosConductor(
        reactivar=lambda usuario, vehiculo: (
            llamadas.append((usuario, vehiculo))
            or {
                "id": vehiculo,
                "usuario_id": usuario,
                "foto_vehiculo": "storage/foto.jpg",
                "es_principal": 0,
            }
        ),
        presentar_imagen=lambda ruta: ruta,
    )

    resultado = gestor.reactivar("conductor-1", "vehiculo-1")

    assert llamadas == [("conductor-1", "vehiculo-1")]
    assert resultado["id"] == "vehiculo-1"
    assert resultado["es_principal"] is False


def test_alta_conserva_conflicto_de_patente_si_falla_la_compensacion_de_foto(caplog):
    from modulos.identidad.casos_uso.vehiculos import GestorVehiculosConductor

    intentos_limpieza = []

    def crear_con_patente_duplicada(_usuario, _datos):
        raise vehiculos.IntegrityError("patente duplicada")

    def falla_al_limpiar(ruta):
        intentos_limpieza.append(ruta)
        raise RuntimeError("Storage no disponible")

    gestor = GestorVehiculosConductor(
        crear=crear_con_patente_duplicada,
        guardar_imagen=lambda *_args: "vehiculos/conductor-1/nueva.jpg",
        eliminar_imagen=falla_al_limpiar,
        presentar_imagen=lambda ruta: ruta,
    )

    with pytest.raises(ErrorIdentidad) as error:
        gestor.crear(
            "conductor-1",
            {
                **datos_vehiculo("AA123BB"),
                "foto_vehiculo": "data:image/jpeg;base64,ZmFrZQ==",
            },
        )

    assert error.value.codigo_http == 409
    assert "patente" in error.value.mensaje.lower()
    assert intentos_limpieza == ["vehiculos/conductor-1/nueva.jpg"]
    assert "No se pudo compensar la imagen" in caplog.text


def test_edicion_conserva_error_de_revision_si_falla_la_compensacion_de_foto(caplog):
    from modulos.identidad.casos_uso.vehiculos import GestorVehiculosConductor

    anterior = {
        "id": "vehiculo-1",
        "usuario_id": "conductor-1",
        "marca_modelo": "Toyota Corolla",
        "tipo_vehiculo": "auto",
        "anio": 2022,
        "patente": "AA123BB",
        "color": "Blanco",
        "foto_vehiculo": "storage/foto-anterior.jpg",
        "estado": "activo",
        "es_principal": True,
        "revision": 1,
    }
    intentos_limpieza = []

    def actualizar_con_revision_obsoleta(*_args):
        raise ErrorIdentidad(409, "El vehículo cambió desde que lo abriste.")

    def falla_al_limpiar(ruta):
        intentos_limpieza.append(ruta)
        raise RuntimeError("Storage no disponible")

    gestor = GestorVehiculosConductor(
        obtener=lambda *_args: anterior,
        actualizar=actualizar_con_revision_obsoleta,
        guardar_imagen=lambda *_args: "vehiculos/conductor-1/reemplazo.jpg",
        eliminar_imagen=falla_al_limpiar,
        presentar_imagen=lambda ruta: ruta,
    )

    with pytest.raises(ErrorIdentidad) as error:
        gestor.actualizar(
            "conductor-1",
            "vehiculo-1",
            {
                **datos_vehiculo("AA123BB"),
                "foto_vehiculo": "data:image/jpeg;base64,ZmFrZQ==",
            },
            revision=1,
        )

    assert error.value.codigo_http == 409
    assert "cambió" in error.value.mensaje
    assert intentos_limpieza == ["vehiculos/conductor-1/reemplazo.jpg"]
    assert "No se pudo compensar la imagen" in caplog.text


def test_marca_y_modelo_se_guardan_separados_y_con_marca_canonica():
    from modulos.identidad.casos_uso.vehiculos import _normalizar

    datos = datos_vehiculo("AA123BB")
    datos.update({
        "marca": "  vw  ",
        "modelo": "  Polo   Comfortline ",
        "marca_modelo": "",
    })

    normalizados = _normalizar(datos)

    assert normalizados["marca"] == "Volkswagen"
    assert normalizados["modelo"] == "Polo Comfortline"
    assert normalizados["marca_modelo"] == "Volkswagen Polo Comfortline"


def test_marca_y_modelo_deben_informarse_en_conjunto():
    from modulos.identidad.casos_uso.vehiculos import _normalizar

    datos = datos_vehiculo("AA123BB")
    datos.update({"marca": "Toyota", "modelo": None})

    with pytest.raises(ErrorIdentidad) as error:
        _normalizar(datos)

    assert error.value.codigo_http == 422
    assert "marca como el modelo" in error.value.mensaje.lower()


def test_fichas_anteriores_con_marca_modelo_combinados_siguen_funcionando():
    from modulos.identidad.casos_uso.vehiculos import _normalizar

    datos = datos_vehiculo("AA123BB", "Mercedes-Benz Sprinter")
    datos.update({"marca": None, "modelo": None})

    normalizados = _normalizar(datos)

    assert normalizados["marca_modelo"] == "Mercedes-Benz Sprinter"
    assert normalizados["marca"] is None
    assert normalizados["modelo"] is None


def test_modelo_personalizado_no_se_restringe_al_catalogo():
    from modulos.identidad.casos_uso.vehiculos import _normalizar

    datos = datos_vehiculo("AA123BB")
    datos.update({
        "marca": "  Changan ",
        "modelo": "  CS55 Plus ",
        "marca_modelo": "",
    })

    normalizados = _normalizar(datos)

    assert normalizados["marca"] == "Changan"
    assert normalizados["modelo"] == "CS55 Plus"
    assert normalizados["marca_modelo"] == "Changan CS55 Plus"


def test_contrato_http_acepta_marca_y_modelo_como_campos_separados():
    from pydantic import ValidationError
    from modulos.identidad.modelos import VehiculoConductorBody

    foto = "data:image/jpeg;base64," + ("A" * 120)
    body = VehiculoConductorBody(
        marca_modelo="Volkswagen Polo",
        marca="Volkswagen",
        modelo="Polo",
        tipo_vehiculo="auto",
        anio=2022,
        patente="AA123BB",
        color="Blanco",
        foto_vehiculo=foto,
    )

    assert body.marca == "Volkswagen"
    assert body.modelo == "Polo"
    assert body.marca_modelo == "Volkswagen Polo"

    with pytest.raises(ValidationError):
        VehiculoConductorBody(
            marca_modelo="Volkswagen",
            marca="Volkswagen",
            modelo=None,
            tipo_vehiculo="auto",
            anio=2022,
            patente="AA123BB",
            color="Blanco",
            foto_vehiculo=foto,
        )


def test_version_de_vehiculo_se_normaliza_y_se_conserva():
    from modulos.identidad.casos_uso.vehiculos import _normalizar

    datos = datos_vehiculo("AA123BB")
    datos.update({
        "marca": "Toyota",
        "modelo": "Corolla",
        "version": "  XEI   Pack  ",
        "marca_modelo": "",
    })

    normalizados = _normalizar(datos)

    assert normalizados["version"] == "XEI Pack"


@pytest.mark.parametrize(
    "cambios",
    [
        {"marca": ["Toyota"], "modelo": "Corolla"},
        {"marca": "Toyota", "modelo": 123},
        {"marca": "Toyota", "modelo": "Corolla", "version": ["XEI"]},
        {"marca": "Toyota", "modelo": "Corolla", "color": {"nombre": "Blanco"}},
        {"marca": "Toyota", "modelo": "Corolla", "tipo_vehiculo": ["auto"]},
        {"marca": "Toyota", "modelo": "Corolla", "anio": 2022.5},
    ],
)
def test_datos_de_vehiculo_mal_tipados_se_rechazan_con_422(cambios):
    from modulos.identidad.casos_uso.vehiculos import _normalizar

    datos = datos_vehiculo("AA123BB")
    datos.update(cambios)

    with pytest.raises(ErrorIdentidad) as error:
        _normalizar(datos)

    assert error.value.codigo_http == 422


def test_patente_pendiente_no_habilita_publicacion_y_orienta_a_ticket_seguridad(
    base_vehiculos,
):
    vehiculos.crear_vehiculo(
        "conductor-1", datos_vehiculo("AA123BB", "Toyota Corolla"),
    )
    disputa = vehiculos.crear_vehiculo(
        "conductor-2", datos_vehiculo("AA123BB", "Honda Civic"),
    )

    with pytest.raises(ErrorIdentidad) as error:
        vehiculos.obtener_vehiculo_activo_para_publicacion(
            base_vehiculos, "conductor-2", disputa["id"],
        )

    assert error.value.codigo_http == 409
    assert "pendiente de verificación" in error.value.mensaje.lower()
    assert "seguridad" in error.value.mensaje.lower()



def test_seleccion_automatica_no_usa_vehiculo_pendiente(base_vehiculos):
    vehiculos.crear_vehiculo(
        "conductor-1", datos_vehiculo("AA123BB", "Toyota Corolla"),
    )
    vehiculos.crear_vehiculo(
        "conductor-2", datos_vehiculo("AA123BB", "Honda Civic"),
    )

    with pytest.raises(ErrorIdentidad) as error:
        vehiculos.obtener_vehiculo_activo_para_publicacion(
            base_vehiculos, "conductor-2", None,
        )

    assert error.value.codigo_http == 409
    assert "ticket de soporte" in error.value.mensaje.lower()
    assert "seguridad" in error.value.mensaje.lower()



def test_editar_vehiculo_con_patente_en_uso_lo_marca_pendiente(base_vehiculos):
    propio = vehiculos.crear_vehiculo(
        "conductor-2", datos_vehiculo("AB123CD", "Honda Civic"),
    )
    titular = vehiculos.crear_vehiculo(
        "conductor-1", datos_vehiculo("AA123BB", "Toyota Corolla"),
    )

    actualizado = vehiculos.actualizar_vehiculo(
        "conductor-2",
        propio["id"],
        datos_vehiculo("AA123BB", "Honda Civic"),
        revision=propio["revision"],
    )

    assert actualizado["estado_patente"] == "pendiente_verificacion"
    assert actualizado["es_principal"] == 0
    assert vehiculos.obtener_vehiculo(
        "conductor-1", titular["id"],
    )["estado_patente"] == "verificada"


def test_edicion_sin_cambiar_patente_no_degrada_al_titular_verificado(
    base_vehiculos,
):
    titular = vehiculos.crear_vehiculo(
        "conductor-1", datos_vehiculo("AA123BB", "Toyota Corolla"),
    )
    vehiculos.crear_vehiculo(
        "conductor-2", datos_vehiculo("AA123BB", "Honda Civic"),
    )

    actualizado = vehiculos.actualizar_vehiculo(
        "conductor-1",
        titular["id"],
        datos_vehiculo("AA123BB", "Toyota Corolla XEI"),
        revision=titular["revision"],
    )

    assert actualizado["estado_patente"] == "verificada"
    assert actualizado["marca_modelo"] == "Toyota Corolla XEI"


def test_reactivar_titular_verificado_no_lo_degrada_por_reclamo_pendiente(
    base_vehiculos,
):
    titular = vehiculos.crear_vehiculo(
        "conductor-1", datos_vehiculo("AA123BB", "Toyota Corolla"),
    )
    disputa = vehiculos.crear_vehiculo(
        "conductor-2", datos_vehiculo("AA123BB", "Honda Civic"),
    )
    vehiculos.dar_de_baja_vehiculo("conductor-1", titular["id"])

    reactivado = vehiculos.reactivar_vehiculo("conductor-1", titular["id"])

    assert disputa["estado_patente"] == "pendiente_verificacion"
    assert reactivado["estado_patente"] == "verificada"
    assert reactivado["es_principal"] == 1
    assert vehiculos.obtener_vehiculo(
        "conductor-2", disputa["id"],
    )["estado_patente"] == "pendiente_verificacion"


def test_disputa_de_patente_se_puede_reportar_como_ticket_de_seguridad():
    from modulos.soporte.modelos import TicketNuevo

    ticket = TicketNuevo(
        nombre="Ana Pérez",
        email="ana@example.com",
        tipo="seguridad",
        asunto="Disputa de titularidad de patente AA123BB",
        descripcion=(
            "Solicito revisar la titularidad de la patente AA123BB. "
            "Vehículo: vehiculo-en-revision. Adjunto documentación que acredita "
            "mi titularidad para que Soporte contraste el registro existente y me indique un canal seguro para presentar evidencia."
        ),
        origen="mobile",
    )

    assert ticket.tipo == "seguridad"
    assert "vehiculo-en-revision" in ticket.descripcion


def test_cuenta_eliminada_no_puede_crear_vehiculos(base_vehiculos):
    base_vehiculos.execute(
        "UPDATE usuarios SET eliminada_en = '2026-12-03T00:00:00Z' WHERE google_id = ?",
        ("conductor-1",),
    )
    base_vehiculos.commit()

    with pytest.raises(ErrorIdentidad) as error:
        vehiculos.crear_vehiculo(
            "conductor-1", datos_vehiculo("AA123BB"),
        )

    assert error.value.codigo_http == 404
    assert base_vehiculos.execute(
        "SELECT COUNT(*) FROM vehiculos_conductor WHERE usuario_id = ?",
        ("conductor-1",),
    ).fetchone()[0] == 0
