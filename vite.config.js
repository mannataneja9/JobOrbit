import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// One config file for dev server, production build AND the test runner.
export default defineConfig({
  plugins: [react()],

  // In development the API is proxied, so the browser sees a single origin
  // (needed for the session and CSRF cookies).
  server: { proxy: { "/api": "http://localhost:8080" } },
  preview: { proxy: { "/api": "http://localhost:8080" } },

  build: {
    outDir: "dist",
    sourcemap: false, // don't ship source maps to production
    chunkSizeWarningLimit: 300,
    rollupOptions: {
      output: {
        // Long-term caching: framework code rarely changes, so it lives in
        // its own chunks and stays cached while app code is redeployed.
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return "react-vendor";
          if (/node_modules\/(react-router|react-router-dom|@remix-run)\//.test(id)) return "router";
        },
      },
    },
  },

  // Vitest uses a Jest-compatible API (describe / it / expect / vi.fn).
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: "./src/test/setup.js",
    css: false,
    restoreMocks: true,
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["src/**/*.{js,jsx}"],
      exclude: ["src/test/**", "src/**/*.test.{js,jsx}", "src/main.jsx", "src/data/**"],
    },
  },
});
