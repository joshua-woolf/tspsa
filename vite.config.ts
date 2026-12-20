import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src/client", import.meta.url)) } },
  server: {
    host: "127.0.0.1",
    port: 3000,
    strictPort: true,
    // Bun on macOS can miss native file events when Vite watches the project.
    watch: { usePolling: process.platform === "darwin", interval: 350, ignored: ["**/data/**", "**/dist/**"] },
    proxy: { "/api": "http://127.0.0.1:3001" },
  },
});
