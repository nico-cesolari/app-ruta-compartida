// Archivo: web/src/components/LogoRutaCompartida.tsx
// Componente compartido para todas las superficies web de Ruta Compartida.
interface LogoRutaCompartidaProps {
  className?: string;
  decorative?: boolean;
}

export default function LogoRutaCompartida({
  className = "",
  decorative = false,
}: LogoRutaCompartidaProps) {
  return (
    <img
      className={className}
      src="/brand/logo-pin.svg"
      alt={decorative ? "" : "Ruta Compartida"}
      aria-hidden={decorative ? true : undefined}
      draggable={false}
    />
  );
}
