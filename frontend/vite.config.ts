import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { artPlugin } from "../.scripts/art.mjs";

export default defineConfig({
  plugins: [react(), tailwindcss(), artPlugin()],
  resolve: {
    alias: {
      "@": "/src",
    },
  },
  // API calls use the absolute VITE_API_URL; no development proxy is mixed in.
});
