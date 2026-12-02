import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [react()],
  server: { port: 5641, strictPort: true },
  preview: { port: 5641, strictPort: true },
  build: { rollupOptions: { input: { main: resolve(__dirname, 'index.html'), min: resolve(__dirname, 'min.html') } } },
});
