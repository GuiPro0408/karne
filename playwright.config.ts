import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 20_000,
  reporter: 'list',
  outputDir: 'node_modules/.cache/playwright',
  use: { baseURL: 'http://localhost:5191', channel: 'chrome' },
  webServer: { command: 'npx vite build --mode essai --emptyOutDir && npx vite preview --outDir node_modules/.cache/essai --port 5191 --strictPort', url: 'http://localhost:5191', reuseExistingServer: false },
});
