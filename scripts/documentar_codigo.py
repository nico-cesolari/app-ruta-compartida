#!/usr/bin/env python3
# Archivo: scripts/documentar_codigo.py
# Responsabilidad: generar encabezados explicativos y uniformes para los archivos propios del repositorio.
# Diseño de sistemas: automatización idempotente de documentación; los cambios se revisan como cualquier refactorización.
# Principios SOLID: SRP (solo documenta archivos) y seguridad por lista permitida; nunca interpreta ni reescribe JSON estricto o binarios.
# @ruta-compartida-doc:v1:start
# @ruta-compartida-doc:v1:end

"""Agrega encabezados con ruta, responsabilidad y conceptos de diseño a archivos propios.

Modo seguro por defecto: muestra el plan sin escribir.
Ejecutar con --aplicar para escribir y revisar luego con git diff.
Los archivos JSON estrictos, lockfiles, binarios, carpetas generadas y dependencias
no se modifican para evitar invalidar configuraciones o reproducibilidad.
"""
from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path

MARCA = "@ruta-compartida-doc:v1"
CARPETAS_EXCLUIDAS = {
    ".git", "node_modules", ".expo", ".next", "dist", "build", "coverage",
    "__pycache__", "Pods", ".gradle", ".venv", "venv",
}
SUFIJOS = {
    ".ts", ".tsx", ".js", ".jsx", ".py", ".sh", ".kt", ".swift",
    ".gradle", ".kts", ".css", ".html", ".yml", ".yaml", ".md",
    ".toml", ".ini", ".xml", ".plist", ".pbxproj", ".properties",
    ".example", ".txt",
}
NOMBRES = {
    "Dockerfile", "Podfile", "Makefile", ".gitignore", ".dockerignore",
    ".npmrc", ".prettierrc", ".eslintrc",
}
EXCLUSIONES = {
    "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "bun.lockb",
    "Pipfile.lock", "poetry.lock",
}


def texto_humano(ruta: str) -> str:
    """Convierte el nombre del archivo en una etiqueta legible, sin inferir su lógica interna."""
    nombre = Path(ruta).stem
    salida: list[str] = []
    for caracter in nombre:
        if caracter.isupper() and salida and salida[-1] != " ":
            salida.append(" ")
        salida.append(caracter)
    return "".join(salida).replace("_", " ").replace("-", " ").strip().lower()


