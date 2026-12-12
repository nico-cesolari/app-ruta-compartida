# Archivo: backend/test_pubsub_dsn.py
"""Pruebas de seguridad del DSN PostgreSQL del bus de chat."""

from modulos.mensajeria import pubsub


def test_pubsub_reemplaza_sslmode_inseguro(monkeypatch):
    monkeypatch.delenv("CHAT_PUBSUB_DATABASE_URL", raising=False)
    monkeypatch.setattr(
        pubsub, "DATABASE_URL",
        "postgresql://usuario:clave@db.example.test/app?sslmode=disable",
    )
    monkeypatch.setattr(pubsub, "SUPABASE_DB_URL", "")
    assert pubsub._dsn_postgres() == (
        "postgresql://usuario:clave@db.example.test/app?sslmode=require"
    )


def test_pubsub_conserva_validacion_de_certificado(monkeypatch):
    monkeypatch.delenv("CHAT_PUBSUB_DATABASE_URL", raising=False)
    monkeypatch.setattr(
        pubsub, "DATABASE_URL",
        "postgresql://db.example.test/app?sslmode=verify-full",
    )
    monkeypatch.setattr(pubsub, "SUPABASE_DB_URL", "")
    assert pubsub._dsn_postgres() == (
        "postgresql://db.example.test/app?sslmode=verify-full"
    )


def test_pubsub_sigue_rechazando_transaction_pooler(monkeypatch):
    monkeypatch.setenv(
        "CHAT_PUBSUB_DATABASE_URL",
        "postgresql://db.example.test:6543/app?sslmode=disable",
    )
    assert pubsub._dsn_postgres() is None



def test_pubsub_permite_postgres_local_sin_tls_solo_en_test(monkeypatch):
    monkeypatch.delenv("CHAT_PUBSUB_DATABASE_URL", raising=False)
    monkeypatch.setattr(pubsub, "APP_ENV", "test")
    monkeypatch.setattr(
        pubsub, "DATABASE_URL",
        "postgresql://localhost:5432/app?sslmode=disable",
    )
    monkeypatch.setattr(pubsub, "SUPABASE_DB_URL", "")
    assert pubsub._dsn_postgres() == (
        "postgresql://localhost:5432/app?sslmode=disable"
    )


def test_pubsub_sigue_exigiendo_tls_para_hosts_remotos_en_test(monkeypatch):
    monkeypatch.delenv("CHAT_PUBSUB_DATABASE_URL", raising=False)
    monkeypatch.setattr(pubsub, "APP_ENV", "test")
    monkeypatch.setattr(
        pubsub, "DATABASE_URL",
        "postgresql://db.example.test/app?sslmode=disable",
    )
    monkeypatch.setattr(pubsub, "SUPABASE_DB_URL", "")
    assert pubsub._dsn_postgres() == (
        "postgresql://db.example.test/app?sslmode=require"
    )


def test_pubsub_ack_negativo_resuelve_espera_sin_consumir_timeout(monkeypatch):
    import asyncio
    import time

    async def escenario():
        monkeypatch.setattr(pubsub, "_ID_INSTANCIA", "instancia-emisora")
        # El publicador genera su propio ID por evento. No simular una entrada
        # previa con un ID distinto al que se envía en el ACK.
        monkeypatch.setattr(pubsub, "_CONFIRMACIONES", {})
        monkeypatch.setattr(pubsub, "_TIMEOUT_CONFIRMACION_SEGUNDOS", 3)

        async def publicar_sin_red(_funcion, mensaje):
            pubsub._resolver_confirmacion({
                "modo": "ack", "destino": "instancia-emisora",
                "solicitud_id": mensaje["solicitud_id"], "entregado": False,
            })

        monkeypatch.setattr(pubsub.asyncio, "to_thread", publicar_sin_red)
        publicador = pubsub._crear_publicador()
        inicio = time.monotonic()
        entregado = await publicador({
            "modo": "usuario", "tipo": "viaje",
            "conversacion_id": "chat-1", "usuario_id": "offline",
            "evento": {"type": "message"},
        })
        demora = time.monotonic() - inicio

        assert entregado is False
        assert demora < 0.5
        assert pubsub._CONFIRMACIONES == {}

    asyncio.run(escenario())


def test_pubsub_sin_ack_conserva_timeout_de_respaldo(monkeypatch):
    import asyncio
    import time

    async def escenario():
        monkeypatch.setattr(pubsub, "_TIMEOUT_CONFIRMACION_SEGUNDOS", 0.01)

        async def publicar_sin_ack(_funcion, _mensaje):
            return None

        monkeypatch.setattr(pubsub.asyncio, "to_thread", publicar_sin_ack)
        inicio = time.monotonic()
        entregado = await pubsub._crear_publicador()({
            "modo": "usuario", "tipo": "viaje",
            "conversacion_id": "chat-1", "usuario_id": "desconectado",
            "evento": {"type": "message"},
        })

        assert entregado is False
        assert time.monotonic() - inicio < 0.5
        assert pubsub._CONFIRMACIONES == {}

    asyncio.run(escenario())

