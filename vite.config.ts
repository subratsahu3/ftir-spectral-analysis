import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/ftir-spectral-analysis/',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
