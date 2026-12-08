import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { execFileSync } from 'node:child_process';
import { prepareAppAssets } from "../../scripts/prepare-app-assets.mjs";
import { sceneTestingRevisionsPlugin } from '../../scripts/scene-testing-revisions.mjs';
import { rapierWasmPlugin } from '../../scripts/vite-rapier-wasm.mjs';
import { watchWidgetPreviews } from '../../scripts/watch-widget-previews.mjs';

await prepareAppAssets();
const base = process.env.VITE_BASE_PATH || '/';

export default defineConfig(({ command }) => ({
  publicDir: "public",
  base,
  define: { "process.env.EXPO_BASE_URL": JSON.stringify(base) },
  optimizeDeps: {
    exclude: ['@dimforge/rapier3d-simd'],
  },
  resolve: {
    dedupe: ['three'],
  },
  build: {
    rollupOptions: { input: {
      main: path.resolve(import.meta.dirname, 'index.html'),
      share: path.resolve(import.meta.dirname, 'share.html'),
    } },
  },
  plugins: [rapierWasmPlugin(), react(), sceneTestingRevisionsPlugin(), {
    name: 'widget-previews',
    buildStart() {
      if (command === 'build') {
        const script = path.resolve(import.meta.dirname, '../../scripts/render-widget-previews.mjs');
        const args = /^(1|true)$/i.test(process.env.CI ?? '') ? ['--check'] : [];
        execFileSync(process.execPath, [script, ...args], { stdio: 'inherit', windowsHide: true });
      }
    },
    configureServer(server) {
      if (!process.env.VITEST && server.httpServer) {
        const stop = watchWidgetPreviews();
        server.httpServer.once('close', stop);
      }
    },
  }],
  server: {
    host: true,
  },
}));
