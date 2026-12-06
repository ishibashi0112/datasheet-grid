import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { strictPort: true },
  preview: { strictPort: true },
  test: {
    environment: 'jsdom',
    globals: false,
  },
} as never);
