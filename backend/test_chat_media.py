# Archivo: backend/test_chat_media.py
# Responsabilidad: Verifica el comportamiento de «test chat media».
# Diseño de sistemas: Test Pyramid / Arrange-Act-Assert.
# Principio SOLID: SRP: un comportamiento observable por prueba.
# @ruta-compartida-doc:v1:start
# @ruta-compartida-doc:v1:end
"""Pruebas de validación y procesamiento de adjuntos del chat, sin credenciales de Storage."""
import asyncio
import io
import os
import tempfile
import threading
import time
import unittest
from urllib.parse import parse_qs, urlsplit
from unittest.mock import patch
from types import SimpleNamespace

from fastapi import HTTPException, UploadFile
from PIL import Image
from starlette.datastructures import Headers

import chat_media
import modulos.mensajeria.validacion_archivos as validacion_archivos


def crear_upload(nombre: str, contenido: bytes, mime: str) -> UploadFile:
    return UploadFile(
        file=io.BytesIO(contenido),
        filename=nombre,
        headers=Headers({"content-type": mime}),
    )


class ChatMediaTests(unittest.TestCase):
    def test_bloquea_ejecutables_por_extension(self):
        archivo = crear_upload("payload.exe", b"MZ\x00\x00", "application/octet-stream")
        with self.assertRaises(HTTPException) as error:
            asyncio.run(chat_media.leer_y_validar_archivo(archivo))
        self.assertEqual(error.exception.status_code, 415)

    def test_rechaza_byte_nulo_en_archivos_de_texto(self):
        archivo = crear_upload("notas.txt", b"texto valido\x00payload", "text/plain")
        with self.assertRaises(HTTPException) as error:
            asyncio.run(chat_media.leer_y_validar_archivo(archivo))
        self.assertEqual(error.exception.status_code, 415)
        self.assertIn("datos binarios", error.exception.detail)

    def test_acepta_archivo_zip_valido(self):
        import zipfile

        salida = io.BytesIO()
        with zipfile.ZipFile(salida, "w", compression=zipfile.ZIP_DEFLATED) as paquete:
            paquete.writestr("LEEME.txt", "Documento compartido")
        contenido_esperado = salida.getvalue()
        archivo = crear_upload("adjunto.zip", contenido_esperado, "application/zip")

        contenido, informacion = asyncio.run(chat_media.leer_y_validar_archivo(archivo))

        self.assertEqual(contenido, contenido_esperado)
        self.assertEqual(informacion["mime"], "application/zip")
        self.assertEqual(informacion["tipo"], "file")

    def test_rechaza_zip_con_extension_correcta_pero_contenido_invalido(self):
        archivo = crear_upload("adjunto.zip", bytes((0x50, 0x4B, 0x03, 0x04)) + b"contenido truncado", "application/zip")
        with self.assertRaises(HTTPException) as error:
            asyncio.run(chat_media.leer_y_validar_archivo(archivo))
        self.assertEqual(error.exception.status_code, 415)

    def test_rechaza_zip_con_demasiadas_entradas(self):
        import zipfile

        salida = io.BytesIO()
        with zipfile.ZipFile(salida, "w") as paquete:
            paquete.writestr("uno.txt", "1")
            paquete.writestr("dos.txt", "2")
            paquete.writestr("tres.txt", "3")
        archivo = crear_upload("adjunto.zip", salida.getvalue(), "application/zip")

        with patch.object(validacion_archivos, "MAX_ENTRADAS_OFFICE", 2):
            with self.assertRaises(HTTPException) as error:
                asyncio.run(chat_media.leer_y_validar_archivo(archivo))

        self.assertEqual(error.exception.status_code, 415)
        self.assertIn("demasiados", error.exception.detail)

    def test_rechaza_zip_con_expansion_declarada_excesiva(self):
        import zipfile

        salida = io.BytesIO()
        with zipfile.ZipFile(salida, "w", compression=zipfile.ZIP_DEFLATED) as paquete:
            paquete.writestr("expansion.txt", "contenido mayor al límite")
        archivo = crear_upload("adjunto.zip", salida.getvalue(), "application/zip")

        with patch.object(validacion_archivos, "MAX_BYTES_DESCOMPRIMIDOS_OFFICE", 10):
            with self.assertRaises(HTTPException) as error:
                asyncio.run(chat_media.leer_y_validar_archivo(archivo))

        self.assertEqual(error.exception.status_code, 415)
        self.assertIn("100 MB", error.exception.detail)

    def test_rechaza_pdf_que_no_tiene_firma_pdf(self):
        archivo = crear_upload("contrato.pdf", b"esto no es un pdf", "application/pdf")
        with self.assertRaises(HTTPException) as error:
            asyncio.run(chat_media.leer_y_validar_archivo(archivo))
        self.assertEqual(error.exception.status_code, 415)

    def test_rechaza_mime_incompatible_con_extension(self):
        archivo = crear_upload("notas.txt", b"contenido de texto", "application/pdf")
        with self.assertRaises(HTTPException) as error:
            asyncio.run(chat_media.leer_y_validar_archivo(archivo))
        self.assertEqual(error.exception.status_code, 415)
        self.assertIn("MIME", error.exception.detail)

    def test_rechaza_archivo_mayor_a_15_mb(self):
        archivo = crear_upload("grande.pdf", b"x" * (chat_media.MAX_ARCHIVO_BYTES + 1), "application/pdf")
        with self.assertRaises(HTTPException) as error:
            asyncio.run(chat_media.leer_y_validar_archivo(archivo))
        self.assertEqual(error.exception.status_code, 413)
        self.assertIn("15 MB", error.exception.detail)

    def test_inspeccion_de_imagen_se_ejecuta_fuera_del_event_loop(self):
        hilo_event_loop = threading.get_ident()
        hilos_inspeccion = []
        inspeccionar = validacion_archivos._validar_firma

        def registrar_hilo(contenido, extension):
            hilos_inspeccion.append(threading.get_ident())
            return inspeccionar(contenido, extension)

        fuente = Image.new("RGB", (20, 20), color=(10, 20, 30))
        png = io.BytesIO()
        fuente.save(png, format="PNG")
        archivo = crear_upload("foto.png", png.getvalue(), "image/png")
        with patch.object(validacion_archivos, "_validar_firma", side_effect=registrar_hilo):
            asyncio.run(validacion_archivos.leer_y_validar_archivo(archivo))

        self.assertEqual(len(hilos_inspeccion), 1)
        self.assertNotEqual(hilos_inspeccion[0], hilo_event_loop)

    def test_valida_y_comprime_imagen_respetando_lado_maximo(self):
        fuente = Image.new("RGB", (1900, 950), color=(181, 84, 31))
        png = io.BytesIO()
        fuente.save(png, format="PNG")
        archivo = crear_upload("foto.png", png.getvalue(), "image/png")

        contenido, metadatos = asyncio.run(chat_media.leer_y_validar_archivo(archivo))
        comprimida, miniatura, ancho, alto = chat_media.procesar_imagen(contenido)

        self.assertEqual(metadatos["tipo"], "image")
        self.assertTrue(comprimida.startswith(b"\xff\xd8\xff"))
        with Image.open(io.BytesIO(comprimida)) as imagen:
            self.assertLessEqual(max(imagen.size), 1600)
            self.assertEqual((ancho, alto), imagen.size)
        with Image.open(io.BytesIO(miniatura)) as vista_previa:
            self.assertLessEqual(max(vista_previa.size), 400)

    def test_rechaza_imagen_cuyo_formato_real_no_coincide_con_extension(self):
        fuente = Image.new("RGB", (20, 20), color=(20, 80, 120))
        png = io.BytesIO()
        fuente.save(png, format="PNG")
        archivo = crear_upload("foto.jpg", png.getvalue(), "image/jpeg")

        with self.assertRaises(HTTPException) as error:
            asyncio.run(chat_media.leer_y_validar_archivo(archivo))

        self.assertEqual(error.exception.status_code, 415)
        self.assertIn("extensión", error.exception.detail)

    def test_rechaza_dimensiones_que_superan_el_limite_de_pixeles(self):
        imagen = SimpleNamespace(size=(10_000, 6_000), format="JPEG")

        with self.assertRaises(HTTPException) as error:
            validacion_archivos._exigir_imagen_admisible(imagen, ".jpg")

        self.assertEqual(error.exception.status_code, 415)
        self.assertIn("resolución", error.exception.detail)

    def test_rechaza_documentos_office_con_expansion_descomprimida_excesiva(self):
        entrada = SimpleNamespace(
            file_size=validacion_archivos.MAX_BYTES_DESCOMPRIMIDOS_OFFICE + 1,
            compress_size=1,
            flag_bits=0,
        )

        with self.assertRaises(HTTPException) as error:
            validacion_archivos._validar_limites_office([entrada])

        self.assertEqual(error.exception.status_code, 415)
        self.assertIn("descomprimido", error.exception.detail)

    def test_rechaza_documentos_office_con_demasiados_componentes(self):
        entrada = SimpleNamespace(file_size=0, compress_size=0, flag_bits=0)
        entradas = [
            entrada
            for _ in range(validacion_archivos.MAX_ENTRADAS_OFFICE + 1)
        ]

        with self.assertRaises(HTTPException) as error:
            validacion_archivos._validar_limites_office(entradas)

        self.assertEqual(error.exception.status_code, 415)
        self.assertIn("componentes", error.exception.detail)

    def test_presentar_ubicacion_fija_devuelve_campos_tipados(self):
        contenido = chat_media.PREFIJO_UBICACION + '{"lat":-32.4,"lng":-63.2,"address":"Centro"}'
        mensaje = chat_media.presentar_mensaje_adjunto({"id": "m1", "contenido": contenido})
        self.assertEqual(mensaje["tipo"], "location")
        self.assertEqual(mensaje["location"]["lat"], -32.4)
        self.assertEqual(mensaje["location"]["address"], "Centro")

    def test_presentar_ubicacion_viva_no_expone_marcador_interno(self):
        datos = {"id": "s1", "sessionId": "s1", "lastLat": -32.4, "lastLng": -63.2, "status": "active"}
        contenido = chat_media.PREFIJO_UBICACION_VIVA + __import__("json").dumps(datos)
        mensaje = chat_media.presentar_mensaje_adjunto({"id": "m2", "contenido": contenido})
        self.assertEqual(mensaje["tipo"], "live_location")
        self.assertEqual(mensaje["liveLocation"]["id"], "s1")
        self.assertNotIn(chat_media.PREFIJO_UBICACION_VIVA, mensaje["contenido"])

    def test_resumen_ubicacion_fija_no_expone_coordenadas(self):
        contenido = chat_media.PREFIJO_UBICACION + '{"lat":-32.4,"lng":-63.2,"address":"Centro"}'
        self.assertEqual(chat_media.resumir_contenido_adjunto(contenido), "Ubicación")
        self.assertNotIn("-32.4", chat_media.resumir_contenido_adjunto(contenido))

    def test_resumen_ubicacion_en_tiempo_real_no_expone_coordenadas(self):
        contenido = chat_media.PREFIJO_UBICACION_VIVA + '{"lastLat":-32.4,"lastLng":-63.2,"status":"active"}'
        self.assertEqual(chat_media.resumir_contenido_adjunto(contenido), "Ubicación en tiempo real")
        self.assertNotIn("-32.4", chat_media.resumir_contenido_adjunto(contenido))

    def test_resumen_del_mensaje_no_expone_claves_privadas(self):
        contenido = chat_media.serializar_adjunto(
            "image",
            [{
                "objeto": "viajes/chat/abc.jpg",
                "miniatura": "viajes/chat/abc_mini.jpg",
                "nombre": "foto.jpg",
                "bytes": 123,
                "mime": "image/jpeg",
                "ancho": 120,
                "alto": 80,
            }],
        )
        self.assertEqual(chat_media.resumir_contenido_adjunto(contenido), "Foto")
        self.assertNotIn("viajes/chat/abc.jpg", chat_media.resumir_contenido_adjunto(contenido))


    def test_valida_audio_m4a_y_lo_identifica_como_mensaje_de_voz(self):
        contenido = bytes([0, 0, 0, 24]) + b"ftypM4A " + bytes(4) + b"M4A isom"
        archivo = crear_upload("mensaje-de-voz.m4a", contenido, "audio/mp4")
        bruto, metadatos = asyncio.run(chat_media.leer_y_validar_archivo(archivo))

        self.assertEqual(bruto, contenido)
        self.assertEqual(metadatos["tipo"], "audio")
        self.assertEqual(metadatos["mime"], "audio/mp4")
        self.assertIn(".m4a", chat_media.TIPOS_AUDIO)

    def test_rechaza_audio_falso_con_extension_m4a(self):
        archivo = crear_upload("mensaje-de-voz.m4a", b"esto no es un audio", "audio/mp4")
        with self.assertRaises(HTTPException) as error:
            asyncio.run(chat_media.leer_y_validar_archivo(archivo))
        self.assertEqual(error.exception.status_code, 415)

    def test_resumen_de_audio_no_expone_la_ruta_privada(self):
        contenido = chat_media.serializar_adjunto(
            "audio",
            [{
                "objeto": "viajes/chat-demo/voz.m4a",
                "nombre": "mensaje-de-voz.m4a",
                "bytes": 2048,
                "mime": "audio/mp4",
                "ancho": None,
                "alto": None,
            }],
        )

        self.assertEqual(chat_media.resumir_contenido_adjunto(contenido), "Mensaje de voz")
        self.assertNotIn("viajes/chat-demo/voz.m4a", chat_media.resumir_contenido_adjunto(contenido))


    def test_presentacion_no_firma_rutas_ajenas_a_la_conversacion(self):
        from modulos.mensajeria.formato_adjuntos import url_firmada_privada

        casos = [
            "viajes/otro-chat/secreto.pdf",
            "licencias/usuario/documento.pdf",
            "identidad/usuario/documento.pdf",
            "viajes/chat-propio/subdirectorio/secreto.pdf",
        ]
        for objeto in casos:
            with self.subTest(objeto=objeto):
                contenido = chat_media.serializar_adjunto(
                    "file", [{
                        "objeto": objeto, "nombre": "archivo.pdf",
                        "bytes": 10, "mime": "application/pdf",
                    }],
                )
                mensaje = {
                    "id": "mensaje-falso", "contenido": contenido,
                    "_chat_tipo": "viaje",
                    "_chat_conversacion_id": "chat-propio",
                }
                with patch(
                    "modulos.mensajeria.formato_adjuntos.url_firmada_privada",
                    wraps=url_firmada_privada,
                ) as firmar:
                    resultado = chat_media.presentar_mensaje_adjunto(mensaje)

                firmar.assert_not_called()
                self.assertEqual(resultado["estado_envio"], "failed")
                self.assertEqual(resultado["adjuntos"], [])
                self.assertNotIn("_chat_tipo", resultado)
                self.assertNotIn("_chat_conversacion_id", resultado)

    def test_presentacion_solo_firma_objetos_del_namespace_y_chat_actual(self):
        contenido = chat_media.serializar_adjunto(
            "image", [{
                "objeto": "viajes/chat-propio/foto_1.jpg",
                "miniatura": "viajes/chat-propio/foto_1_mini.jpg",
                "nombre": "foto.jpg", "bytes": 100,
                "mime": "image/jpeg", "ancho": 20, "alto": 20,
            }],
        )
        mensaje = {
            "id": "mensaje-foto", "contenido": contenido,
            "_chat_tipo": "viaje",
            "_chat_conversacion_id": "chat-propio",
        }
        with patch(
            "modulos.mensajeria.formato_adjuntos.url_firmada_privada",
            side_effect=lambda ruta: "https://firmado.example/" + ruta,
        ) as firmar:
            resultado = chat_media.presentar_mensaje_adjunto(mensaje)

        self.assertEqual(resultado["estado_envio"], "sent")
        self.assertEqual(len(resultado["adjuntos"]), 1)
        self.assertEqual(
            resultado["adjuntos"][0]["url"],
            "https://firmado.example/viajes/chat-propio/foto_1.jpg",
        )
        self.assertEqual(
            resultado["adjuntos"][0]["thumbnailUrl"],
            "https://firmado.example/viajes/chat-propio/foto_1_mini.jpg",
        )
        self.assertEqual(firmar.call_count, 2)

    def test_storage_local_guarda_y_sirve_adjuntos_con_url_firmada(self):
        with tempfile.TemporaryDirectory() as directorio:
            entorno = {
                "SUPABASE_URL": "",
                "SUPABASE_SERVICE_ROLE_KEY": "",
                "CHAT_MEDIA_LOCAL_DIR": directorio,
                "JWT_SECRET": "secreto-de-prueba",
            }
            with patch.dict(os.environ, entorno, clear=False):
                chat_media._CACHE_URLS_FIRMADAS.clear()
                ruta = "viajes/chat-demo/contrato.pdf"
                contenido = b"%PDF-1.7\ncontenido de prueba"
                chat_media.subir_objeto_privado(ruta, contenido, "application/pdf")

                url = chat_media.url_firmada_privada(ruta)
                partes = urlsplit(url)
                parametros = parse_qs(partes.query)
                token = partes.path.rsplit("/", 1)[-1]
                bytes_leidos, mime, nombre = chat_media.leer_objeto_local_firmado(
                    token, int(parametros["expires"][0]), parametros["sig"][0]
                )

                self.assertEqual(bytes_leidos, contenido)
                self.assertEqual(mime, "application/pdf")
                self.assertEqual(nombre, "contrato.pdf")
                self.assertTrue(partes.path.startswith("/media/private/"))

    def test_storage_local_rechaza_url_con_firma_alterada(self):
        with tempfile.TemporaryDirectory() as directorio:
            entorno = {
                "SUPABASE_URL": "",
                "SUPABASE_SERVICE_ROLE_KEY": "",
                "CHAT_MEDIA_LOCAL_DIR": directorio,
                "JWT_SECRET": "secreto-de-prueba",
            }
            with patch.dict(os.environ, entorno, clear=False):
                with self.assertRaises(HTTPException) as error:
                    chat_media.leer_objeto_local_firmado("dmlhamVzL2Zha2UucGRm", int(time.time()) + 60, "0" * 64)
                self.assertEqual(error.exception.status_code, 403)

    def test_storage_local_rechaza_url_vencida(self):
        with tempfile.TemporaryDirectory() as directorio:
            entorno = {
                "SUPABASE_URL": "",
                "SUPABASE_SERVICE_ROLE_KEY": "",
                "CHAT_MEDIA_LOCAL_DIR": directorio,
                "JWT_SECRET": "secreto-de-prueba",
            }
            with patch.dict(os.environ, entorno, clear=False):
                with self.assertRaises(HTTPException) as error:
                    chat_media.leer_objeto_local_firmado("dmlhamVzL2Zha2UucGRm", int(time.time()) - 1, "firma")
                self.assertEqual(error.exception.status_code, 403)


if __name__ == "__main__":
    unittest.main()
