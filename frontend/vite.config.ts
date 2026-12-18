// Vite helper for configuring the React frontend build and dev server
import { defineConfig } from "vite";
// Enables React JSX transformation and Fast Refresh in development
import react from "@vitejs/plugin-react";
// Tailwind CSS v4 Vite plugin for utility styling
import tailwindcss from "@tailwindcss/vite";
// Built-in Node.js path helper
import path from "node:path";

// Port where the frontend dev server runs (defaults to 24543 if PORT is not set)
const port = Number(process.env.PORT || 24543);
// Base URL path where the app is hosted (defaults to "/")
const basePath = process.env.BASE_PATH || "/";
// Address of the standalone Express backend server (defaults to port 8080)
const apiTarget = process.env.VITE_API_PROXY_TARGET || "http://127.0.0.1:8080";

export default defineConfig({
  base: basePath,
  plugins: [react(), tailwindcss()],
  resolve: {
    // Allow importing files with "@/..." instead of long relative "../../" paths
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
    // Ensure only one copy of React is bundled
    dedupe: ["react", "react-dom"],
  },
  // Root folder containing index.html
  root: path.resolve(import.meta.dirname),
  build: {
    // Output folder for production static files
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
  },
  server: {
    port,
    host: "0.0.0.0",
    allowedHosts: true,
    // Forward any frontend request starting with "/api" to the separate backend server
    proxy: {
      "/api": {
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
  preview: {
    port,
    host: "0.0.0.0",
    allowedHosts: true,
  },
});
