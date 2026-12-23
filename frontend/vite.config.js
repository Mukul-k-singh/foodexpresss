import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
const target = "http://127.0.0.1:5000";
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": target,
      "/uploads": target,
      "/socket.io": { target, ws: true },
    },
  },
});
