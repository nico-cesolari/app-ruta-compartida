# Archivo: backend/test_almacenamiento_compartido.py
"""Contratos de compatibilidad para adaptadores privados de almacenamiento."""

from __future__ import annotations

from importlib import import_module
from pathlib import Path

import pytest
from fastapi import HTTPException
from compartido import almacenamiento_privado


def test_fachadas_legacy_de_mensajeria_apuntan_a_los_adaptadores_compartidos():
    local_compartido = import_module("compartido.almacenamiento_local")
    storage_compartido = import_module("compartido.almacenamiento_supabase")

    local_mensajeria = import_module("modulos.mensajeria.almacenamiento_local")
    storage_mensajeria = import_module("modulos.mensajeria.almacenamiento_supabase")

    assert local_mensajeria is local_compartido
    assert storage_mensajeria is storage_compartido


def test_adaptador_local_usa_el_directorio_data_del_backend(monkeypatch):
    from compartido import almacenamiento_local

    monkeypatch.delenv("PRIVATE_MEDIA_LOCAL_DIR", raising=False)
    monkeypatch.delenv("CHAT_MEDIA_LOCAL_DIR", raising=False)
    monkeypatch.setattr(Path, "is_dir", lambda _self: False)
    monkeypatch.setattr(Path, "mkdir", lambda *_args, **_kwargs: None)

    directorio = almacenamiento_local._directorio_local()

    assert directorio == (
        Path(almacenamiento_local.__file__).resolve().parents[1]
        / "data"
        / "chat-media"
    )



def test_namespaces_separan_buckets_por_sensibilidad(monkeypatch):
    monkeypatch.setenv("SUPABASE_CHAT_MEDIA_BUCKET", "chat-test")
    monkeypatch.setenv("SUPABASE_USER_MEDIA_BUCKET", "user-test")
    monkeypatch.setenv("SUPABASE_IDENTITY_DOCUMENTS_BUCKET", "identity-test")

    assert almacenamiento_privado._bucket_para_ruta("viajes/chat-1/foto.jpg") == "chat-test"
    assert almacenamiento_privado._bucket_para_ruta("amigos/chat-1/foto.jpg") == "chat-test"
    # Las claves antiguas no se pierden durante la transición.
    assert almacenamiento_privado._bucket_para_ruta("identidad/u1/perfil/avatar.jpg") == "chat-test"
    assert almacenamiento_privado._bucket_para_ruta("perfiles/u1/avatar/foto.jpg") == "user-test"
    assert almacenamiento_privado._bucket_para_ruta("vehiculos/u1/principal/auto.jpg") == "user-test"
    assert almacenamiento_privado._bucket_para_ruta("licencias/u1/conducir/licencia.png") == "identity-test"


@pytest.mark.parametrize("ruta", [
    "../secreto.jpg",
    "/perfiles/u1/avatar.jpg",
    "perfiles/../secreto.jpg",
    "desconocido/u1/foto.jpg",
    "perfiles/u1//foto.jpg",
])
def test_gateway_rechaza_rutas_de_storage_invalidas(ruta):
    with pytest.raises(HTTPException) as error:
        almacenamiento_privado._bucket_para_ruta(ruta)
    assert error.value.status_code == 400



def test_cache_de_urls_firmadas_expulsa_solo_la_menos_usada(monkeypatch):
    cache = almacenamiento_privado._CACHE_URLS_FIRMADAS
    cache.clear()
    monkeypatch.setattr(almacenamiento_privado, "_MAX_URLS_FIRMADAS", 2)
    monkeypatch.setattr(almacenamiento_privado.time, "monotonic", lambda: 100.0)
    try:
        almacenamiento_privado._guardar_url_cacheada("a", "https://storage/a")
        almacenamiento_privado._guardar_url_cacheada("b", "https://storage/b")
        assert almacenamiento_privado._obtener_url_cacheada("a") == "https://storage/a"

        almacenamiento_privado._guardar_url_cacheada("c", "https://storage/c")

        assert almacenamiento_privado._obtener_url_cacheada("a") == "https://storage/a"
        assert almacenamiento_privado._obtener_url_cacheada("b") is None
        assert almacenamiento_privado._obtener_url_cacheada("c") == "https://storage/c"
        assert len(cache) == 2
    finally:
        cache.clear()


