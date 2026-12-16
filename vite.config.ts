import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // Gotenberg (LibreOffice) local — ver docker-compose.yml
  const gotenberg = env.GOTENBERG_URL || "http://localhost:3400";
  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5180,
      proxy: {
        "/api/convert": {
          target: gotenberg,
          changeOrigin: true,
          rewrite: () => "/forms/libreoffice/convert",
        },
      },
    },
  };
});
