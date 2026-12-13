import { defineConfig } from 'vitest/config';

// Mobile tests supply fake configuration. Never load the bundler's dotenv files.
export default defineConfig({ envDir: false });
