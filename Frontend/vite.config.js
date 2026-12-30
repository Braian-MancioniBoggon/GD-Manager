import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from "path";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: "./",
  server: {
    // En desarrollo, el navegador usa la dirección de Vite
    // y las peticiones a la API se reenvían al backend local.
    proxy: {
      "/api": "http://127.0.0.1:5000",
    },
  },
  build: {
    outDir: path.resolve(__dirname, "../ServidorInstaller/Frontend/dist"),
    emptyOutDir: true,
  },
})
