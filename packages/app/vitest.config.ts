import { defineConfig } from "vitest/config";
import { rapierWasmPlugin } from "../../scripts/vite-rapier-wasm.mjs";

// Match the app's `jsx: "react-jsx"` so .tsx components render in tests.
export default defineConfig({
  plugins: [rapierWasmPlugin()],
  esbuild: { jsx: "automatic" },
  test: {
    setupFiles: ['./src/test-locale-setup.ts'],
    server: {
      deps: {
        inline: ['@dimforge/rapier3d-simd'],
      },
    },
  },
});
