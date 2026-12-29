import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  // Une adresse fixe : les données du navigateur sont liées au port.
  server: { port: 5190, strictPort: true },
  // Le banc d'essai n'entre que dans la construction faite pour les tests.
  build: {
    // Le moteur PDF est gros, mais à part : il ne se charge qu'avec un document numéroté.
    chunkSizeWarningLimit: 1400,
    ...(mode === 'essai' ? { outDir: 'node_modules/.cache/essai', rollupOptions: { input: ['index.html', 'essai.html'] } } : {}),
  },
  test: { include: ['src/**/*.test.{ts,tsx}'] },
}));