def describir(ruta: str) -> tuple[str, str, str]:
    """Asigna vocabulario de diseño por capa; la descripción no pretende reemplazar leer el código."""
    nombre = texto_humano(ruta)

    if "/domain/entities/" in ruta:
        return (
            f"Modela el concepto de negocio «{nombre}» y mantiene su representación independiente de infraestructura y UI.",
            "Entidad/modelo de dominio (DDD liviano); las dependencias apuntan hacia el dominio.",
            "SRP: el modelo representa el negocio, no el transporte HTTP ni su renderizado.",
        )
    if "/domain/value-objects/" in ruta:
        return (
            f"Define criterios o valores explícitos del dominio para «{nombre}».",
            "Value Object / vocabulario ubicuo: mantiene los criterios de negocio fuera de los DTO de infraestructura.",
            "DIP: las capas internas son propietarias de sus tipos.",
        )
    if "/domain/repositories/" in ruta:
        return (
            f"Declara el contrato que necesita el dominio para acceder a «{nombre}».",
            "Repository como puerto de salida en arquitectura hexagonal (Ports and Adapters).",
            "ISP + DIP: contrato pequeño y sin dependencia de una implementación concreta.",
        )
    if "/domain/usecases/" in ruta:
        return (
            f"Coordina la intención de aplicación «{nombre}» y sus reglas de flujo.",
            "Use Case / Application Service: expresa una acción del sistema desde el dominio.",
            "SRP + DIP: una intención principal y dependencias declaradas por contratos.",
        )
    if "/domain/services/strategies/" in ruta or "OrdenamientoViajes" in ruta:
        return (
            "Implementa criterios intercambiables para ordenar viajes sin acoplar el algoritmo a la pantalla.",
            "Strategy: encapsula cada algoritmo bajo un contrato común.",
            "OCP: agregar una estrategia evita dispersar nuevos condicionales por la UI.",
        )
    if "/domain/services/" in ruta:
        return (
            f"Define una capacidad de dominio reusable («{nombre}») a través de un contrato estable.",
            "Servicio de dominio / puerto de comportamiento.",
            "DIP: la regla no depende del SDK que la ejecuta.",
        )
    if "/domain/validation/" in ruta:
        return (
            f"Centraliza reglas de validación para «{nombre}».",
            "Validación pura del dominio: permite pruebas deterministas sin UI ni red.",
            "SRP: validar es distinto de persistir o enviar datos.",
        )
    if "/data/datasources/" in ruta:
        return (
            f"Encapsula el acceso a una fuente externa («{nombre}») y traduce sus contratos de transporte.",
            "Data Source / Gateway / Adapter: frontera entre infraestructura externa y aplicación.",
            "DIP: los detalles HTTP, OAuth o del proveedor quedan fuera de las reglas de negocio.",
        )
    if "/data/mappers/" in ruta:
        return (
            f"Convierte DTO externos en entidades o modelos internos («{nombre}»).",
            "Mapper / Anti-Corruption Layer: centraliza la normalización entre sistemas.",
            "SRP: transformar no es lo mismo que consultar ni presentar.",
        )
    if "/data/repositories/" in ruta:
        return (
            f"Implementa el acceso a datos de «{nombre}» y adapta sus resultados al dominio.",
            "Repository Adapter: implementa un puerto y coordina las fuentes necesarias.",
            "DIP + ISP: depende de contratos pequeños y admite sustitutos para pruebas.",
        )
    if "/presentation/state/" in ruta or "Estado" in Path(ruta).stem:
        return (
            f"Representa estados y transiciones explícitas de «{nombre}».",
            "State / Reducer: modela estados excluyentes y convierte acciones en nuevas transiciones.",
            "SRP: el estado de la interacción no se mezcla con el acceso a la red.",
        )
    if "/presentation/hooks/" in ruta:
        return (
            f"Encapsula estado y efectos reutilizables de presentación para «{nombre}».",
            "Custom Hook / separación de efectos: la pantalla delega la coordinación del ciclo de vida.",
            "SRP: centraliza una responsabilidad de interacción, sin convertirse en repositorio de negocio.",
        )
    if "/presentation/navigation/" in ruta:
        return (
            f"Define o presenta la navegación tipada («{nombre}») de la aplicación.",
            "Composición de componentes y unión discriminada para representar destinos válidos.",
            "OCP + tipado exhaustivo: una nueva pantalla debe declarar explícitamente sus datos y transición.",
        )
    if "/presentation/components/" in ruta:
        return (
            f"Presenta el componente visual «{nombre}» y su comportamiento de interacción.",
            "Component-Based Architecture / Composition: la UI se construye con piezas que reciben datos y callbacks.",
            "SRP: el componente se centra en un propósito visual o de interacción.",
        )
    if "/presentation/screens/" in ruta:
        return (
            f"Presenta el flujo de usuario «{nombre}» y coordina sus estados visibles.",
            "Presentation Layer / State-driven UI: la vista refleja estado de negocio y de interacción.",
            "SRP: la pantalla no debería implementar transporte HTTP ni reglas de persistencia.",
        )
    if "/presentation/context/" in ruta:
        return (
            f"Comparte estado transversal de presentación para «{nombre}».",
            "Provider / Context (Observer): los consumidores reaccionan a cambios de estado compartido.",
            "SRP: mantener el contexto acotado evita convertirlo en un contenedor global de toda la app.",
        )
    if "/core/theme/" in ruta:
        return (
            f"Centraliza tokens o reglas del sistema visual («{nombre}»).",
            "Design System / Design Tokens: colores, tipografía, espacio y movimiento tienen una fuente común.",
            "OCP + consistencia: los cambios de identidad visual no requieren editar cada componente.",
        )
    if "/core/http/" in ruta or "/core/storage/" in ruta or "/core/permissions/" in ruta or "/core/media/" in ruta or "/core/biometrics/" in ruta:
        return (
            f"Abstrae una capacidad de plataforma o infraestructura («{nombre}»).",
            "Port and Adapter: encapsula detalles técnicos detrás de una interfaz de aplicación.",
            "DIP: los consumidores no dependen directamente del proveedor concreto.",
        )
    if "/core/utils/" in ruta or "/presentation/utils/" in ruta:
        return (
            f"Reúne utilidades enfocadas a «{nombre}» que pueden reutilizar otros módulos.",
            "Módulo utilitario/política pura cuando no hay efectos laterales; dependencias pequeñas y explícitas.",
            "SRP: una utilidad debe tener un propósito acotado y entradas/salidas claras.",
        )
    if "/__tests__/" in ruta or "/test_" in ruta or Path(ruta).name.endswith(".test.ts"):
        tipo = "Integración" if any(t in ruta.lower() for t in ("api", "modular_app", "seed_demo")) else "unidad/contrato"
        return (
            f"Verifica mediante pruebas de {tipo} el comportamiento de «{nombre}».",
            "Test Pyramid + Arrange/Act/Assert: protege contratos y reduce regresiones al refactorizar.",
            "SRP: cada prueba debe señalar con claridad el comportamiento que falla.",
        )
    if ruta.startswith("backend/"):
        if ruta.endswith("/db.py") or ruta.endswith("/db_postgres.py"):
            return (
                f"Encapsula acceso y compatibilidad de persistencia para «{nombre}».",
                "Gateway de persistencia / Repository: concentra SQL y detalles del motor fuera de la presentación.",
                "DIP: el resto de la aplicación debe depender de operaciones de datos, no de detalles SQL.",
            )
        if ruta.endswith("app.py") or ruta.endswith("main.py"):
            return (
                f"Inicializa o compone el servicio backend «{nombre}» y sus rutas.",
                "Composition Root / monolito modular FastAPI: registra dependencias y routers en el arranque.",
                "SRP: el arranque debe componer módulos; no duplicar reglas de negocio en múltiples rutas.",
            )
        if ruta.endswith("viajes.py"):
            return (
                "Expone los endpoints y el comportamiento actual de viajes; es un módulo legado de alta responsabilidad pendiente de partición incremental.",
                "Router/Controller dentro de un monolito modular. La extracción futura debe preservar los contratos HTTP.",
                "SRP como objetivo de refactorización: separar endpoints, servicios de aplicación y persistencia con pruebas de regresión.",
            )
        if "/test" in ruta:
            return (
                f"Comprueba el comportamiento del backend en «{nombre}».",
                "Prueba de contrato o integración según el alcance de las dependencias usadas.",
                "SRP: cada caso debe aislar una regla o escenario observable.",
            )
        return (
            f"Implementa una responsabilidad backend relacionada con «{nombre}».",
            "Separación por módulos del monolito FastAPI; los límites entre módulos deben ser explícitos.",
            "SRP: mantener rutas, infraestructura y reglas de negocio separables.",
        )
    if ruta.startswith("mobile/"):
        if ruta.endswith("container.ts"):
            return (
                "Conecta contratos, casos de uso y adaptadores concretos al iniciar la aplicación.",
                "Composition Root + Dependency Injection.",
                "DIP: las capas no construyen directamente todas sus dependencias.",
            )
        if "/__tests__/" in ruta:
            return (
                f"Protege el comportamiento del módulo «{nombre}» con pruebas automáticas.",
                "Test Pyramid / Arrange-Act-Assert.",
                "SRP: valida un contrato o escenario observable por prueba.",
            )
        if ruta.endswith("App.tsx"):
            return (
                "Compone la raíz de la aplicación móvil y conecta los proveedores de infraestructura/presentación.",
                "Application Composition Root de React Native.",
                "SRP: el punto de entrada compone componentes; no debería concentrar reglas de negocio.",
            )
    if ruta.startswith("mobile/android/") and ruta.endswith(".kt"):
        return (
            f"Implementa la integración nativa Android «{nombre}» expuesta a la app React Native.",
            "Adapter / Native Module: traduce una capacidad del sistema operativo al contrato JS.",
            "DIP: React Native consume una interfaz estable, no el detalle del servicio Android.",
        )
    if ruta.startswith("mobile/ios/") and ruta.endswith(".swift"):
        return (
            f"Implementa la integración nativa iOS «{nombre}» para la app React Native.",
            "Adapter de plataforma: conecta APIs Apple con el ciclo de vida de la aplicación.",
            "SRP + DIP: aislar la integración nativa permite sustituirla y probar a sus consumidores.",
        )
    if ruta.startswith(".github/workflows/"):
        return (
            f"Automatiza validaciones del repositorio mediante «{nombre}».",
            "CI/CD: ejecución repetible de controles de calidad y entrega.",
            "SRP: cada workflow debe expresar una secuencia de validación comprensible.",
        )
    if ruta.endswith(".md"):
        return (
            f"Documenta decisiones, operación o arquitectura de «{nombre}».",
            "Documentación viva: vincula instrucciones con el estado real del código.",
            "SRP: cada documento tiene un tema y una audiencia identificables.",
        )
    if ruta.endswith("docker-compose.yml") or ruta.endswith("Dockerfile") or "Dockerfile" in Path(ruta).name:
        return (
            f"Describe el entorno reproducible de ejecución de «{nombre}».",
            "Infraestructura como código / declarative configuration.",
            "SRP: separar configuración de entorno de las reglas de negocio.",
        )
    if ruta.endswith((".yml", ".yaml", ".properties", ".example", ".txt")) or Path(ruta).name in NOMBRES:
        return (
            f"Define configuración o reglas de herramientas para «{nombre}».",
            "Configuración declarativa: parámetros visibles y versionados, separados del código ejecutable.",
            "SRP: el archivo configura una herramienta o entorno específico.",
        )

    return (
        f"Implementa la responsabilidad descrita por «{nombre}» dentro de su módulo.",
        "Separación de responsabilidades por capas; los detalles deben residir en el nivel que les corresponde.",
        "SRP: un módulo debería tener un motivo principal para cambiar.",
    )


