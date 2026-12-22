import { defineConfig } from "vite";
export default defineConfig({ base: "./", optimizeDeps: { exclude: ["maplibre-gl"] }, build: { target: "es2020", chunkSizeWarningLimit: 1500 } });
