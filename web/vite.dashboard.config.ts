// Archivo: web/vite.dashboard.config.ts
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const directorioWeb = path.dirname(fileURLToPath(import.meta.url));
const raizDashboard = path.resolve(directorioWeb, "dashboard");

const cabecerasDashboard = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=()",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
};

export default defineConfig(({ mode }) => {
  const entorno = loadEnv(mode, directorioWeb, "");
  const destinoApi = entorno.VITE_API_PROXY_TARGET || "http://api:8102";

  return {
    root: raizDashboard,
    envDir: directorioWeb,
    plugins: [react()],
    server: {
      host: "0.0.0.0",
      port: 5174,
      strictPort: true,
      headers: cabecerasDashboard,
      fs: {
        allow: [directorioWeb],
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
      port: 4174,
      strictPort: true,
      headers: cabecerasDashboard,
    },
    build: {
      outDir: path.resolve(directorioWeb, "dist-dashboard"),
      emptyOutDir: true,
      sourcemap: false,
    },
  };
});