def contenido_encabezado(ruta: str, tipo: str) -> str:
    responsabilidad, diseno, solid = describir(ruta)
    lineas = [
        f"Archivo: {ruta}",
        f"Responsabilidad: {responsabilidad}",
        f"Diseño de sistemas: {diseno}",
        f"Principio SOLID: {solid}",
        f"{MARCA}:start",
    ]
    # La marca permite que varias ejecuciones sean idempotentes y detecten encabezados gestionados.
    # Mantener la marca de inicio y fin dentro del comentario garantiza compatibilidad con el parser del archivo.
    if tipo == "js":
        return "/**\n * " + "\n * ".join(lineas) + f"\n * {MARCA}:end\n */\n"
    if tipo == "python":
        return "".join(f"# {linea}\n" for linea in lineas) + f"# {MARCA}:end\n"
    if tipo == "hash":
        return "".join(f"# {linea}\n" for linea in lineas) + f"# {MARCA}:end\n"
    if tipo == "html":
        return "<!--\n" + "\n".join(lineas) + f"\n{MARCA}:end\n-->\n"
    if tipo == "xml":
        return "<!--\n" + "\n".join(lineas) + f"\n{MARCA}:end\n-->\n"
    if tipo == "pbx":
        return "/*\n" + "\n".join(lineas) + f"\n{MARCA}:end\n*/\n"
    return ""