def test_cache_de_urls_firmadas_descarta_enlaces_vencidos(monkeypatch):
    cache = almacenamiento_privado._CACHE_URLS_FIRMADAS
    cache.clear()
    reloj = {"ahora": 100.0}
    monkeypatch.setattr(
        almacenamiento_privado.time, "monotonic",
        lambda: reloj["ahora"],
    )
    try:
        almacenamiento_privado._guardar_url_cacheada("a", "https://storage/a")
        reloj["ahora"] += 50 * 60 + 1

        assert almacenamiento_privado._obtener_url_cacheada("a") is None
        assert "a" not in cache
    finally:
        cache.clear()



def test_eliminacion_de_medios_se_divide_por_bucket(monkeypatch):
    grupos = []
    monkeypatch.setattr(
        almacenamiento_privado, "_usar_storage_local", lambda: False,
    )
    monkeypatch.setattr(
        almacenamiento_privado, "eliminar_objetos_supabase",
        lambda rutas, bucket: grupos.append((bucket, tuple(rutas))),
    )

    correcto = almacenamiento_privado.eliminar_objetos_privados([
        "viajes/chat-1/foto.jpg",
        "perfiles/u1/avatar/foto.jpg",
        "licencias/u1/conducir/licencia.png",
        "vehiculos/u1/principal/auto.jpg",
        "amigos/chat-2/archivo.pdf",
    ])

    assert correcto is True
    assert set(grupos) == {
        ("chat-media", ("viajes/chat-1/foto.jpg", "amigos/chat-2/archivo.pdf")),
        ("user-media", ("perfiles/u1/avatar/foto.jpg", "vehiculos/u1/principal/auto.jpg")),
        ("identity-documents", ("licencias/u1/conducir/licencia.png",)),
    }


