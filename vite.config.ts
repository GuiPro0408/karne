import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Une adresse fixe : les données du navigateur sont liées au port.
  server: { port: 5190, strictPort: true },
  test: { include: ['src/**/*.test.ts'] },
});
