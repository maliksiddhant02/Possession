import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { conjurePlugin } from "../../packages/ui/vite-conjure.ts";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, new URL("../..", import.meta.url).pathname, "");
  return {
    plugins: [react(), conjurePlugin(env)],
    server: { port: 5173 },
    preview: { port: 5173 },
    build: { chunkSizeWarningLimit: 1600 },
  };
});
