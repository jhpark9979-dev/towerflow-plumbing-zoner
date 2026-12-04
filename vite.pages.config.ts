// Static build for GitHub Pages: a browser-only bundle of the same route tree.
// Run with: BASE_PATH=/repo-name/ vite build --config vite.pages.config.ts
// The Lovable preview/publish build (vite.config.ts) is untouched by this file.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";

// Pages project sites are served from /<repo>/; user sites (<user>.github.io) use "/".
const base = process.env.BASE_PATH || "/";

export default defineConfig({
  base,
  // The html shell lives in pages/ so the Pages build never touches the Lovable build.
  root: "pages",
  publicDir: "../public",
  plugins: [tsConfigPaths(), tailwindcss(), react()],
  build: {
    outDir: "../dist-pages",
    emptyOutDir: true,
  },
});
