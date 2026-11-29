import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  // Same FRAME_ANCESTORS value as backend/.env: which sites may embed the widget.
  const env = loadEnv(mode, "../backend", "");
  const frameAncestors = (
    env.FRAME_ANCESTORS || "'self' http://localhost:5173"
  ).replace(/[\r\n;]/g, " ");
  const headers = {
    "Content-Security-Policy": `frame-ancestors ${frameAncestors}`,
  };
  return {
    plugins: [react()],
    server: { headers, proxy: { "/api": "http://127.0.0.1:8000" } },
    preview: { headers },
  };
});
