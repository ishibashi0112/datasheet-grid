import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: { input: { main: resolve(__dirname, 'index.html'), min: resolve(__dirname, 'min.html') } },
  },
});
