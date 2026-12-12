# Archivo: backend/test_media_identidad.py
"""Pruebas de almacenamiento externo y consentimiento para documentos de Identidad."""
from __future__ import annotations

import base64
import io

from PIL import Image

import pytest
from fastapi import HTTPException
from modulos.identidad.errores import ErrorIdentidad

from modulos.identidad import almacenamiento, servicio_perfil


def _data_uri(mime: str = "png") -> str:
    contenido = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC"
    return f"data:image/{mime};base64,{contenido}"


def test_guarda_data_uri_en_storage_y_devuelve_solo_la_clave(monkeypatch):
    subidas = []
    monkeypatch.setattr(
        almacenamiento, "subir_objeto_privado",
        lambda *args: subidas.append(args),
    )

    clave = almacenamiento.guardar_imagen_identidad("usuario-1", "licencia", _data_uri())

    assert clave.startswith("licencias/usuario-1/conducir/")
    assert clave.endswith(".png")
    assert len(subidas) == 1
    assert subidas[0][1].startswith(bytes.fromhex("89504E470D0A1A0A"))
    assert subidas[0][2] == "image/png"


def test_foto_de_perfil_se_normaliza_y_se_guarda_en_su_namespace(monkeypatch):
    subidas = []
    monkeypatch.setattr(
        almacenamiento, "subir_objeto_privado",
        lambda *args: subidas.append(args),
    )
    fuente = Image.new("RGBA", (1800, 900), (200, 100, 20, 128))
    salida = io.BytesIO()
    fuente.save(salida, format="PNG")
    uri = "data:image/png;base64," + base64.b64encode(salida.getvalue()).decode()

    clave = almacenamiento.guardar_imagen_identidad("usuario-1", "perfil", uri)

    partes = clave.split("/")
    assert partes[0] == "perfiles"
    assert partes[1] != "usuario-1"
    assert partes[2] == "avatar"
    assert clave.endswith(".jpg")
    assert len(subidas) == 1
    assert subidas[0][2] == "image/jpeg"
    with Image.open(io.BytesIO(subidas[0][1])) as imagen:
        assert imagen.format == "JPEG"
        assert imagen.mode == "RGB"
        assert max(imagen.size) <= 1024


def test_foto_de_vehiculo_se_comprime_y_se_guarda_fuera_de_identidad(monkeypatch):
    subidas = []
    monkeypatch.setattr(
        almacenamiento, "subir_objeto_privado",
        lambda *args: subidas.append(args),
    )
    fuente = Image.new("RGB", (2400, 1200), (20, 90, 150))
    salida = io.BytesIO()
    fuente.save(salida, format="JPEG", quality=96)
    uri = "data:image/jpeg;base64," + base64.b64encode(salida.getvalue()).decode()

    clave = almacenamiento.guardar_imagen_identidad("usuario-1", "vehiculo", uri)

    partes = clave.split("/")
    assert partes[0] == "vehiculos"
    assert partes[1] != "usuario-1"
    assert partes[2] == "principal"
    assert clave.endswith(".jpg")
    assert subidas[0][2] == "image/jpeg"
    with Image.open(io.BytesIO(subidas[0][1])) as imagen:
        assert max(imagen.size) <= 1920


def test_data_uri_de_imagen_no_admitida_no_se_persiste_como_texto():
    with pytest.raises(HTTPException) as error:
        almacenamiento.guardar_imagen_identidad(
            "usuario-1", "perfil", "data:image/gif;base64,R0lGODlh",
        )
    assert error.value.status_code == 422


def test_url_externa_no_se_admite_como_foto_de_vehiculo():
    with pytest.raises(HTTPException) as error:
        almacenamiento.guardar_imagen_identidad(
            "usuario-1", "vehiculo", "https://example.com/auto.jpg",
        )
    assert error.value.status_code == 422


def test_foto_externa_no_se_copia_a_storage(monkeypatch):
    monkeypatch.setattr(
        almacenamiento, "subir_objeto_privado",
        lambda *_: pytest.fail("No debe copiar una URL externa."),
    )
    url = "https://images.example.com/avatar.jpg"
    assert almacenamiento.guardar_imagen_identidad("usuario-1", "perfil", url) == url
    assert almacenamiento.presentar_imagen_identidad(url) == url


def test_clave_privada_se_presenta_como_url_firmada(monkeypatch):
    monkeypatch.setattr(
        almacenamiento, "url_firmada_privada",
        lambda clave: f"https://storage.example.com/signed/{clave}",
    )
    clave = "identidad/usuario-1/perfil/avatar.jpg"
    assert almacenamiento.presentar_imagen_identidad(clave) == (
        f"https://storage.example.com/signed/{clave}"
    )


def test_elimina_solo_claves_del_prefijo_identidad(monkeypatch):
    eliminados = []
    monkeypatch.setattr(almacenamiento, "eliminar_objetos_privados", eliminados.append)
    almacenamiento.eliminar_imagen_identidad("identidad/usuario-1/perfil/a.jpg")
    almacenamiento.eliminar_imagen_identidad("https://example.com/a.jpg")
    almacenamiento.eliminar_imagen_identidad("data:image/jpeg;base64,abc")
    assert eliminados == [["identidad/usuario-1/perfil/a.jpg"]]


def test_licencia_requiere_consentimiento_antes_de_contactar_openai(monkeypatch):
    monkeypatch.setattr(
        servicio_perfil, "analizar_licencia_con_ia",
        lambda *_: pytest.fail("No debe enviar datos sin consentimiento."),
    )
    monkeypatch.setattr(
        servicio_perfil, "guardar_imagen_identidad",
        lambda *_: pytest.fail("No debe guardar documentos sin consentimiento."),
    )
    with pytest.raises(ErrorIdentidad) as error:
        servicio_perfil.validar_y_guardar_licencia(
            "usuario-1", _data_uri(), False,
        )
    assert error.value.codigo_http == 422