def encabezado_para(ruta: Path, texto: str) -> tuple[str, str] | None:
    rel = ruta.as_posix()
    nombre = ruta.name
    sufijo = ruta.suffix.lower()

    if nombre in EXCLUSIONES or nombre.endswith((".lock", ".pyc", ".jar", ".keystore", ".glb", ".zip")):
        return None
    if any(parte in CARPETAS_EXCLUIDAS for parte in ruta.parts):
        return None
    if sufijo == ".json" or nombre.endswith(".json"):
        return None
    if sufijo and sufijo not in SUFIJOS:
        return None
    if not sufijo and nombre not in NOMBRES and nombre not in {"Dockerfile", "Podfile", "Makefile"}:
        return None
    if MARCA in texto:
        return None

    # Compatibilidad con encabezados genéricos previos: eliminarlos antes de agregar
    # el bloque documental, conservando siempre el shebang de scripts ejecutables.
    lineas_previas = texto.splitlines(keepends=True)
    inicio = 1 if lineas_previas and lineas_previas[0].startswith("#!") else 0
    if len(lineas_previas) > inicio:
        primera = lineas_previas[inicio].lstrip()
        segunda = lineas_previas[inicio + 1].lstrip() if len(lineas_previas) > inicio + 1 else ""
        es_encabezado_generico = primera.startswith("// Archivo:") or primera.startswith("# Archivo:")
        if es_encabezado_generico:
            # La segunda línea puede ser una explicación útil (por ejemplo, un comentario de workflow).
            # Solo se elimina cuando también es el encabezado genérico "Explicación".
            lineas_a_eliminar = 2 if (
                segunda.startswith("// Explicación:") or segunda.startswith("# Explicación:")
            ) else 1
            del lineas_previas[inicio:inicio + lineas_a_eliminar]
            texto = "".join(lineas_previas)

    if sufijo in {".ts", ".tsx", ".js", ".jsx", ".css", ".gradle", ".kts", ".kt", ".swift"}:
        tipo = "js" if sufijo in {".ts", ".tsx", ".js", ".jsx", ".gradle", ".kts"} else "pbx"
        encabezado = contenido_encabezado(rel, tipo)
        if texto.startswith("#!"):
            primera, separador, resto = texto.partition("\n")
            texto = primera + separador + encabezado + resto
        elif sufijo == ".pbxproj":
            primera, separador, resto = texto.partition("\n")
            texto = primera + separador + encabezado + resto
        else:
            texto = encabezado + texto
        return texto, "código"

    if sufijo == ".py":
        encabezado = contenido_encabezado(rel, "python")
        if texto.startswith("#!"):
            primera, separador, resto = texto.partition("\n")
            texto = primera + separador + encabezado + resto
        else:
            texto = encabezado + texto
        return texto, "Python"

    if sufijo in {".sh"} or nombre in {".gitignore", ".dockerignore", ".npmrc", "Dockerfile", "Podfile", "Makefile"} or sufijo in {".yml", ".yaml", ".properties", ".example", ".txt", ".toml", ".ini"}:
        encabezado = contenido_encabezado(rel, "hash")
        if texto.startswith("#!"):
            primera, separador, resto = texto.partition("\n")
            texto = primera + separador + encabezado + resto
        else:
            texto = encabezado + texto
        return texto, "configuración/script"

    if sufijo in {".xml", ".plist"}:
        encabezado = contenido_encabezado(rel, "xml")
        # XML exige que la declaración permanezca al principio; si existe DOCTYPE también se respeta.
        lineas = texto.splitlines(keepends=True)
        indice = 0
        if lineas and lineas[0].lstrip().startswith("<?xml"):
            indice = 1
        if indice < len(lineas) and lineas[indice].lstrip().startswith("<!DOCTYPE"):
            indice += 1
        lineas.insert(indice, encabezado)
        return "".join(lineas), "XML"

    if sufijo in {".md", ".html"}:
        encabezado = contenido_encabezado(rel, "html")
        return encabezado + texto, "documentación"

    if sufijo == ".pbxproj":
        primera, separador, resto = texto.partition("\n")
        return primera + separador + contenido_encabezado(rel, "pbx") + resto, "proyecto Xcode"

    return None


