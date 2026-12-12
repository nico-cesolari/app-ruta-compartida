// Archivo: web/src/components/LocalidadAutocomplete.tsx
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

interface ResultadoGeoRef {
  id?: string;
  nombre?: string;
  provincia?: { nombre?: string };
}

interface LocalidadSugerida {
  id: string;
  nombre: string;
  provincia: string;
  etiqueta: string;
}

interface Props {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
}

function normalizar(valor: string): string {
  return valor.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es-AR")
    .replace(/\s+/g, " ")
    .trim();
}

/** Autocompleta localidades argentinas con GeoRef y permite continuar si el servicio falla. */
export default function LocalidadAutocomplete({
  id,
  label,
  value,
  onChange,
  placeholder = "Ingresá una localidad",
  required = false,
}: Props) {
  const [opciones, setOpciones] = useState<LocalidadSugerida[]>([]);
  const [abierto, setAbierto] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(false);
  const [indiceActivo, setIndiceActivo] = useState(-1);
  const valorSeleccionado = useRef<string | null>(null);
  const mostrarResultadosRef = useRef(false);
  const temporizadorCierre = useRef<number | null>(null);

  useEffect(() => {
    const consulta = value.trim();
    if (valorSeleccionado.current === value) {
      valorSeleccionado.current = null;
      setOpciones([]);
      setCargando(false);
      return;
    }
    if (consulta.length < 2) {
      setOpciones([]);
      setCargando(false);
      setError(false);
      return;
    }

    const controlador = new AbortController();
    const temporizador = window.setTimeout(async () => {
      setCargando(true);
      setError(false);
      try {
        const url = "https://apis.datos.gob.ar/georef/api/localidades?nombre="
          + encodeURIComponent(consulta) + "&max=20&campos=estandar";
        const respuesta = await fetch(url, { signal: controlador.signal });
        if (!respuesta.ok) throw new Error("No se pudo consultar GeoRef");
        const datos = await respuesta.json() as { localidades?: ResultadoGeoRef[] };
        const consultaNormalizada = normalizar(consulta);
        const unicas = (datos.localidades ?? [])
          .filter((localidad): localidad is ResultadoGeoRef & { nombre: string; provincia: { nombre: string } } =>
            Boolean(localidad.nombre && localidad.provincia?.nombre))
          .map(localidad => {
            const provincia = localidad.provincia.nombre;
            const etiqueta = normalizar(localidad.nombre) === normalizar(provincia)
              ? localidad.nombre
              : localidad.nombre + ", " + provincia;
            return {
              id: localidad.id ?? normalizar(etiqueta),
              nombre: localidad.nombre,
              provincia,
              etiqueta,
            };
          })
          .filter((localidad, indice, lista) =>
            lista.findIndex(otra => normalizar(otra.etiqueta) === normalizar(localidad.etiqueta)) === indice);
        unicas.sort((a, b) => {
          const puntuacion = (nombre: string) =>
            nombre === consultaNormalizada ? 0
              : nombre.startsWith(consultaNormalizada) ? 1
                : nombre.includes(consultaNormalizada) ? 2 : 3;
          return puntuacion(normalizar(a.nombre)) - puntuacion(normalizar(b.nombre))
            || a.nombre.localeCompare(b.nombre, "es")
            || a.provincia.localeCompare(b.provincia, "es");
        });
        if (!controlador.signal.aborted) {
          setOpciones(unicas.slice(0, 8));
          setIndiceActivo(-1);
          setAbierto(mostrarResultadosRef.current);
        }
      } catch {
        if (!controlador.signal.aborted) {
          setError(true);
          setOpciones([]);
          setAbierto(true);
        }
      } finally {
        if (!controlador.signal.aborted) setCargando(false);
      }
    }, 280);

    return () => {
      window.clearTimeout(temporizador);
      controlador.abort();
    };
  }, [value]);

  useEffect(() => () => {
    if (temporizadorCierre.current) window.clearTimeout(temporizadorCierre.current);
  }, []);

  function seleccionar(opcion: LocalidadSugerida) {
    valorSeleccionado.current = opcion.etiqueta;
    onChange(opcion.etiqueta);
    mostrarResultadosRef.current = false;
    setAbierto(false);
    setIndiceActivo(-1);
    setOpciones([]);
  }

  function manejarTeclado(evento: KeyboardEvent<HTMLInputElement>) {
    if (evento.key === "Escape") {
      mostrarResultadosRef.current = false;
      setAbierto(false);
      setIndiceActivo(-1);
      return;
    }
    if (!abierto || opciones.length === 0) return;
    if (evento.key === "ArrowDown") {
      evento.preventDefault();
      setIndiceActivo(actual => (actual + 1) % opciones.length);
    } else if (evento.key === "ArrowUp") {
      evento.preventDefault();
      setIndiceActivo(actual => actual <= 0 ? opciones.length - 1 : actual - 1);
    } else if (evento.key === "Enter") {
      const opcion = opciones[indiceActivo >= 0 ? indiceActivo : 0];
      if (opcion) {
        evento.preventDefault();
        seleccionar(opcion);
      }
    }
  }

  const estado = cargando
    ? "Buscando localidades…"
    : error
      ? "No pudimos consultar GeoRef. Podés ingresar el nombre manualmente."
      : abierto && value.trim().length >= 2 && opciones.length === 0
        ? "No encontramos coincidencias. Podés continuar con el texto ingresado."
        : "";

  return (
    <div className="portal-location-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={abierto && opciones.length > 0}
        aria-controls={opciones.length > 0 ? id + "-listbox" : undefined}
        aria-activedescendant={indiceActivo >= 0 ? id + "-option-" + indiceActivo : undefined}
        aria-describedby={id + "-status"}
        autoComplete="off"
        spellCheck={false}
        required={required}
        minLength={2}
        maxLength={240}
        value={value}
        placeholder={placeholder}
        onFocus={() => {
          if (temporizadorCierre.current) window.clearTimeout(temporizadorCierre.current);
          mostrarResultadosRef.current = true;
          setAbierto(true);
        }}
        onBlur={() => {
          mostrarResultadosRef.current = false;
          temporizadorCierre.current = window.setTimeout(() => setAbierto(false), 150);
        }}
        onChange={evento => {
          valorSeleccionado.current = null;
          mostrarResultadosRef.current = true;
          onChange(evento.target.value);
          setOpciones([]);
          setCargando(evento.target.value.trim().length >= 2);
          setError(false);
          setAbierto(true);
          setIndiceActivo(-1);
        }}
        onKeyDown={manejarTeclado}
      />
      {abierto && opciones.length > 0 ? (
        <ul className="portal-location-results" id={id + "-listbox"} role="listbox" aria-label={"Sugerencias de " + label.toLowerCase()}>
          {opciones.map((opcion, indice) => (
            <li key={opcion.id}>
              <button
                id={id + "-option-" + indice}
                type="button"
                role="option"
                aria-selected={indice === indiceActivo}
                tabIndex={-1}
                onMouseDown={evento => evento.preventDefault()}
                onClick={() => seleccionar(opcion)}
              >
                <span>{opcion.nombre}</span>
                <small>{opcion.provincia}</small>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <span className="portal-location-status" id={id + "-status"} role="status" aria-live="polite">{estado}</span>
    </div>
  );
}