def test_licencia_con_consentimiento_guarda_clave_storage_y_no_base64(monkeypatch):
    registros = []
    eliminados = []
    monkeypatch.setattr(servicio_perfil, "obtener_imagen_licencia", lambda *_: None)
    monkeypatch.setattr(
        servicio_perfil, "guardar_imagen_identidad",
        lambda *_: "identidad/usuario-1/licencia/nueva.jpg",
    )
    monkeypatch.setattr(
        servicio_perfil, "analizar_licencia_con_ia",
        lambda imagen: {
            "es_licencia_conducir": True, "legible": True,
            "fecha_vencimiento": "2027-01-01", "nombre_completo": "Ana María Pérez",
            "confianza": 0.98, "motivo": "Datos visibles.",
        },
    )
    monkeypatch.setattr(servicio_perfil, "guardar_licencia_repo", registros.append)
    monkeypatch.setattr(servicio_perfil, "eliminar_imagen_identidad", eliminados.append)

    resultado = servicio_perfil.validar_y_guardar_licencia(
        "usuario-1", _data_uri(), True,
    )

    assert resultado["estado"] == "validada"
    assert registros[0]["imagen"] == "identidad/usuario-1/licencia/nueva.jpg"
    assert not registros[0]["imagen"].startswith("data:image/")
    assert eliminados == []


def test_reemplazar_licencia_elimina_documento_anterior(monkeypatch):
    eliminados = []
    monkeypatch.setattr(servicio_perfil, "obtener_imagen_licencia",
                        lambda *_: "identidad/usuario-1/licencia/anterior.jpg")
    monkeypatch.setattr(servicio_perfil, "guardar_imagen_identidad",
                        lambda *_: "identidad/usuario-1/licencia/nueva.jpg")
    monkeypatch.setattr(servicio_perfil, "analizar_licencia_con_ia", lambda *_: {
        "es_licencia_conducir": True, "legible": True,
        "fecha_vencimiento": "2027-01-01", "nombre_completo": "Ana María Pérez",
        "confianza": 0.98, "motivo": "Datos visibles.",
    })
    monkeypatch.setattr(servicio_perfil, "guardar_licencia_repo", lambda *_: None)
    monkeypatch.setattr(servicio_perfil, "eliminar_imagen_identidad", eliminados.append)

    servicio_perfil.validar_y_guardar_licencia("usuario-1", _data_uri(), True)

    assert eliminados == ["identidad/usuario-1/licencia/anterior.jpg"]



def test_fallo_al_eliminar_imagen_se_persiste_en_cola_durable(monkeypatch):
    from contextlib import contextmanager

    llamadas = []
    monkeypatch.setattr(almacenamiento, "eliminar_objetos_privados", lambda _rutas: False)

    @contextmanager
    def abrir():
        yield object()

    monkeypatch.setattr(almacenamiento, "conexion", abrir)
    monkeypatch.setattr(
        almacenamiento, "encolar_objetos",
        lambda con, rutas: llamadas.append(rutas),
    )

    clave = "vehiculos/u1/principal/auto.jpg"
    almacenamiento.eliminar_imagen_identidad(clave)

    assert llamadas == [[clave]]


def test_baja_de_cuenta_recolecta_rutas_legacy_y_nuevas():
    from modulos.identidad.casos_uso.perfil import _claves_storage_identidad

    rutas = _claves_storage_identidad(
        {"foto": "perfiles/u1/avatar/foto.jpg"},
        {"foto_vehiculo": "vehiculos/u1/principal/auto.jpg"},
        "licencias/u1/conducir/licencia.png",
    )

    assert rutas == [
        "licencias/u1/conducir/licencia.png",
        "perfiles/u1/avatar/foto.jpg",
        "vehiculos/u1/principal/auto.jpg",
    ]
    heredadas = _claves_storage_identidad(
        {"foto": "identidad/u1/perfil/foto.jpg"},
        {"foto_vehiculo": None},
        "https://external.example/licencia.jpg",
    )
    assert heredadas == ["identidad/u1/perfil/foto.jpg"]



def test_rechaza_contenido_que_no_coincide_con_el_mime_declarado():
    fuente = Image.new("RGB", (4, 4), (30, 60, 90))
    salida = io.BytesIO()
    fuente.save(salida, format="JPEG")
    uri_falso = "data:image/png;base64," + base64.b64encode(salida.getvalue()).decode()

    with pytest.raises(HTTPException) as error:
        almacenamiento.guardar_imagen_identidad(
            "usuario-1", "perfil", uri_falso,
        )

    assert error.value.status_code == 422


def test_rechaza_base64_excesivo_antes_de_decodificar(monkeypatch):
    import compartido.medios as medios

    maximo_codificado = 4 * ((medios._MAX_BYTES["vehiculo"] + 2) // 3)
    uri = "data:image/jpeg;base64," + ("A" * (maximo_codificado + 1))
    monkeypatch.setattr(
        medios.base64, "b64decode",
        lambda *_args, **_kwargs: pytest.fail("No debe decodificar una carga sobredimensionada."),
    )

    with pytest.raises(HTTPException) as error:
        almacenamiento.guardar_imagen_identidad("usuario-1", "vehiculo", uri)

    assert error.value.status_code == 413


def test_limita_tamano_de_url_externa_de_perfil():
    with pytest.raises(HTTPException) as error:
        almacenamiento.guardar_imagen_identidad(
            "usuario-1", "perfil", "https://images.example.com/" + ("a" * 2048),
        )

    assert error.value.status_code == 413
