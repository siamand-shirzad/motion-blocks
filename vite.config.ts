import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

import { generateCatalog } from "./scripts/generate-catalog.mjs";

/** Keep the lightweight metadata manifest in sync while demo files are added or edited. */
function catalogPlugin(): Plugin {
  return {
    name: "motion-blocks-catalog",
    configureServer(server) {
      const refresh = (file: string) => {
        if (/src[\\/]demos[\\/].+\.demo\.tsx$/.test(file)) generateCatalog();
      };
      server.watcher.on("add", refresh);
      server.watcher.on("unlink", refresh);
      server.watcher.on("change", refresh);
    },
  };
}

export default defineConfig({
  plugins: [catalogPlugin(), react(), tailwindcss()],
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
  server: { host: "127.0.0.1", port: 5190, strictPort: true },
});
