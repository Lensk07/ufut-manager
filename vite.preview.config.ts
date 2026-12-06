import { defineConfig, mergeConfig } from "vite";

import baseConfig from "./vite.config";

// The web preview of the screens: the page harness (style-guide.html) built for a plain browser,
// with the backend mocked. `index.html` is the real app, which needs Tauri and shows nothing in a
// browser, so it is left out. `PREVIEW_BASE` is the path the site is served from (GitHub Pages
// serves a project at /<repo>/).
//
//   PREVIEW_BASE=/ufut-manager/ npx vite build --config vite.preview.config.ts
export default defineConfig(async (env) => {
  const base = typeof baseConfig === "function" ? await baseConfig(env) : await baseConfig;
  return mergeConfig(base, {
    // @ts-expect-error process is a nodejs global
    base: process.env.PREVIEW_BASE || "/",
    build: {
      outDir: "dist-preview",
      rollupOptions: { input: { "style-guide": "style-guide.html" } },
    },
  });
});
