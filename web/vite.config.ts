// Archivo: web/vite.config.ts
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const cabecerasSeguridadWeb = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=()",
};

export default defineConfig(({ mode }) => {
  // Permite ejecutar la web local contra la API central de desarrollo sin
  // levantar una API local ni copiar credenciales de PostgreSQL al equipo.
  const entorno = loadEnv(mode, process.cwd(), "");
  const destinoApi = entorno.VITE_API_PROXY_TARGET || "http://api:8102";

  return {
    plugins: [react()],
    server: {
      host: "0.0.0.0",
      port: 5173,
      strictPort: true,
      headers: cabecerasSeguridadWeb,
      watch: {
        usePolling: true,
      },
      proxy: {
        "/mobile": {
          target: destinoApi,
          changeOrigin: true,
        },
      },
    },
    preview: {
      host: "0.0.0.0",
      port: 4173,
      strictPort: true,
      headers: cabecerasSeguridadWeb,
    },
  };
});