def archivos_versionados(raiz: Path) -> list[Path]:
    try:
        resultado = subprocess.run(
            ["git", "ls-files", "-z"],
            cwd=raiz,
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
    except (OSError, subprocess.CalledProcessError) as error:
        raise RuntimeError("Ejecutá el script desde la raíz de un repositorio Git.") from error
    return [raiz / elemento.decode("utf-8") for elemento in resultado.stdout.split(b"\0") if elemento]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    modo = parser.add_mutually_exclusive_group()
    modo.add_argument("--aplicar", action="store_true", help="escribe los encabezados en los archivos elegibles")
    modo.add_argument("--check", action="store_true", help="falla si hay archivos elegibles sin encabezado")
    parser.add_argument("--raiz", type=Path, default=Path.cwd(), help="raíz del repositorio (por defecto, directorio actual)")
    argumentos = parser.parse_args()
    raiz = argumentos.raiz.resolve()

    cambios: list[tuple[Path, str, str]] = []
    faltantes: list[str] = []
    for archivo in archivos_versionados(raiz):
        try:
            texto = archivo.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            # Los binarios o archivos no legibles como texto se excluyen deliberadamente.
            continue
        preparado = encabezado_para(archivo.relative_to(raiz), texto)
        if preparado is None:
            continue
        nuevo, categoria = preparado
        rel = archivo.relative_to(raiz).as_posix()
        cambios.append((archivo, nuevo, categoria))
        faltantes.append(rel)

    if argumentos.check:
        if faltantes:
            print(f"Faltan encabezados en {len(faltantes)} archivos elegibles:")
            print("\n".join(f"- {ruta}" for ruta in faltantes))
            return 1
        print("Todos los archivos elegibles tienen encabezado documental.")
        return 0

    if not argumentos.aplicar:
        print(f"Plan: agregar encabezados a {len(cambios)} archivos elegibles.")
        print("\n".join(f"- {archivo.relative_to(raiz).as_posix()} ({categoria})" for archivo, _, categoria in cambios))
        print("\nRevisá el plan y ejecutá con --aplicar para escribir. Luego inspeccioná git diff.")
        return 0

    escritos = 0
    for archivo, contenido, _ in cambios:
        archivo.write_text(contenido, encoding="utf-8")
        escritos += 1
    print(f"Encabezados agregados: {escritos}. Revisá los cambios con: git diff --check && git diff")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except RuntimeError as error:
        print(f"Error: {error}", file=sys.stderr)
        raise SystemExit(2)