def test_firma_multiple_urls_supabase_envia_rutas_en_una_peticion(monkeypatch):
    import json
    from compartido import almacenamiento_supabase

    monkeypatch.setenv("SUPABASE_URL", "https://project.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "service-role-test")
    monkeypatch.setattr(
        almacenamiento_supabase, "_asegurar_bucket_privado",
        lambda *_: None,
    )
    llamadas = []

    class Respuesta:
        status = 200

        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def read(self):
            return json.dumps([
                {
                    "path": "perfiles/u1/avatar/a.jpg",
                    "signedURL": "/object/sign/user-media/perfiles/u1/avatar/a.jpg?token=a",
                },
                {
                    "path": "perfiles/u1/avatar/b.jpg",
                    "signedURL": "/object/sign/user-media/perfiles/u1/avatar/b.jpg?token=b",
                },
            ]).encode("utf-8")

    def abrir(solicitud, timeout):
        llamadas.append((solicitud, timeout))
        return Respuesta()

    monkeypatch.setattr(
        almacenamiento_supabase.urllib.request, "urlopen", abrir,
    )

    resultado = almacenamiento_supabase.url_firmadas_supabase(
        ["perfiles/u1/avatar/a.jpg", "perfiles/u1/avatar/b.jpg"],
        3600,
        "user-media",
    )

    assert len(llamadas) == 1
    solicitud, timeout = llamadas[0]
    cuerpo = json.loads(solicitud.data.decode("utf-8"))
    assert solicitud.full_url == (
        "https://project.supabase.co/storage/v1/object/sign/user-media"
    )
    assert cuerpo == {
        "expiresIn": 3600,
        "paths": ["perfiles/u1/avatar/a.jpg", "perfiles/u1/avatar/b.jpg"],
    }
    assert timeout == 15
    assert resultado["perfiles/u1/avatar/a.jpg"].startswith(
        "https://project.supabase.co/storage/v1/object/sign/user-media/"
    )
    assert len(resultado) == 2


def test_firma_multiple_urls_supabase_omite_solo_el_objeto_ausente(monkeypatch):
    import json
    from compartido import almacenamiento_supabase

    monkeypatch.setenv("SUPABASE_URL", "https://project.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "service-role-test")
    monkeypatch.setattr(
        almacenamiento_supabase, "_asegurar_bucket_privado",
        lambda *_: None,
    )

    class Respuesta:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def read(self):
            return json.dumps([
                {
                    "path": "perfiles/u1/avatar/a.jpg",
                    "error": "missing",
                },
                {
                    "path": "perfiles/u1/avatar/b.jpg",
                    "signedURL": "/object/sign/user-media/perfiles/u1/avatar/b.jpg?token=b",
                },
            ]).encode("utf-8")

    monkeypatch.setattr(
        almacenamiento_supabase.urllib.request, "urlopen",
        lambda *_args, **_kwargs: Respuesta(),
    )

    resultado = almacenamiento_supabase.url_firmadas_supabase(
        ["perfiles/u1/avatar/a.jpg", "perfiles/u1/avatar/b.jpg"],
        3600,
        "user-media",
    )
    assert set(resultado) == {"perfiles/u1/avatar/b.jpg"}
    assert resultado["perfiles/u1/avatar/b.jpg"].endswith("?token=b")


def test_gateway_firma_por_lotes_agrupados_por_bucket_y_reutiliza_cache(monkeypatch):
    cache = almacenamiento_privado._CACHE_URLS_FIRMADAS
    cache.clear()
    monkeypatch.setenv("SUPABASE_URL", "https://project.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "service-role-test")
    monkeypatch.setenv("SUPABASE_USER_MEDIA_BUCKET", "user-test")
    monkeypatch.setenv("SUPABASE_IDENTITY_DOCUMENTS_BUCKET", "identity-test")
    monkeypatch.setattr(almacenamiento_privado, "_usar_storage_local", lambda: False)
    grupos = []

    def firmar(rutas, duracion, bucket):
        grupos.append((tuple(rutas), duracion, bucket))
        return {
            ruta: f"https://storage.example/signed/{ruta}"
            for ruta in rutas
        }

    monkeypatch.setattr(almacenamiento_privado, "url_firmadas_supabase", firmar)
    rutas = [
        "perfiles/u1/avatar/a.jpg",
        "vehiculos/u1/principal/a.jpg",
        "licencias/u1/conducir/a.png",
    ]
    try:
        resultado = almacenamiento_privado.urls_firmadas_privadas(rutas)
        segundo = almacenamiento_privado.urls_firmadas_privadas(rutas)

        assert len(grupos) == 2
        assert {grupo[2] for grupo in grupos} == {"user-test", "identity-test"}
        assert all(grupo[1] == almacenamiento_privado.DURACION_URL_FIRMADA_SEGUNDOS
                   for grupo in grupos)
        assert resultado == segundo
        assert set(resultado) == set(rutas)
    finally:
        cache.clear()


def test_gateway_firma_local_por_lotes_y_no_repite_claves_cacheadas(monkeypatch):
    cache = almacenamiento_privado._CACHE_URLS_FIRMADAS
    cache.clear()
    monkeypatch.setattr(almacenamiento_privado, "_usar_storage_local", lambda: True)
    llamadas = []
    monkeypatch.setattr(
        almacenamiento_privado,
        "crear_url_firmada_local",
        lambda ruta, duracion: llamadas.append((ruta, duracion)) or f"signed:{ruta}",
    )
    rutas = [
        "perfiles/u1/avatar/a.jpg",
        "vehiculos/u1/principal/a.jpg",
        "perfiles/u1/avatar/a.jpg",
    ]
    try:
        primero = almacenamiento_privado.urls_firmadas_privadas(rutas)
        segundo = almacenamiento_privado.urls_firmadas_privadas(rutas)

        assert primero == segundo
        assert set(primero) == set(rutas[:2])
        assert len(llamadas) == 2
        assert all(duracion == almacenamiento_privado.DURACION_URL_FIRMADA_SEGUNDOS
                   for _, duracion in llamadas)
    finally:
        cache.clear()


def test_gateway_divide_la_firma_supabase_en_lotes_de_cien(monkeypatch):
    cache = almacenamiento_privado._CACHE_URLS_FIRMADAS
    cache.clear()
    monkeypatch.setenv("SUPABASE_URL", "https://project.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "service-role-test")
    monkeypatch.setattr(almacenamiento_privado, "_usar_storage_local", lambda: False)
    llamadas = []

    def firmar(rutas, duracion, bucket):
        llamadas.append((len(rutas), duracion, bucket))
        return {ruta: f"https://storage.example/{ruta}" for ruta in rutas}

    monkeypatch.setattr(almacenamiento_privado, "url_firmadas_supabase", firmar)
    rutas = [f"perfiles/u1/avatar/{indice}.jpg" for indice in range(205)]
    try:
        resultado = almacenamiento_privado.urls_firmadas_privadas(rutas)

        assert [llamada[0] for llamada in llamadas] == [100, 100, 5]
        assert all(llamada[2] == "user-media" for llamada in llamadas)
        assert len(resultado) == 205
    finally:
        cache.clear()


def test_adaptador_identidad_representa_fotos_ausentes_como_none(monkeypatch):
    from modulos.identidad import almacenamiento

    rutas = [
        "perfiles/u1/avatar/existe.jpg",
        "vehiculos/u1/principal/ausente.jpg",
    ]
    monkeypatch.setattr(
        almacenamiento, "urls_firmadas_privadas",
        lambda _rutas: {
            "perfiles/u1/avatar/existe.jpg": "https://storage.example/ok",
        },
    )

    resultado = almacenamiento.presentar_imagenes_identidad(rutas)

    assert resultado == {
        "perfiles/u1/avatar/existe.jpg": "https://storage.example/ok",
        "vehiculos/u1/principal/ausente.jpg": None,
    }


def test_storage_local_publica_archivo_atomico_y_con_permisos_privados(tmp_path, monkeypatch):
    import stat
    from compartido import almacenamiento_local

    monkeypatch.setenv("PRIVATE_MEDIA_LOCAL_DIR", str(tmp_path))
    ruta = "perfiles/u1/avatar/foto.jpg"

    almacenamiento_local.guardar_objeto_local(ruta, b"imagen-completa")

    destino = tmp_path / ruta
    assert destino.read_bytes() == b"imagen-completa"
    assert stat.S_IMODE(destino.stat().st_mode) == 0o600
    assert list(destino.parent.iterdir()) == [destino]

    with pytest.raises(HTTPException) as error:
        almacenamiento_local.guardar_objeto_local(ruta, b"no-debe-reemplazar")

    assert error.value.status_code == 409
    assert destino.read_bytes() == b"imagen-completa"


def test_storage_local_no_deja_archivo_parcial_si_falla_escritura(tmp_path, monkeypatch):
    import os
    from compartido import almacenamiento_local

    monkeypatch.setenv("PRIVATE_MEDIA_LOCAL_DIR", str(tmp_path))

    def escribir_parcial_y_fallar(descriptor, _contenido):
        with os.fdopen(descriptor, "wb") as archivo:
            archivo.write(b"fragmento")
            archivo.flush()
            raise OSError("disco lleno")

    monkeypatch.setattr(
        almacenamiento_local, "_escribir_temporal",
        escribir_parcial_y_fallar,
    )

    with pytest.raises(HTTPException) as error:
        almacenamiento_local.guardar_objeto_local(
            "vehiculos/u1/principal/auto.jpg", b"imagen-completa",
        )

    assert error.value.status_code == 500
    assert not (tmp_path / "vehiculos/u1/principal/auto.jpg").exists()
    assert list(tmp_path.rglob("*.tmp")) == []


def test_bucket_por_namespace_usa_defaults_si_la_configuracion_esta_vacia(monkeypatch):
    monkeypatch.setenv("SUPABASE_CHAT_MEDIA_BUCKET", "chat-custom")
    monkeypatch.setenv("SUPABASE_USER_MEDIA_BUCKET", "   ")
    monkeypatch.setenv("SUPABASE_IDENTITY_DOCUMENTS_BUCKET", "\t ")

    assert almacenamiento_privado._bucket_para_ruta("viajes/chat-1/foto.jpg") == "chat-custom"
    assert almacenamiento_privado._bucket_para_ruta("identidad/u1/perfil/foto.jpg") == "chat-custom"
    assert almacenamiento_privado._bucket_para_ruta("perfiles/u1/avatar/foto.jpg") == "user-media"
    assert almacenamiento_privado._bucket_para_ruta("vehiculos/u1/principal/auto.jpg") == "user-media"
    assert almacenamiento_privado._bucket_para_ruta("licencias/u1/conducir/licencia.png") == "identity-documents"


def test_gateway_comun_rechaza_archivos_vacios_y_sobredimensionados_antes_de_storage(monkeypatch):
    from compartido import almacenamiento_supabase

    monkeypatch.setattr(almacenamiento_privado, "_usar_storage_local", lambda: True)
    monkeypatch.setattr(
        almacenamiento_privado, "guardar_objeto_local",
        lambda *_args: pytest.fail("No debe iniciar una escritura para un payload inválido."),
    )

    with pytest.raises(HTTPException) as vacio:
        almacenamiento_privado.subir_objeto_privado(
            "vehiculos/u1/principal/auto.jpg", b"", "image/jpeg",
        )
    assert vacio.value.status_code == 422

    with pytest.raises(HTTPException) as excedido:
        almacenamiento_privado.subir_objeto_privado(
            "viajes/chat-1/archivo.pdf",
            b"x" * (almacenamiento_supabase.MAX_ARCHIVO_BYTES + 1),
            "application/pdf",
        )
    assert excedido.value.status_code == 413
